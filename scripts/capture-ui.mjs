import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { json } from "node:stream/consumers";
import { serialize } from "node:v8";
import { chromium } from "playwright";

const origin = "http://storybook.invalid"; // NOSONAR S5332: Playwright fulfills this virtual origin from local files only
const renderTimeoutMs = 15_000;
const clipLimitMs = 10_000;
const fields = ["repository", "revision", "scene", "theme", "width", "height", "interaction", "format"];

function decodeJob(job) {
  if (!job || !fields.every((field) => Object.hasOwn(job, field)) || Object.keys(job).length !== fields.length) {
    throw new TypeError("Expected a planned capture job");
  }
  const { repository, revision, scene, theme, width, height, interaction, format } = job;
  if (repository !== "dprb-work/ui-lib" || typeof revision !== "string" || !/^[a-f0-9]{40}$/u.test(revision)) {
    throw new TypeError("Expected a full ui-lib commit ID");
  }
  if (![width, height].every((n) => Number.isSafeInteger(n) && n > 0) || !["light", "dark"].includes(theme)) {
    throw new TypeError("Expected a positive viewport and a light or dark theme");
  }
  if (typeof scene !== "string" || !scene.trim() || !["png", "mp4"].includes(format)) {
    throw new TypeError("Expected a Storybook ID and png or mp4");
  }
  if (interaction === "initial" && format === "png") return job;
  if (scene === "components-contentblock--code" && ["expand fullscreen", "close fullscreen"].includes(interaction)) return job;
  throw new TypeError(`Unsupported interaction for ${scene}: ${interaction} (${format})`);
}

function buildPreview(dir, revision, env) {
  const archive = join(dir, "source.tar");
  const source = join(dir, "source");
  const preview = join(dir, "preview");
  mkdirSync(source);
  const git = (...args) => execFileSync("git", ["--no-replace-objects", ...args], { env }); // NOSONAR S4036: trusted local Git from the developer toolchain
  if (git("cat-file", "-t", revision).toString().trim() !== "commit") throw new Error(`Not a commit: ${revision}`);
  git("archive", "--output", archive, revision);
  execFileSync("tar", ["-xf", archive, "-C", source], { env }); // NOSONAR S4036: trusted local tar from the developer toolchain
  const lock = "pnpm-lock.yaml";
  if (!readFileSync(join(source, lock)).equals(readFileSync(lock))) {
    throw new Error(`Install the matching dependencies before capturing ${revision}`);
  }
  symlinkSync(resolve("node_modules"), join(source, "node_modules"), "dir");
  execFileSync(resolve("node_modules/.bin/storybook"), ["build", "--preview-only", "--quiet", "-o", preview], {
    cwd: source, env, stdio: ["ignore", process.stderr, process.stderr],
  });
  return { preview, entries: JSON.parse(readFileSync(join(preview, "index.json"), "utf8")).entries };
}

async function serveAsset(route, preview) {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  const path = resolve(preview, `.${decodeURIComponent(url.pathname)}`);
  if (!path.startsWith(preview + sep)) return route.abort();
  await route.fulfill({ path });
}

async function settle(page) {
  await page.waitForFunction(() => {
    const { document } = globalThis;
    return !document.activeViewTransition && document.fonts.status === "loaded" &&
      document.getAnimations().every((animation) => animation.effect.getComputedTiming().endTime === Infinity || animation.playState !== "running");
  });
  await page.evaluate(() => new Promise((resolveFrame) => {
    globalThis.requestAnimationFrame(() => globalThis.requestAnimationFrame(resolveFrame));
  }));
}

async function toggleFullscreen(page, opening) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button(opening ? "Expand" : "Close").click();
  await button(opening ? "Close" : "Expand").waitFor();
  await settle(page);
}

async function record(page, viewport, opening, dir, env) {
  const frames = [];
  const quality = 95;
  const snapshot = async () => ({ timestamp: Date.now(), data: await page.screenshot({ type: "jpeg", quality }) });
  frames.push(await snapshot());
  await page.screencast.start({ size: viewport, quality, onFrame: (frame) => frames.push(frame) });
  try {
    await toggleFullscreen(page, opening);
  } finally {
    await page.screencast.stop();
  }
  // Chromium may still have the final compositor frame in flight when recording stops.
  frames.push(await snapshot());
  return encodeClip(frames, dir, env);
}

function encodeClip(frames, dir, env) {
  if (frames.at(-1).timestamp - frames[0].timestamp >= clipLimitMs) throw new Error("Fullscreen action exceeded the clip limit");
  if (frames.length <= 2) throw new Error("No screencast frames received");
  const timeline = [];
  for (const [index, frame] of frames.entries()) {
    const file = `${index}.jpg`;
    writeFileSync(join(dir, file), frame.data);
    timeline.push(`file ${file}`);
    const next = frames[index + 1];
    if (next) timeline.push(`duration ${(next.timestamp - frame.timestamp) / 1000}`);
  }
  const path = join(dir, "frames.ffconcat");
  writeFileSync(path, timeline.join("\n"));
  const output = join(dir, "action.mp4");
  execFileSync("ffmpeg", [ // NOSONAR S4036: trusted local FFmpeg from the developer toolchain
    "-v", "error", "-nostdin", "-y", "-f", "concat", "-i", path, "-c:v", "libx264",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", output,
  ], { env });
  return readFileSync(output);
}

async function render(browser, job, preview, dir, env) {
  const { scene, width, height, theme, interaction, format } = job;
  const viewport = { width, height };
  const page = await browser.newPage({ viewport, colorScheme: theme, serviceWorkers: "block" });
  const errors = [];
  try {
    page.setDefaultTimeout(renderTimeoutMs);
    page.on("pageerror", (error) => errors.push(error));
    await page.context().route("**/*", (route) => serveAsset(route, preview));
    await page.context().routeWebSocket("**/*", (socket) => socket.close());
    // Embedded previews skip Storybook's play function. Only the selected action runs.
    const query = new URLSearchParams({ id: scene, viewMode: "story", embed: "true", globals: `theme:${theme}` });
    await page.goto(`${origin}/iframe.html?${query}`);
    await page.locator("body.sb-show-main #storybook-root > *").first().waitFor({ state: "attached" });
    await page.evaluate(() => Promise.all(Array.from(globalThis.document.images, (image) => image.decode())));
    await settle(page);
    const actualTheme = await page.evaluate(() => globalThis.document.documentElement.style.colorScheme);
    if (actualTheme !== theme) throw new Error(`${scene} rendered ${actualTheme} instead of ${theme}`);
    const opening = interaction === "expand fullscreen";
    if (interaction === "close fullscreen") await toggleFullscreen(page, true);
    let media;
    if (format === "mp4") {
      page.setDefaultTimeout(clipLimitMs);
      media = await record(page, viewport, opening, dir, env);
    } else {
      if (interaction !== "initial") await toggleFullscreen(page, opening);
      media = await page.screenshot();
    }
    if (errors.length) throw new AggregateError(errors, `Failed to render ${scene}`);
    return { ...job, media };
  } finally {
    await page.close();
  }
}

async function capture(jobs) {
  const scratch = resolve(".scratch/tmp");
  mkdirSync(scratch, { recursive: true });
  const outputs = [];
  for (const [revision, group] of Map.groupBy(jobs, (job) => job.revision)) {
    const dir = mkdtempSync(join(scratch, "ui-capture-"));
    const env = { PATH: process.env.PATH, HOME: dir, TMPDIR: dir, STORYBOOK_DISABLE_TELEMETRY: "1", CI: "true" };
    try {
      const { preview, entries } = buildPreview(dir, revision, env);
      for (const { scene } of group) {
        if (entries[scene]?.type !== "story" || entries[scene].id !== scene) throw new Error(`Missing story ${scene} at ${revision}`);
      }
      const browser = await chromium.launch({ env });
      try {
        for (const job of group) outputs.push(await render(browser, job, preview, dir, env));
      } finally {
        await browser.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return outputs;
}

const input = await json(process.stdin);
if (!Array.isArray(input) || !input.length) throw new TypeError("Expected a nonempty array of planned jobs");
process.stdout.write(serialize(await capture(input.map(decodeJob))));

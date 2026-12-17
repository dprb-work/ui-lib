import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { deserialize } from "node:v8";

const outputLimit = 32 * 1024 * 1024;
const thumbnailWidth = 40;
const thumbnailHeight = 25;
const frameSize = thumbnailWidth * thumbnailHeight;
const shortClipSeconds = 10;

function revisions(dir) {
  // Make a revision where the new story really is missing, without touching the checkout or its index.
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, "index") };
  const git = (...args) => execFileSync("git", args, { env, encoding: "utf8" }).trim();
  const head = git("rev-parse", "HEAD");
  git("read-tree", head);
  git("update-index", "--force-remove", "src/components/Tooltip.stories.tsx");
  const base = git("-c", "user.name=Capture", "-c", "user.email=capture@example.invalid",
    "commit-tree", git("write-tree"), "-m", "Before the tooltip story");
  return { base, head };
}

function capture(jobs) {
  const result = spawnSync("corepack", ["pnpm", "--silent", "run", "ui:capture"], {
    input: JSON.stringify(jobs), maxBuffer: outputLimit,
  });
  if (result.error) throw result.error;
  assert.equal(result.signal, null);
  return result;
}

function decode(dir, job, media) {
  const file = join(dir, "capture");
  writeFileSync(file, media);
  const probe = JSON.parse(execFileSync("ffprobe", [
    "-v", "error", "-show_entries", "stream=codec_name,width,height:format=format_name,duration", "-of", "json", file,
  ]));
  const [video] = probe.streams;
  assert.deepEqual([video.width, video.height], [job.width, job.height]);
  if (job.format === "png") {
    assert.equal(video.codec_name, "png");
  } else {
    assert.ok(probe.format.format_name.split(",").includes("mp4"));
    assert.ok(Number(probe.format.duration) < shortClipSeconds);
  }
  const pixels = execFileSync("ffmpeg", [
    "-v", "error", "-xerror", "-threads", "1", "-filter_threads", "1", "-i", file,
    "-vf", `scale=${thumbnailWidth}:${thumbnailHeight}:flags=area`, "-fps_mode", "passthrough",
    "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1",
  ]);
  assert.ok(pixels.length >= frameSize);
  if (job.format === "png") assert.equal(pixels.length, frameSize);
  return pixels;
}

function distance(a, b) {
  let total = 0;
  for (let i = 0; i < frameSize; i++) total += Math.abs(a[i] - b[i]);
  return total / frameSize;
}

function expectTransition(clip, start, end) {
  // Allow compression and focus differences, but not a recording of setup or two static slides.
  const tolerance = distance(start, end) / 10;
  assert.ok(distance(clip, start) < tolerance, "clip starts in the prepared state");
  assert.ok(distance(clip.subarray(-frameSize), end) < tolerance, "clip ends in the requested state");
  for (let i = frameSize; i < clip.length - frameSize; i += frameSize) {
    const frame = clip.subarray(i, i + frameSize);
    if (distance(frame, start) > tolerance && distance(frame, end) > tolerance) return;
  }
  assert.fail("no intermediate motion frame");
}

test("ui:capture renders exactly the planned revisions, stills and fullscreen transitions", (t) => {
  // GIVEN
  const dir = mkdtempSync(join(tmpdir(), "capture-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { base, head } = revisions(dir);
  const code = {
    repository: "dprb-work/ui-lib", revision: head, scene: "components-contentblock--code",
    theme: "light", width: 1440, height: 900, interaction: "initial", format: "png",
  };
  const phone = { ...code, width: 390, height: 844, theme: "dark" };
  const added = { ...phone, scene: "components-tooltip--default" };
  const expand = { ...code, interaction: "expand fullscreen" };
  const close = { ...code, interaction: "close fullscreen" };
  const jobs = [
    { ...code, revision: base }, code,
    { ...phone, revision: base, scene: "components-contentblock--image" },
    { ...phone, scene: "components-contentblock--chart" }, added,
    expand, close, { ...expand, format: "mp4" }, { ...close, format: "mp4" },
  ];

  // WHEN
  const result = capture(jobs);

  // THEN
  assert.equal(result.status, 0, `ui:capture failed: ${result.stderr}`);
  const outputs = deserialize(result.stdout);
  assert.ok(Array.isArray(outputs));
  assert.equal(outputs.length, jobs.length);
  const [before, initial, oldScene, replacement, tooltip, expanded, closed, opening, closing] = jobs.map((job) => {
    const output = outputs.find(({ media, ...fields }) => media instanceof Uint8Array && isDeepStrictEqual(fields, job));
    assert.ok(output, `Missing exact job with binary media: ${JSON.stringify(job)}`);
    return decode(dir, job, output.media);
  });
  assert.deepEqual(before, initial);
  assert.notDeepEqual(oldScene, replacement);
  assert.notDeepEqual(tooltip, replacement);
  // The desktop corner shows the light background until the fullscreen backdrop covers it.
  assert.ok(initial.at(-1) > 200 && tooltip.at(-1) < 50 && expanded.at(-1) < 50);
  assert.ok(distance(closed, initial) < distance(initial, expanded) / 10);
  expectTransition(opening, initial, expanded);
  expectTransition(closing, expanded, closed);

  for (const invalid of [
    { ...added, revision: base },
    { ...code, interaction: "unknown" },
    { ...code, format: "mp4" },
    { ...code, revision: "HEAD" },
    { ...code, repository: "dprb-work/other" },
  ]) {
    assert.ok(capture([invalid]).status > 0, `Unexpectedly captured ${JSON.stringify(invalid)}`);
  }
});

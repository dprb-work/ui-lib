import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";

const execute = promisify(execFile);
const colors = [
  { name: "figure input", rgb: [220, 40, 150], before: "BEFORE_IMAGE", after: "AFTER_IMAGE" },
  { name: "figure output", rgb: [230, 110, 20], before: "BEFORE_IMAGE", after: "AFTER_IMAGE" },
  { name: "chart bars", rgb: [30, 90, 220], before: "BEFORE_CHART", after: "AFTER_CHART" },
];

async function assertPrintedDocument(pdf, directory, name) {
  const prefix = join(directory, name);
  await execute("pdftoppm", ["-r", "72", "-png", pdf, prefix]);
  await execute("pdftoppm", ["-r", "72", pdf, prefix]);
  const { stdout: xml } = await execute("pdftotext", ["-bbox", pdf, "-"]);
  const words = [];
  let pageOffset = 0;
  for (const page of xml.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)) {
    for (const word of page[3].matchAll(/<word xMin="[\d.]+" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">([^<]+)<\/word>/g)) {
      words.push({ text: word[3], top: pageOffset + Number(word[1]), bottom: pageOffset + Number(word[2]) });
    }
    pageOffset += Number(page[2]);
  }
  const text = words.map((word) => word.text).join(" ");
  const anchors = ["BEFORE_IMAGE", "AFTER_IMAGE", "BEFORE_CHART", "AFTER_CHART", "BEFORE_TALL", "AFTER_TALL", "DOCUMENT_END"];
  for (const anchor of anchors) {
    assert.equal(words.filter((word) => word.text === anchor).length, 1, `${name}: ${anchor} prints exactly once`);
  }
  const position = (anchor) => words.find((word) => word.text === anchor);
  for (let index = 1; index < anchors.length; index += 1) {
    assert.ok(position(anchors[index - 1]).bottom <= position(anchors[index]).top, `${name}: document sections remain in order`);
  }
  for (const [caption, before, after] of [
    ["Pipeline figure caption", "BEFORE_IMAGE", "AFTER_IMAGE"],
    ["Delivery chart caption", "BEFORE_CHART", "AFTER_CHART"],
    ["Tall figure caption", "BEFORE_TALL", "AFTER_TALL"],
  ]) {
    assert.equal(text.split(caption).length - 1, 1, `${name}: ${caption} prints exactly once`);
    const section = text.slice(text.indexOf(before), text.indexOf(after));
    assert.ok(section.includes(caption), `${name}: caption stays in its document section`);
  }
  let previous = position("BEFORE_TALL");
  for (let index = 1; index <= 64; index += 1) {
    const row = `TALL_ROW_${String(index).padStart(2, "0")}`;
    assert.equal(words.filter((word) => word.text === row).length, 1, `${name}: ${row} is not clipped or duplicated`);
    const current = position(row);
    assert.ok(previous.bottom <= current.top, `${name}: tall rows remain ordered across printed pages`);
    previous = current;
  }
  assert.ok(previous.bottom <= position("AFTER_TALL").top, `${name}: tall content precedes following prose`);

  const images = (await readdir(directory)).filter((file) => file.startsWith(`${name}-`) && file.endsWith(".ppm")).sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
  const bounds = colors.map(() => ({ count: 0, top: Infinity, bottom: -Infinity }));
  let rasterOffset = 0;
  for (const image of images) {
    const buffer = await readFile(join(directory, image));
    const header = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(buffer.subarray(0, 100).toString("ascii"));
    assert.ok(header, "Poppler produces an RGB PPM image");
    const width = Number(header[1]);
    const height = Number(header[2]);
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      const offset = header[0].length + pixel * 3;
      for (let index = 0; index < colors.length; index += 1) {
        if (colors[index].rgb.every((channel, component) => Math.abs(buffer[offset + component] - channel) <= 16)) {
          const y = rasterOffset + Math.floor(pixel / width);
          bounds[index].count += 1;
          bounds[index].top = Math.min(bounds[index].top, y);
          bounds[index].bottom = Math.max(bounds[index].bottom, y);
        }
      }
    }
    rasterOffset += height;
  }
  for (let index = 0; index < colors.length; index += 1) {
    const color = colors[index];
    const bound = bounds[index];
    assert.ok(bound.count > 100, `${name}: ${color.name} is actually painted in the PDF, not just an empty viewport`);
    assert.ok(bound.top >= position(color.before).bottom - 1, `${name}: ${color.name} is not overlaid before its section`);
    assert.ok(bound.bottom <= position(color.after).top + 1, `${name}: ${color.name} stays before following prose`);
  }
  assert.ok(bounds[0].bottom < bounds[1].top, `${name}: both ends of the figure print in order`);
}

export async function checkContentBlockPrint(t, baseUrl, repoRoot) {
  const outputRoot = join(repoRoot, ".scratch", "playwright");
  await mkdir(outputRoot, { recursive: true });
  const directory = await mkdtemp(join(outputRoot, "content-block-print-"));
  t.diagnostic(`Print artifacts: ${directory}`);
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [name, expanded] of [["ordinary", null], ["expanded-image", "Pipeline figure"], ["expanded-chart", "Delivery chart"], ["expanded-tall", "Tall figure"]]) {
      await t.test(name, async () => {
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
        try {
          const page = await context.newPage();
          await page.goto(`${baseUrl}/iframe.html?id=components-contentblock-print--document&viewMode=story`);
          await page.getByText("DOCUMENT_END", { exact: true }).waitFor();
          await page.getByRole("img", { name: "Pipeline with magenta input and orange output" }).evaluate((image) => image.decode());
          await page.getByRole("img", { name: "Delivery coverage", exact: true }).waitFor();
          await page.waitForFunction(() => {
            const canvas = globalThis.document.querySelector("canvas");
            return canvas && canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.some((channel, index) => index % 4 === 3 && channel > 0);
          });
          if (expanded) {
            await page.getByRole("region", { name: expanded, exact: true }).getByRole("button", { name: "Expand", exact: true }).click();
            await page.getByRole("dialog", { name: expanded, exact: true }).waitFor();
          }
          await page.evaluate(() => {
            globalThis.__printSurfaces = null;
            globalThis.addEventListener("beforeprint", () => {
              globalThis.queueMicrotask(() => {
                const painted = [...globalThis.document.querySelectorAll("body *")].filter((element) => element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && element.getBoundingClientRect().width > 0 && element.getBoundingClientRect().height > 0);
                globalThis.__printSurfaces = {
                  printMedia: globalThis.matchMedia("print").matches,
                  controls: painted.filter((element) => element.matches("button, [role=button]")).map((element) => element.getAttribute("aria-label") || element.textContent),
                  fixed: painted.filter((element) => globalThis.getComputedStyle(element).position === "fixed").map((element) => element.getAttribute("role") || element.tagName),
                };
              });
            }, { once: true });
          });
          const pdf = join(directory, `${name}.pdf`);
          await page.pdf({ path: pdf, format: "Letter", printBackground: true, displayHeaderFooter: false });
          const surfaces = await page.evaluate(() => globalThis.__printSurfaces);
          assert.ok(surfaces, `${name}: Chromium executes the real print lifecycle`);
          assert.equal(surfaces.printMedia, true, `${name}: observations come from print media`);
          await assertPrintedDocument(pdf, directory, name);
          assert.deepEqual(surfaces.controls, [], `${name}: interaction controls do not print`);
          assert.deepEqual(surfaces.fixed, [], `${name}: fixed overlays do not print`);
        } finally {
          await context.close();
        }
      });
    }
  } finally {
    await browser.close();
  }
}

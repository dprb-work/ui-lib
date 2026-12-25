// A 1px edge may split across adjacent device pixels; require border-colored coverage.
const minimumCoverage = 0.3;
// Two RGB levels per channel allow paint quantization without accepting a different color.
const maxBlendError = 6;

export function hasBorderInk(pixels: Uint8ClampedArray, index: number, border: Uint8ClampedArray, neighbor?: number) {
  let opaqueError = 0;
  for (let channel = 0; channel < 3; channel++) opaqueError += Math.abs(pixels[index + channel] - border[channel]);
  if (opaqueError <= maxBlendError) return true;
  if (neighbor === undefined) return false;
  let contrast = 0;
  let projection = 0;
  for (let channel = 0; channel < 3; channel++) {
    const difference = border[channel] - pixels[neighbor + channel];
    contrast += difference * difference;
    projection += (pixels[index + channel] - pixels[neighbor + channel]) * difference;
  }
  if (!contrast) return false;
  const coverage = Math.min(1, projection / contrast);
  if (coverage < minimumCoverage) return false;
  let error = 0;
  for (let channel = 0; channel < 3; channel++) {
    const background = pixels[neighbor + channel];
    error += Math.abs(pixels[index + channel] - (background + coverage * (border[channel] - background)));
  }
  return error <= maxBlendError;
}

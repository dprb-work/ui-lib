import { checkMapping, mapPalette } from "./map-palette.ts";

// Shiki groups numeric and language constants. Bind constant.numeric to
// --shiki-token-number separately to preserve the six CodeText roles.
const variables = {
  keyword: "keyword",
  string: "string",
  number: "number",
  comment: "comment",
  title: "function",
  literal: "constant",
};
type Targets = Record<keyof typeof variables, string>;
const minimum = 4.5;

export const syntaxPalettes = {
  // CodeText text inks, with the mixed ramp colors resolved to sRGB.
  default: syntaxPair(
    { keyword: "#3d7053", string: "#2b5847", number: "#8f6732", comment: "#475569", title: "#467799", literal: "#b2403d" },
    { keyword: "#6ba181", string: "#bae2ce", number: "#d0ab77", comment: "#94a3b8", title: "#bbddf1", literal: "#dc655f" },
  ),
  cool: syntaxPair(
    { keyword: "#6441a5", string: "#206958", number: "#245f93", comment: "#354155", title: "#152746", literal: "#9e4488" },
    { keyword: "#a489ef", string: "#57bca7", number: "#77acff", comment: "#8090a7", title: "#e1efff", literal: "#dc83c7" },
  ),
  warm: syntaxPair(
    { keyword: "#ac4627", string: "#8d601f", number: "#98396a", comment: "#504437", title: "#623c88", literal: "#342319" },
    { keyword: "#e67c55", string: "#efb464", number: "#e683ba", comment: "#a58c77", title: "#ffedcd", literal: "#d58992" },
  ),
};

function syntaxPair(light: Targets, dark: Targets) {
  return {
    light: mapPalette(light, { background: "#f8fafc", minimum }),
    dark: mapPalette(dark, { background: "#000310", minimum }),
  };
}

if (import.meta.main) {
  for (const [name, pair] of Object.entries(syntaxPalettes)) {
    for (const [mode, { tokens, distances }] of Object.entries(pair)) {
      checkMapping(tokens);
      console.error(name, mode, distances);
      console.log(`[data-theme="${mode}"] [data-syntax="${name}"] {`);
      for (const [role, suffix] of Object.entries(variables)) {
        console.log(`  --shiki-token-${suffix}: ${tokens[role]};`);
      }
      console.log("}");
    }
  }
}

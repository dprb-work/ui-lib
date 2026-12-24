import type { CodeLanguage } from "./CodeLanguageIcon";

export function languageForPath(path: string): CodeLanguage | undefined {
  const basename = path.split("/").pop()?.toLowerCase();
  if (basename === "dockerfile" || basename?.startsWith("dockerfile."))
    return "docker";
  const extension = path.split(".").pop()?.toLowerCase();
  if (extension === "tsx") return "tsx";
  if (extension === "ts") return "typescript";
  if (extension === "js" || extension === "jsx" || extension === "mjs")
    return "javascript";
  if (extension === "py") return "python";
  if (extension === "sh" || extension === "bash") return "bash";
  if (extension === "json") return "json";
  if (extension === "yaml" || extension === "yml") return "yaml";
  return undefined;
}

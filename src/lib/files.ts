import files from "@/data/files.generated.json";

/** Fragments packed by scripts/bundle-data.mjs (works at build time and in the browser — no fs). */
const table = files as Record<string, string>;
export function readDataFile(name: string): string {
  const s = table[name];
  if (s == null) throw new Error(`missing data file ${name}`);
  return s;
}
export const hasDataFile = (name: string) => name in table;

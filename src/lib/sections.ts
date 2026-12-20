import pages from "@/data/pages.json";
import { readDataFile } from "@/lib/files";

export type SectionRef = { id: string; type: string; file: string; group: boolean };

/** Captured pages keyed like the reference HTML files: "index", "products__lift-up-bra-black", "pages__our-story". */
export const capturedPages = pages as Record<string, { title: string; sections: SectionRef[] }>;

/** Original server-rendered HTML of one section (assets already point at /cdn/..., scripts stripped). */
export function readSection(file: string): string {
  return readDataFile(`sections/${file}`);
}

/** Template sections (not header/footer groups) of a captured page, in order. */
export function templateSections(pageKey: string): SectionRef[] {
  return capturedPages[pageKey]?.sections.filter((s) => !s.group) ?? [];
}

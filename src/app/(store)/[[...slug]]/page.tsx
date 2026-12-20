import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RawHtml } from "@/components/RawHtml";
import { pageKeyFor, pageTypeFor } from "@/lib/pages";
import { capturedPages, readSection, templateSections } from "@/lib/sections";

type Props = PageProps<"/[[...slug]]">;

/** Pages served by their own route (products, collections, search, cart, account) are left out. */
const OWN_ROUTE = /^(products__|collections__|search|cart$|account__)/;

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(capturedPages)
    .filter((k) => !OWN_ROUTE.test(k))
    .map((k) => ({ slug: k === "index" ? [] : k.split("__") }));
}

async function keyOf({ params }: Props) {
  const { slug } = await params;
  return pageKeyFor(slug);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = capturedPages[await keyOf(props)];
  return page ? { title: { absolute: page.title } } : {};
}

/** Every captured template, rendered from the original section markup. */
export default async function CapturedPage(props: Props) {
  const key = await keyOf(props);
  if (!capturedPages[key]) notFound();
  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType=${JSON.stringify(pageTypeFor(key))};` }}
      />
      {templateSections(key).map((s) => (
        <RawHtml key={s.id} html={readSection(s.file)} />
      ))}
    </>
  );
}

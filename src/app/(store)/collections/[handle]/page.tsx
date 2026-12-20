import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RawHtml } from "@/components/RawHtml";
import { collectionPageKey, renderCollectionMain } from "@/lib/render/listing";
import { capturedPages, readSection, templateSections } from "@/lib/sections";

type Props = PageProps<"/collections/[handle]">;

export const dynamicParams = false;

/** Static export: every captured collection (sorting / filtering then runs client-side through the Section Rendering API shim). */
export function generateStaticParams() {
  return Object.keys(capturedPages)
    .filter((k) => k.startsWith("collections__"))
    .map((k) => ({ handle: k.slice("collections__".length) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const key = collectionPageKey((await params).handle);
  return key ? { title: { absolute: capturedPages[key].title } } : {};
}

/** Collection template: captured hero + marquee, and the main grid rendered for the current sort / filters. */
export default async function CollectionPage({ params }: Props) {
  const { handle } = await params;
  const key = collectionPageKey(handle);
  const main = renderCollectionMain(handle, new URLSearchParams());
  if (!key || main == null) notFound();
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `window.themeVariables.settings.pageType="collection";` }} />
      {templateSections(key).map((s) =>
        s.id.endsWith("__main") ? (
          <RawHtml key={s.id} html={main} />
        ) : (
          <RawHtml key={s.id} html={readSection(s.file)} />
        ),
      )}
    </>
  );
}

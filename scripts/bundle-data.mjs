// Packs the HTML fragments and captured payloads read at render time into one JSON module
// (src/data/files.generated.json), so the same renderers run at build time AND in the browser
// (static export: the Shopify-compatible "backend" runs client-side, see src/shim).
import fs from "node:fs";
import path from "node:path";
// run from the project root (npm run build)

const root = process.cwd();
const data = path.join(root, "src", "data");
const out = {};
for (const dir of ["sections", "cart"]) {
  for (const f of fs.readdirSync(path.join(data, dir))) out[`${dir}/${f}`] = fs.readFileSync(path.join(data, dir, f), "utf8");
}
for (const f of fs.readdirSync(path.join(data, "ref", "product-js")))
  out[`product-js/${f}`] = fs.readFileSync(path.join(data, "ref", "product-js", f), "utf8");
const page = fs.readFileSync(path.join(data, "ref", "pdp-rendered.html"), "utf8");
const start = page.indexOf("<product-recommendations");
const end = page.indexOf("</product-recommendations>", start) + "</product-recommendations>".length;
out["complementary-template"] = page.slice(start, end);
fs.writeFileSync(path.join(data, "files.generated.json"), JSON.stringify(out));
console.log(`files.generated.json: ${Object.keys(out).length} entries`);

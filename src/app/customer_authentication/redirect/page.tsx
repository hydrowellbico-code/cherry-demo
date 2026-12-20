import { BASE } from "@/lib/base";

/** Header account icon target on the original (Shopify customer accounts hand-off) -> local login page. */
export default function CustomerAuthRedirect() {
  const to = `${BASE}/account/login/`;
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(to)})` }} />
    </>
  );
}

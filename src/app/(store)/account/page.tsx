import { BASE } from "@/lib/base";

/** Signed-out customers are sent to the login page, as on Shopify. Static host: client-side redirect to the login page. */
export default function AccountPage() {
  const to = `${BASE}/account/login/`;
  return (
    <>
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(to)})` }} />
    </>
  );
}

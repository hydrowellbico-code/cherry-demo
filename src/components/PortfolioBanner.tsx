/** Portfolio notice shown above the site header on every page. */
export const REPO_URL = "https://github.com/hydrowellbico-code/cherry-demo";
export const PORTFOLIO_URL = "https://hydrowellbico-code.github.io/";

export const paymentDisabled = () => {
  window.alert("Démo portfolio : paiement désactivé.");
};

export default function PortfolioBanner() {
  return (
    <div
      role="note"
      translate="no"
      style={{
        position: "relative",
        zIndex: 50,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "0.35rem 1rem",
        padding: "6px 12px",
        background: "#111",
        color: "#f5f0e8",
        font: "500 12px/1.4 system-ui, -apple-system, Segoe UI, sans-serif",
        textAlign: "center",
        letterSpacing: 0,
        textTransform: "none",
      }}
    >
      <span>
        Reproduction réalisée pour mon portfolio — ce n&apos;est pas le site officiel de la marque. Aucun achat possible.
      </span>
      <a href={REPO_URL} target="_blank" rel="noopener" style={{ color: "inherit", textDecoration: "underline" }}>
        Voir le code
      </a>
      <a href={PORTFOLIO_URL} style={{ color: "inherit", textDecoration: "underline" }}>
        ← Portfolio
      </a>
    </div>
  );
}

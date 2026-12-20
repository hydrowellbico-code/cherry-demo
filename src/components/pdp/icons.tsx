/** Inline icons of the Pepper-style PDP (re-drawn, nothing is loaded from wearpepper.com). */

const STAR = "M12 1.6l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.8l-6.3 3.4L7 14.1 1.8 9.1l7.1-.9z";

/** 5 stars, Judge.me rounding (4.61 -> 4 full + 1 half). Half stars use the #pp-half gradient. */
export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={`pp-stars ${className ?? ""}`} aria-label={`${rating} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = rating >= i - 0.25 ? "currentColor" : rating >= i - 0.75 ? "url(#pp-half)" : "none";
        return (
          <svg key={i} viewBox="0 0 24 23" aria-hidden="true">
            <path d={STAR} fill={fill} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        );
      })}
    </span>
  );
}

export function StarDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <linearGradient id="pp-half">
          <stop offset="50%" stopColor="currentColor" />
          <stop offset="50%" stopColor="transparent" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export const Heart = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 20.3s-7.6-4.6-9.3-9.2C1.5 7.7 3.6 4.5 6.9 4.3c2-.1 3.6 1 5.1 2.9 1.5-1.9 3.1-3 5.1-2.9 3.3.2 5.4 3.4 4.2 6.8-1.7 4.6-9.3 9.2-9.3 9.2z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

export const Chevron = ({ dir = "down" }: { dir?: "down" | "left" | "right" | "up" }) => {
  const rot = { down: 0, up: 180, left: 90, right: -90 }[dir];
  return (
    <svg viewBox="0 0 12 7" fill="none" aria-hidden="true" style={rot ? { transform: `rotate(${rot}deg)` } : undefined}>
      <path d="M1 1l4.84 4.93a.23.23 0 00.32 0L11 1" stroke="#202020" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const Arrow = ({ dir }: { dir: "left" | "right" }) => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d={dir === "left" ? "M10.5 2.5L5 8l5.5 5.5" : "M5.5 2.5L11 8l-5.5 5.5"} stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Ruler = () => (
  <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <rect x="1" y="6" width="16" height="6.5" rx=".8" stroke="currentColor" strokeWidth="1.1" />
    <path d="M4 6v2.6M7 6v3.6M10 6v2.6M13 6v3.6" stroke="currentColor" strokeWidth="1.1" />
  </svg>
);

export const ReturnBox = () => (
  <svg viewBox="0 0 25 25" fill="none" aria-hidden="true">
    <path d="M12.5 2.5l8 3.6v8.4l-8 3.8-8-3.8V6.1z" stroke="#231f20" strokeWidth="1" strokeLinejoin="round" />
    <path d="M4.5 6.1l8 3.7 8-3.7M12.5 9.8v8.5M8.5 4.3l8 3.7" stroke="#231f20" strokeWidth="1" strokeLinejoin="round" />
    <circle cx="8.6" cy="19.3" r="3.6" fill="#fff" stroke="#231f20" strokeWidth="1" />
    <path d="M7 19.4l1.2 1.2 2.1-2.4" stroke="#231f20" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Plus = () => (
  <svg viewBox="0 0 10 10" fill="none" aria-hidden="true">
    <path d="M1 4.51a.5.5 0 000 1h3.5l.01 3.5a.5.5 0 001-.01V5.5l3.5-.01a.5.5 0 00-.01-1H5.5L5.49.99a.5.5 0 00-1 .01v3.5l-3.5.01H1z" fill="currentColor" />
  </svg>
);

export const Minus = () => (
  <svg viewBox="0 0 10 2" fill="none" aria-hidden="true">
    <path d="M.5 1c0-.3.2-.5.5-.5h8a.5.5 0 110 1H1A.5.5 0 01.5 1z" fill="currentColor" />
  </svg>
);

export const Check = () => (
  <svg viewBox="0 0 10 10" fill="none" aria-hidden="true">
    <path d="M2 5.2l2 2 4-4.4" stroke="#231f20" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Free-shipping parcel (Pepper's shipping card illustration, re-drawn as line art). */
export const ShipIcon = () => (
  <svg viewBox="0 0 90 90" fill="none" aria-hidden="true">
    <path d="M45 22l26 11v27L45 72 19 60V33z" stroke="#231f20" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M19 33l26 12 26-12M45 45v27M32 27.5l26 11.5v9" stroke="#231f20" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M10 40h6M7 47h9M11 54h5" stroke="#231f20" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Returns / exchanges arrows (Pepper's returns card illustration, re-drawn). */
export const ReturnIcon = () => (
  <svg viewBox="0 0 90 90" fill="none" aria-hidden="true">
    <path d="M24 38a22 22 0 0138-12l5 5" stroke="#231f20" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M68 21v11H57" stroke="#231f20" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M66 52a22 22 0 01-38 12l-5-5" stroke="#231f20" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M22 69V58h11" stroke="#231f20" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M38 42h14v12H38zM41 42v-3a4 4 0 018 0v3" stroke="#231f20" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

export const Search = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="16" height="16">
    <circle cx="7" cy="7" r="5.2" stroke="currentColor" strokeWidth="1.3" />
    <path d="M11 11l3.6 3.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const Filter = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" width="16" height="16">
    <path d="M1.5 2.5h13l-5 6v5l-3-1.5V8.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

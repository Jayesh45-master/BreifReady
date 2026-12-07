/** BriefReady mark: a brief (document) with a highlighted quote line and a verified check. */
export default function Logo({ size = 32, decorative = false }: { size?: number; decorative?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "BriefReady logo" })} style={{ display: "block" }}>
      <rect width="64" height="64" rx="15" fill="#1D4ED8" />
      <path d="M19 12h20l9 9v31a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="#fff" />
      <path d="M39 12v7a2 2 0 0 0 2 2h7z" fill="#BFDBFE" />
      <rect x="22" y="25" width="14" height="4" rx="2" fill="#DCFCE7" />
      <rect x="22" y="33" width="20" height="3" rx="1.5" fill="#CBD5E1" />
      <path d="M23 46l5 5 11-12" fill="none" stroke="#15803D" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LogoWord({ size = 32 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <Logo size={size} decorative />
      <span style={{ fontWeight: 700, fontSize: size * 0.56, letterSpacing: "-0.02em" }}>
        Brief<span style={{ color: "#1D4ED8" }}>Ready</span>
      </span>
    </span>
  );
}

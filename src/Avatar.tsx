interface AvatarProps {
  name: string;
  hue: number;
  variant: "cap" | "buns";
  rotate?: number;
}

/** Illustrated head-and-shoulders portrait. Two styles: "buns" (hair in two buns) and "cap" (short hair, cap). */
export default function Avatar({ name, hue, variant }: AvatarProps) {
  const bg = `hsl(${hue} 80% 90%)`;
  const shirt = `hsl(${hue} 65% 45%)`;
  const skin = variant === "buns" ? "#F1C6A0" : "#E0A878";
  const hair = "#2B1B12";
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={`Illustrated portrait of ${name}`} width="100%" height="100%" style={{ display: "block" }}>
      <rect width="120" height="120" fill={bg} />
      {/* shoulders */}
      <path d="M12 120c2-26 20-38 48-38s46 12 48 38z" fill={shirt} />
      <path d="M48 84l12 14 12-14" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {/* neck */}
      <rect x="51" y="68" width="18" height="18" rx="7" fill={skin} />
      <path d="M51 78c6 5 12 5 18 0v-4H51z" fill="#000" opacity=".08" />
      {variant === "buns" ? (
        <>
          <circle cx="31" cy="30" r="11" fill={hair} />
          <circle cx="89" cy="30" r="11" fill={hair} />
          <ellipse cx="60" cy="52" rx="25" ry="28" fill={hair} />
          <ellipse cx="60" cy="56" rx="21" ry="24" fill={skin} />
          <path d="M39 50c4-14 18-18 24-17 8 0 17 5 18 17-8-8-20-10-42 0z" fill={hair} />
        </>
      ) : (
        <>
          <ellipse cx="60" cy="54" rx="21" ry="24" fill={skin} />
          <ellipse cx="39" cy="56" rx="3.5" ry="5" fill={skin} />
          <ellipse cx="81" cy="56" rx="3.5" ry="5" fill={skin} />
          <path d="M37 46c0-18 12-26 23-26s23 8 23 26c-8-7-14-9-23-9s-15 2-23 9z" fill={hair} />
          <path d="M34 46h52c-1-4-4-6-8-6H42c-4 0-7 2-8 6z" fill={`hsl(${hue} 65% 38%)`} />
          <path d="M60 40h30c-2 3-6 4-10 4H60z" fill={`hsl(${hue} 65% 32%)`} />
        </>
      )}
      {/* face */}
      <circle cx="51" cy="56" r="2.6" fill="#1b130d" />
      <circle cx="69" cy="56" r="2.6" fill="#1b130d" />
      <path d="M46 50.5c2-2 5-2 7 0M67 50.5c2-2 5-2 7 0" stroke={hair} strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M52 66c4 4 12 4 16 0" stroke="#7a3b2a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="45" cy="63" r="3.4" fill="#e8806a" opacity=".3" />
      <circle cx="75" cy="63" r="3.4" fill="#e8806a" opacity=".3" />
    </svg>
  );
}

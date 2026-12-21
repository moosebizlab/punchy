/** Ten original, hand-authored business stamp icons. No emoji, no icon fonts. */
export const STAMP_ICON_IDS = ["coffee", "cookie", "cake", "scissors", "pizza", "bread", "flower", "glass", "heart", "star"] as const;
export type StampIconId = (typeof STAMP_ICON_IDS)[number];

export function StampIcon({ id, size = 22 }: { id: StampIconId; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (id) {
    case "coffee": return <svg {...common}><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" /><path d="M16 9h2a2 2 0 0 1 0 4h-2" /><path d="M8 3v2M12 3v2" /><path d="M3 20h15" /></svg>;
    case "cookie": return <svg {...common}><circle cx="12" cy="12" r="9" /><circle cx="9" cy="9" r="1" /><circle cx="15" cy="9" r="1" /><circle cx="10" cy="15" r="1" /><circle cx="15" cy="14" r="1" /></svg>;
    case "cake": return <svg {...common}><path d="M4 20h16v-8H4v8Z" /><path d="M4 12c0-2 2-3 4-3h8c2 0 4 1 4 3" /><path d="M12 9V4" /><circle cx="12" cy="3" r="1" /><path d="M4 16h16" /></svg>;
    case "scissors": return <svg {...common}><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="M8 7.5 20 18M8 16.5 20 6" /></svg>;
    case "pizza": return <svg {...common}><path d="M12 3 3 20h18L12 3Z" /><path d="M8 16h8" /><circle cx="10" cy="11" r="1" /><circle cx="14" cy="12" r="1" /><circle cx="12" cy="17" r="1" /></svg>;
    case "bread": return <svg {...common}><path d="M3 14c0-4 3-7 9-7s9 3 9 7c0 3-2 5-5 5H8c-3 0-5-2-5-5Z" /><path d="M7 9c1 1 1 3 0 4M12 7c1 1 1 3 0 4M17 9c1 1 1 3 0 4" /><path d="M5 19h14" /></svg>;
    case "flower": return <svg {...common}><circle cx="12" cy="7" r="3" /><circle cx="7" cy="12" r="3" /><circle cx="17" cy="12" r="3" /><circle cx="12" cy="17" r="3" /><circle cx="12" cy="12" r="2" /><path d="M12 20v2" /></svg>;
    case "glass": return <svg {...common}><path d="M6 3h12l-1 9a5 5 0 0 1-10 0L6 3Z" /><path d="M12 17v4M8 21h8" /><path d="M6 8h12" /></svg>;
    case "heart": return <svg {...common}><path d="M12 20S3 15 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 11-9 11Z" /></svg>;
    case "star": return <svg {...common}><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3Z" /></svg>;
    default: return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

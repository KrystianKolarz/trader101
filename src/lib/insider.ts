/**
 * Map Form 4 transaction codes to OpenInsider-style labels.
 * See SEC Form 4 instructions for official codes.
 */
export const TRADE_TYPE_LABELS: Record<string, string> = {
  P: "Purchase",
  S: "Sale",
  "S+OE": "Sale + OptEx",
  A: "Award / Grant",
  D: "Disposition (other)",
  F: "Tax withholding",
  M: "OptEx / Conversion",
  G: "Gift",
  X: "Exercise (in money)",
  C: "Conversion",
  W: "Will / Inheritance",
  I: "Discretionary",
  U: "Tender",
  L: "Small acquisition",
  E: "Expiration short",
  H: "Expiration long",
  O: "Out of money exercise",
  Z: "Trust transfer",
  J: "Other",
  V: "Voluntary reporting",
};

export function tradeTypeLabel(code: string): string {
  return TRADE_TYPE_LABELS[code] ?? code;
}

export function classifyNonDerivativeCode(
  code: string,
  acquiredDisposed: "A" | "D" | string,
): string {
  const c = code.trim().toUpperCase();
  if (c === "P") return "P";
  if (c === "S") return "S";
  if (c === "A") return "A";
  if (c === "D") return "D";
  if (c === "F") return "F";
  if (c === "G") return "G";
  if (c === "M") return "M";
  if (c === "X") return "X";
  if (c === "C") return "C";
  if (c === "W") return "W";
  if (c === "J") return "J";
  if (acquiredDisposed === "A") return c || "P";
  if (acquiredDisposed === "D") return c || "S";
  return c || "J";
}

/** Normalize insider names for deduplication */
export function normalizePersonName(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/,/g, " ")
    .trim()
    .replace(/\b(JR|SR|II|III|IV|MD|CPA)\.?$/i, "")
    .trim()
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function nameKey(raw: string): string {
  return normalizePersonName(raw)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ");
}

/** Simple title abbreviator */
export function abbreviateTitle(opts: {
  isDirector?: boolean;
  isOfficer?: boolean;
  isTenPercentOwner?: boolean;
  officerTitle?: string;
}): string {
  const parts: string[] = [];
  const t = (opts.officerTitle || "").toLowerCase();
  if (t.includes("chief executive") || /\bceo\b/.test(t)) parts.push("CEO");
  else if (t.includes("chief financial") || /\bcfo\b/.test(t)) parts.push("CFO");
  else if (t.includes("chief operating") || /\bcoo\b/.test(t)) parts.push("COO");
  else if (t.includes("president")) parts.push("Pres");
  else if (opts.isOfficer && opts.officerTitle) parts.push(opts.officerTitle.slice(0, 24));
  else if (opts.isOfficer) parts.push("Officer");
  if (opts.isDirector) parts.push("Dir");
  if (opts.isTenPercentOwner) parts.push("10%");
  return parts.join(", ") || "Insider";
}

import { XMLParser } from "fast-xml-parser";
import {
  abbreviateTitle,
  classifyNonDerivativeCode,
  normalizePersonName,
  tradeTypeLabel,
} from "../insider";
import { daysBetween } from "../format";
import { createHash } from "crypto";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
  isArray: (name) =>
    [
      "nonDerivativeTransaction",
      "derivativeTransaction",
      "nonDerivativeHolding",
      "derivativeHolding",
      "reportingOwner",
    ].includes(name),
});

function asArray<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "object" && v !== null && "value" in (v as object)) {
    return num((v as { value: unknown }).value);
  }
  const n = Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function str(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "object" && v !== null && "value" in (v as object)) {
    return str((v as { value: unknown }).value);
  }
  return String(v).trim();
}

function dateOnly(v: unknown): Date | null {
  const s = str(v);
  if (!s) return null;
  // YYYY-MM-DD
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type ParsedTransactionLine = {
  lineIndex: number;
  tradeDate: Date;
  tradeType: string;
  tradeTypeLabel: string;
  price: number | null;
  qty: number;
  value: number | null;
  ownedAfter: number | null;
  ownedBefore: number | null;
  deltaOwnPct: number | null;
  isDerivative: boolean;
  securityTitle: string | null;
  notes: string | null;
};

export type ParsedForm4 = {
  accessionNo: string;
  formType: string;
  isAmendment: boolean;
  filedAt: Date;
  documentPeriod?: Date | null;
  issuer: {
    cik: string;
    name: string;
    ticker: string;
  };
  reportingOwner: {
    cik: string;
    name: string;
    isDirector: boolean;
    isOfficer: boolean;
    isTenPercentOwner: boolean;
    isOther: boolean;
    officerTitle: string;
    titleAbbrev: string;
  };
  transactions: ParsedTransactionLine[];
  xmlUrl?: string;
  filingUrl?: string;
};

export function accessionToUrls(accessionNo: string, cik?: string) {
  const noDashes = accessionNo.replace(/-/g, "");
  const cikPad = (cik || "").replace(/^0+/, "") || noDashes.slice(0, 10);
  const base = `https://www.sec.gov/Archives/edgar/data/${cikPad}/${noDashes}`;
  return {
    indexUrl: `${base}/${accessionNo}-index.htm`,
    filingUrl: `${base}/${accessionNo}-index.html`,
  };
}

export function transactionHash(parts: {
  accessionNo: string;
  lineIndex: number;
  tradeType: string;
  tradeDate: string;
  qty: number;
  price: number | null;
  isDerivative: boolean;
}): string {
  const raw = [
    parts.accessionNo,
    parts.lineIndex,
    parts.tradeType,
    parts.tradeDate,
    parts.qty,
    parts.price ?? "",
    parts.isDerivative ? "D" : "N",
  ].join("|");
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

function parseTxnBlock(
  block: Record<string, unknown>,
  lineIndex: number,
  isDerivative: boolean,
): ParsedTransactionLine | null {
  const amounts = (block.transactionAmounts ?? {}) as Record<string, unknown>;
  const coding = (block.transactionCoding ?? {}) as Record<string, unknown>;
  const holdings = (block.postTransactionAmounts ?? {}) as Record<string, unknown>;

  const tradeDate =
    dateOnly(block.transactionDate) ??
    dateOnly((block.transactionDate as { value?: unknown })?.value);
  if (!tradeDate) return null;

  const code = str(coding.transactionCode) || str(block.transactionCode);
  const ad = str(amounts.transactionAcquiredDisposedCode) || str(coding.transactionAcquiredDisposedCode);
  const qty = num(amounts.transactionShares) ?? 0;
  if (qty === 0 && !isDerivative) {
    // still keep awards sometimes with 0? skip empty
  }
  const price = num(amounts.transactionPricePerShare);
  const ownedAfter = num(holdings.sharesOwnedFollowingTransaction);
  const tradeType = isDerivative
    ? code === "M" || code === "X" || code === "C"
      ? code
      : classifyNonDerivativeCode(code, ad)
    : classifyNonDerivativeCode(code, ad);

  // OpenInsider-style: sale after option exercise often coded as S with footnote; we keep raw
  let finalType = tradeType;
  if (!isDerivative && code === "S") finalType = "S";

  const ownedBefore =
    ownedAfter != null
      ? ad === "A"
        ? ownedAfter - qty
        : ownedAfter + qty
      : null;
  const deltaOwnPct =
    ownedBefore != null && ownedBefore !== 0
      ? ((ownedAfter! - ownedBefore) / Math.abs(ownedBefore)) * 100
      : null;

  const value = price != null ? Math.abs(price * qty) : null;

  return {
    lineIndex,
    tradeDate,
    tradeType: finalType,
    tradeTypeLabel: tradeTypeLabel(finalType),
    price,
    qty: Math.abs(qty),
    value,
    ownedAfter,
    ownedBefore,
    deltaOwnPct,
    isDerivative,
    securityTitle: str(block.securityTitle) || null,
    notes: null,
  };
}

export function parseForm4Xml(
  xml: string,
  meta: { accessionNo: string; filedAt: Date; xmlUrl?: string },
): ParsedForm4 {
  const doc = parser.parse(xml);
  const root = (doc.ownershipDocument ?? doc) as Record<string, unknown>;
  const issuer = (root.issuer ?? {}) as Record<string, unknown>;
  const owners = asArray(
    root.reportingOwner as Record<string, unknown> | Record<string, unknown>[],
  );
  const owner = (owners[0] ?? {}) as Record<string, unknown>;
  const ownerId = (owner.reportingOwnerId ?? {}) as Record<string, unknown>;
  const rel = (owner.reportingOwnerRelationship ?? {}) as Record<string, unknown>;

  const ndTable = (root.nonDerivativeTable ?? {}) as Record<string, unknown>;
  const dTable = (root.derivativeTable ?? {}) as Record<string, unknown>;

  const nonDeriv = asArray(
    ndTable.nonDerivativeTransaction as
      | Record<string, unknown>
      | Record<string, unknown>[],
  );
  const deriv = asArray(
    dTable.derivativeTransaction as
      | Record<string, unknown>
      | Record<string, unknown>[],
  );

  const transactions: ParsedTransactionLine[] = [];
  let idx = 0;
  for (const t of nonDeriv) {
    const line = parseTxnBlock(t as Record<string, unknown>, idx++, false);
    if (line && line.qty > 0) transactions.push(line);
  }
  for (const t of deriv) {
    const line = parseTxnBlock(t as Record<string, unknown>, idx++, true);
    if (line && line.qty > 0) transactions.push(line);
  }

  // Multi-day flag if unique trade dates > 1
  const dates = new Set(transactions.map((t) => t.tradeDate.toISOString().slice(0, 10)));
  if (dates.size > 1) {
    for (const t of transactions) t.notes = [t.notes, "multi-day"].filter(Boolean).join("; ");
  }

  const officerTitle = str(rel.officerTitle);
  const isDirector = str(rel.isDirector) === "1" || str(rel.isDirector).toLowerCase() === "true";
  const isOfficer = str(rel.isOfficer) === "1" || str(rel.isOfficer).toLowerCase() === "true";
  const isTen = str(rel.isTenPercentOwner) === "1" || str(rel.isTenPercentOwner).toLowerCase() === "true";
  const isOther = str(rel.isOther) === "1" || str(rel.isOther).toLowerCase() === "true";

  const formType = str(root.documentType) || "4";
  const period = dateOnly(root.periodOfReport);

  return {
    accessionNo: meta.accessionNo,
    formType,
    isAmendment: formType.includes("/A") || formType === "4/A",
    filedAt: meta.filedAt,
    documentPeriod: period,
    issuer: {
      cik: str(issuer.issuerCik).padStart(10, "0"),
      name: str(issuer.issuerName),
      ticker: str(issuer.issuerTradingSymbol).toUpperCase(),
    },
    reportingOwner: {
      cik: str(ownerId.rptOwnerCik).padStart(10, "0"),
      name: normalizePersonName(str(ownerId.rptOwnerName)),
      isDirector,
      isOfficer,
      isTenPercentOwner: isTen,
      isOther,
      officerTitle,
      titleAbbrev: abbreviateTitle({
        isDirector,
        isOfficer,
        isTenPercentOwner: isTen,
        officerTitle,
      }),
    },
    transactions: transactions.map((t) => ({
      ...t,
      // attach multi-day via notes already
    })),
    xmlUrl: meta.xmlUrl,
  };
}

export function filingDelayDays(tradeDate: Date, filedAt: Date): number {
  return Math.max(0, daysBetween(tradeDate, filedAt));
}

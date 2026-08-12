/**
 * Polite SEC EDGAR client.
 * Rate limit: ~10 req/s max; we stay well under with delays.
 * Requires SEC_USER_AGENT with app name + contact email.
 */

const DEFAULT_UA =
  process.env.SEC_USER_AGENT ||
  "ShorlyInsider/0.1 (research MVP; contact@example.com)";

let lastRequestAt = 0;
const MIN_GAP_MS = 200;

async function throttle() {
  const now = Date.now();
  const wait = MIN_GAP_MS - (now - lastRequestAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestAt = Date.now();
}

export async function secFetch(url: string, init?: RequestInit): Promise<Response> {
  await throttle();
  const headers = new Headers(init?.headers);
  headers.set("User-Agent", DEFAULT_UA);
  headers.set("Accept", "application/json, text/plain, */*");
  headers.set("Accept-Encoding", "gzip, deflate");
  return fetch(url, { ...init, headers });
}

export type SecSubmissionFiling = {
  accessionNumber: string;
  filingDate: string;
  reportDate?: string;
  form: string;
  primaryDocument?: string;
  primaryDocDescription?: string;
};

export type CompanyTickersMap = Record<
  string,
  { cik_str: number; ticker: string; title: string }
>;

/** Known seed universe (CIK zero-padded) */
export const SEED_UNIVERSE: {
  ticker: string;
  cik: string;
  name: string;
  sector: string;
  industry: string;
}[] = [
  {
    ticker: "AAPL",
    cik: "0000320193",
    name: "Apple Inc.",
    sector: "Technology",
    industry: "Consumer Electronics",
  },
  {
    ticker: "META",
    cik: "0001326801",
    name: "Meta Platforms, Inc.",
    sector: "Technology",
    industry: "Internet Content & Information",
  },
  {
    ticker: "TSLA",
    cik: "0001318605",
    name: "Tesla, Inc.",
    sector: "Consumer Cyclical",
    industry: "Auto Manufacturers",
  },
  {
    ticker: "NVDA",
    cik: "0001045810",
    name: "NVIDIA Corporation",
    sector: "Technology",
    industry: "Semiconductors",
  },
  {
    ticker: "AMZN",
    cik: "0001018724",
    name: "Amazon.com, Inc.",
    sector: "Consumer Cyclical",
    industry: "Internet Retail",
  },
  {
    ticker: "MSFT",
    cik: "0000789019",
    name: "Microsoft Corporation",
    sector: "Technology",
    industry: "Software—Infrastructure",
  },
];

export async function fetchCompanySubmissions(cik: string): Promise<{
  name: string;
  tickers: string[];
  filings: SecSubmissionFiling[];
}> {
  const padded = cik.padStart(10, "0");
  const url = `https://data.sec.gov/submissions/CIK${padded}.json`;
  const res = await secFetch(url);
  if (!res.ok) {
    throw new Error(`SEC submissions ${padded}: ${res.status} ${await res.text()}`);
  }
  const data = (await res.json()) as {
    name: string;
    tickers?: string[];
    filings: {
      recent: {
        accessionNumber: string[];
        filingDate: string[];
        reportDate: string[];
        form: string[];
        primaryDocument: string[];
        primaryDocDescription: string[];
      };
    };
  };

  const recent = data.filings.recent;
  const filings: SecSubmissionFiling[] = [];
  for (let i = 0; i < recent.accessionNumber.length; i++) {
    const form = recent.form[i];
    if (form !== "4" && form !== "4/A") continue;
    filings.push({
      accessionNumber: recent.accessionNumber[i],
      filingDate: recent.filingDate[i],
      reportDate: recent.reportDate?.[i],
      form,
      primaryDocument: recent.primaryDocument?.[i],
      primaryDocDescription: recent.primaryDocDescription?.[i],
    });
  }
  return { name: data.name, tickers: data.tickers ?? [], filings };
}

/**
 * Resolve ownership XML URL for a Form 4 filing.
 * Prefer raw form4.xml from index.json — primaryDocument often points at
 * xslF345X05/form4.xml which is the browser-styled path, not raw ownership XML.
 */
export async function resolveForm4XmlUrl(
  cik: string,
  accessionNo: string,
  primaryDocument?: string,
): Promise<string | null> {
  const cikNum = String(Number(cik));
  const acc = accessionNo.replace(/-/g, "");
  const base = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${acc}`;

  const indexUrl = `${base}/index.json`;
  try {
    const res = await secFetch(indexUrl);
    if (res.ok) {
      const idx = (await res.json()) as {
        directory: { item: { name: string; type: string }[] };
      };
      const items = idx.directory?.item ?? [];
      const xmls = items.filter(
        (i) =>
          i.name.toLowerCase().endsWith(".xml") &&
          !i.name.toLowerCase().includes("xsl"),
      );
      // Prefer ownership / form4 xml
      const form4 =
        xmls.find((i) => /^form4/i.test(i.name)) ||
        xmls.find((i) => /ownership|primary_doc|wk-form4/i.test(i.name)) ||
        xmls[0];
      if (form4) return `${base}/${form4.name}`;
    }
  } catch {
    /* fall through */
  }

  if (primaryDocument) {
    // Strip XSL folder prefix: xslF345X05/form4.xml → form4.xml
    const baseName = primaryDocument.split("/").pop() || primaryDocument;
    if (baseName.toLowerCase().endsWith(".xml")) {
      return `${base}/${baseName}`;
    }
  }

  return null;
}

export async function downloadText(url: string): Promise<string> {
  const res = await secFetch(url);
  if (!res.ok) throw new Error(`Download failed ${url}: ${res.status}`);
  return res.text();
}

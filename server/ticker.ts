import { publicProcedure, router } from "./_core/trpc";

export type TickerItem = {
  symbol: string;
  price: string;
  change: string;
  positive: boolean | null;
  isLive: boolean;
  source: "Kraken" | "Twelve Data" | null;
};

export type TickerResponse = {
  items: TickerItem[];
  source: "kraken" | "twelve-data" | "mixed" | "unavailable";
  asOf: number;
};

type KrakenTicker = { c?: string[]; o?: string };
type KrakenResult = Record<string, KrakenTicker>;
type TwelveQuote = { symbol?: string; close?: string | number; price?: string | number; percent_change?: string | number };
type Instrument = { symbol: string; decimals: number; twelveSymbol: string; krakenKey?: string; krakenSymbol?: string };

export const TICKER_INSTRUMENTS: Instrument[] = [
  { symbol: "EUR/USD", decimals: 5, twelveSymbol: "EUR/USD" },
  { symbol: "GBP/USD", decimals: 5, twelveSymbol: "GBP/USD" },
  { symbol: "USD/JPY", decimals: 3, twelveSymbol: "USD/JPY" },
  { symbol: "XAU/USD", decimals: 2, twelveSymbol: "XAU/USD" },
  { symbol: "BTC/USD", decimals: 2, twelveSymbol: "BTC/USD", krakenKey: "XXBTZUSD", krakenSymbol: "BTC/USD" },
  { symbol: "ETH/USD", decimals: 2, twelveSymbol: "ETH/USD", krakenKey: "XETHZUSD", krakenSymbol: "ETH/USD" },
  { symbol: "SOL/USD", decimals: 2, twelveSymbol: "SOL/USD", krakenKey: "SOLUSD", krakenSymbol: "SOL/USD" },
];

const KRAKEN_SYMBOLS = TICKER_INSTRUMENTS.filter((instrument): instrument is Instrument & { krakenKey: string; krakenSymbol: string } => Boolean(instrument.krakenKey && instrument.krakenSymbol));
const CACHE_TTL_MS = 5_000;
let cachedResponse: TickerResponse | null = null;
let inFlightRefresh: Promise<TickerResponse> | null = null;

export function resetTickerCacheForTests() {
  cachedResponse = null;
  inFlightRefresh = null;
}

function formatPrice(value: number, decimals: number) {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function formatChange(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export function krakenQuote(result: KrakenResult, key: string, symbol: string, decimals: number): TickerItem | null {
  const ticker = result[key];
  const price = Number(ticker?.c?.[0]);
  const openingPrice = Number(ticker?.o);
  if (!Number.isFinite(price)) return null;
  const change = Number.isFinite(openingPrice) && openingPrice !== 0 ? ((price / openingPrice) - 1) * 100 : null;
  return { symbol, price: formatPrice(price, decimals), change: formatChange(change), positive: change === null ? null : change >= 0, isLive: true, source: "Kraken" };
}

function unavailableQuote(instrument: Instrument): TickerItem {
  return { symbol: instrument.symbol, price: "—", change: "—", positive: null, isLive: false, source: null };
}

export function mergeKrakenQuotes(result: KrakenResult): TickerItem[] {
  const liveBySymbol = new Map(
    KRAKEN_SYMBOLS
      .map(definition => krakenQuote(result, definition.krakenKey, definition.krakenSymbol, definition.decimals))
      .filter((quote): quote is TickerItem => quote !== null)
      .map(quote => [quote.symbol, quote]),
  );
  return TICKER_INSTRUMENTS.map(instrument => liveBySymbol.get(instrument.symbol) ?? unavailableQuote(instrument));
}

function twelveUrl(symbols: string[]) {
  const key = process.env.TWELVE_DATA_API_KEY;
  if (!key) return null;
  return `https://api.twelvedata.com/quote?${new URLSearchParams({ symbol: symbols.join(","), apikey: key }).toString()}`;
}

function normalizeTwelveQuotes(payload: unknown): TwelveQuote[] {
  if (Array.isArray(payload)) return payload as TwelveQuote[];
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  if (typeof record.symbol === "string") return [record as TwelveQuote];
  return Object.values(record).filter(value => value && typeof value === "object") as TwelveQuote[];
}

export function mergeTwelveQuotes(payload: unknown): TickerItem[] {
  const quotes = normalizeTwelveQuotes(payload);
  const bySymbol = new Map(quotes.map(quote => [quote.symbol?.replace(" ", "").toUpperCase(), quote]));
  return TICKER_INSTRUMENTS.map(instrument => {
    const quote = bySymbol.get(instrument.twelveSymbol.replace("/", "").toUpperCase()) ?? bySymbol.get(instrument.twelveSymbol.toUpperCase());
    const price = Number(quote?.close ?? quote?.price);
    const change = Number(quote?.percent_change);
    if (!Number.isFinite(price)) return unavailableQuote(instrument);
    return { symbol: instrument.symbol, price: formatPrice(price, instrument.decimals), change: formatChange(Number.isFinite(change) ? change : null), positive: Number.isFinite(change) ? change >= 0 : null, isLive: true, source: "Twelve Data" as const };
  });
}

async function fetchKraken(): Promise<TickerItem[]> {
  const response = await fetch("https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD", { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8_000) });
  const data = await response.json() as { error?: string[]; result?: KrakenResult };
  if (!response.ok || data.error?.length || !data.result) throw new Error(data.error?.join(", ") || `Kraken returned ${response.status}`);
  return mergeKrakenQuotes(data.result);
}

async function fetchTwelveData(): Promise<TickerItem[]> {
  const url = twelveUrl(TICKER_INSTRUMENTS.map(instrument => instrument.twelveSymbol));
  if (!url) throw new Error("Twelve Data is not configured");
  const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8_000) });
  const payload = await response.json() as Record<string, unknown>;
  if (!response.ok || payload.status === "error" || payload.code) throw new Error(typeof payload.message === "string" ? payload.message : `Twelve Data returned ${response.status}`);
  return mergeTwelveQuotes(payload);
}

export async function getTickerResponse(): Promise<TickerResponse> {
  const now = Date.now();
  if (cachedResponse && now - cachedResponse.asOf < CACHE_TTL_MS) return cachedResponse;
  if (inFlightRefresh) return inFlightRefresh;

  inFlightRefresh = (async () => {
    const [krakenResult, twelveResult] = await Promise.allSettled([fetchKraken(), fetchTwelveData()]);
    const krakenItems = krakenResult.status === "fulfilled" ? krakenResult.value : [];
    const twelveItems = twelveResult.status === "fulfilled" ? twelveResult.value : [];
    if (krakenResult.status === "rejected") console.warn("[Ticker] Kraken quote refresh unavailable", krakenResult.reason);
    if (twelveResult.status === "rejected") console.warn("[Ticker] Twelve Data quote refresh unavailable", twelveResult.reason);

    const krakenBySymbol = new Map(krakenItems.filter(item => item.isLive).map(item => [item.symbol, item]));
    const twelveBySymbol = new Map(twelveItems.filter(item => item.isLive).map(item => [item.symbol, item]));
    const items = TICKER_INSTRUMENTS.map(instrument => twelveBySymbol.get(instrument.symbol) ?? krakenBySymbol.get(instrument.symbol) ?? unavailableQuote(instrument));
    const liveSources = new Set(items.filter(item => item.isLive).map(item => item.source));
    const source: TickerResponse["source"] = liveSources.size === 0 ? "unavailable" : liveSources.size > 1 ? "mixed" : liveSources.has("Twelve Data") ? "twelve-data" : "kraken";
    const response = { items, source, asOf: Date.now() };
    cachedResponse = response;
    return response;
  })();

  try {
    return await inFlightRefresh;
  } finally {
    inFlightRefresh = null;
  }
}

export const tickerRouter = router({ quotes: publicProcedure.query(getTickerResponse) });

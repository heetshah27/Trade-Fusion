import { afterEach, describe, expect, it, vi } from "vitest";
import { getTickerResponse, krakenQuote, mergeKrakenQuotes, mergeTwelveQuotes, resetTickerCacheForTests } from "./ticker";

describe("live ticker quote mapping", () => {
  it("formats a real Kraken quote and calculates its change from the exchange opening price", () => {
    expect(krakenQuote({ XXBTZUSD: { c: ["64001.125"], o: "63200" } }, "XXBTZUSD", "BTC/USD", 2)).toEqual({
      symbol: "BTC/USD", price: "64,001.13", change: "+1.27%", positive: true, isLive: true, source: "Kraken",
    });
  });

  it("retains an explicit unavailable state when a real exchange quote is missing", () => {
    const items = mergeKrakenQuotes({ XXBTZUSD: { c: ["64000"], o: "64000" } });
    expect(items.find(item => item.symbol === "BTC/USD")?.isLive).toBe(true);
    expect(items.find(item => item.symbol === "EUR/USD")).toMatchObject({ price: "—", change: "—", isLive: false, source: null });
  });

  it("normalizes Twelve Data quote responses for forex and metals", () => {
    const items = mergeTwelveQuotes({
      "EUR/USD": { symbol: "EUR/USD", close: "1.17425", percent_change: "0.24" },
      "XAU/USD": { symbol: "XAU/USD", close: "4210.70", percent_change: "-0.31" },
    });
    expect(items.find(item => item.symbol === "EUR/USD")).toMatchObject({ price: "1.17425", change: "+0.24%", isLive: true, source: "Twelve Data" });
    expect(items.find(item => item.symbol === "XAU/USD")).toMatchObject({ price: "4,210.70", change: "-0.31%", positive: false });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetTickerCacheForTests();
  });

  it("uses live crypto quotes and marks non-covered instruments unavailable when Twelve Data is not configured", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: [], result: { XXBTZUSD: { c: ["64000"], o: "63200" }, XETHZUSD: { c: ["1880"], o: "1900" }, SOLUSD: { c: ["76"], o: "75" } },
    }), { status: 200 })));
    const response = await getTickerResponse();
    expect(response.source).toBe("kraken");
    expect(response.items.find(item => item.symbol === "BTC/USD")?.isLive).toBe(true);
    expect(response.items.find(item => item.symbol === "EUR/USD")).toMatchObject({ price: "—", isLive: false });
  });

  it("returns unavailable rather than displaying fabricated prices when providers fail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("provider timeout")));
    const response = await getTickerResponse();
    expect(response.source).toBe("unavailable");
    expect(response.items.every(item => item.price === "—" && item.isLive === false)).toBe(true);
  });
});

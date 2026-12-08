import { describe, expect, it } from "vitest";
import { forexStatus, goldStatus, marketStatusForSymbol, regularTradingHoursForSymbol } from "./marketHours";

const utc = (value: string) => new Date(value);

describe("market hours", () => {
  it("handles the forex daily New York break and DST-safe weekly window", () => {
    expect(forexStatus(utc("2026-12-07T21:58:00Z"))).toMatchObject({ isOpen: true }); // 16:58 ET, before the break
    expect(forexStatus(utc("2026-12-07T21:59:00Z"))).toMatchObject({ isOpen: false, reason: "daily break" });
    expect(forexStatus(utc("2026-12-07T22:05:00Z"))).toMatchObject({ isOpen: true });
    expect(forexStatus(utc("2026-07-06T20:59:00Z"))).toMatchObject({ isOpen: false, reason: "daily break" }); // 16:59 EDT
    expect(forexStatus(utc("2026-07-12T20:00:00Z"))).toMatchObject({ isOpen: false, reason: "weekend" });
    expect(forexStatus(utc("2026-07-12T21:05:00Z"))).toMatchObject({ isOpen: true }); // Sunday 17:05 EDT
  });

  it("handles the XAU/USD UTC daily break and weekly close", () => {
    expect(goldStatus(utc("2026-12-08T12:00:00Z"))).toMatchObject({ isOpen: true });
    expect(goldStatus(utc("2026-12-08T21:57:00Z"))).toMatchObject({ isOpen: true });
    expect(goldStatus(utc("2026-12-08T22:00:00Z"))).toMatchObject({ isOpen: false, reason: "daily break" });
    expect(goldStatus(utc("2026-12-08T23:05:00Z"))).toMatchObject({ isOpen: true });
    expect(goldStatus(utc("2026-12-11T21:54:00Z"))).toMatchObject({ isOpen: false, reason: "weekend" });
    expect(goldStatus(utc("2026-12-13T23:04:00Z"))).toMatchObject({ isOpen: false, reason: "weekend" });
    expect(goldStatus(utc("2026-12-13T23:05:00Z"))).toMatchObject({ isOpen: true });
  });

  it("keeps crypto open on weekends and maps banner symbols", () => {
    expect(marketStatusForSymbol("BTC/USD", utc("2026-12-12T12:00:00Z"))).toMatchObject({ isOpen: true });
    expect(marketStatusForSymbol("XAU/USD", utc("2026-12-08T22:00:00Z"))).toMatchObject({ isOpen: false });
    expect(regularTradingHoursForSymbol("EUR/USD")).toContain("Sun 17:05–Fri 16:59 New York time");
    expect(regularTradingHoursForSymbol("XAU/USD")).toContain("21:58–23:05 UTC");
  });
});

export type MarketStatus = {
  isOpen: boolean;
  label: "Open" | "Closed";
  reason?: "daily break" | "weekend";
};

type NewYorkParts = { weekday: number; hour: number; minute: number };

function newYorkParts(date: Date): NewYorkParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(values.weekday ?? "");
  return { weekday, hour: Number(values.hour) % 24, minute: Number(values.minute) };
}

function minuteOfDay(hour: number, minute: number) {
  return hour * 60 + minute;
}

function forexStatus(date: Date): MarketStatus {
  const { weekday, hour, minute } = newYorkParts(date);
  const time = minuteOfDay(hour, minute);
  if (weekday === 0) return time >= 17 * 60 + 5 ? { isOpen: true, label: "Open" } : { isOpen: false, label: "Closed", reason: "weekend" };
  if (weekday === 6) return { isOpen: false, label: "Closed", reason: "weekend" };
  if (time >= 16 * 60 + 59 && time < 17 * 60 + 5) return { isOpen: false, label: "Closed", reason: "daily break" };
  return { isOpen: true, label: "Open" };
}

function goldStatus(date: Date): MarketStatus {
  const weekday = date.getUTCDay();
  const time = minuteOfDay(date.getUTCHours(), date.getUTCMinutes());
  if (weekday === 0) return time >= 23 * 60 + 5 ? { isOpen: true, label: "Open" } : { isOpen: false, label: "Closed", reason: "weekend" };
  if (weekday === 6) return { isOpen: false, label: "Closed", reason: "weekend" };
  if (weekday === 5 && time >= 21 * 60 + 54) return { isOpen: false, label: "Closed", reason: "weekend" };
  if (time >= 21 * 60 + 58 && time < 23 * 60 + 5) return { isOpen: false, label: "Closed", reason: "daily break" };
  return { isOpen: true, label: "Open" };
}

export function marketStatusForSymbol(symbol: string, date = new Date()): MarketStatus {
  const normalized = symbol.replace("/", "").toUpperCase();
  if (["BTCUSD", "ETHUSD", "SOLUSD"].includes(normalized)) return { isOpen: true, label: "Open" };
  if (normalized === "XAUUSD") return goldStatus(date);
  if (["EURUSD", "GBPUSD", "USDJPY"].includes(normalized)) return forexStatus(date);
  return { isOpen: true, label: "Open" };
}

export function regularTradingHoursForSymbol(symbol: string) {
  const normalized = symbol.replace("/", "").toUpperCase();
  if (["BTCUSD", "ETHUSD", "SOLUSD"].includes(normalized)) return "24 hours a day, 7 days a week";
  if (normalized === "XAUUSD") return "Sun 23:05–Fri 21:54 UTC; daily break 21:58–23:05 UTC";
  if (["EURUSD", "GBPUSD", "USDJPY"].includes(normalized)) return "Sun 17:05–Fri 16:59 New York time; daily break 16:59–17:05";
  return "Regular hours vary by venue";
}

export { forexStatus, goldStatus };

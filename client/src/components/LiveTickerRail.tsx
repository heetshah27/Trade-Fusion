import React from "react";
import { trpc } from "@/lib/trpc";
import { marketStatusForSymbol, regularTradingHoursForSymbol } from "@/lib/marketHours";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Activity, CircleAlert } from "lucide-react";

const unavailableTickers = ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD", "BTC/USD", "ETH/USD", "SOL/USD"].map(symbol => ({ symbol, price: "—", change: "—", positive: null, isLive: false, source: null }));

export function LiveTickerRail({ compact = false, reducedMotion = false }: { compact?: boolean; reducedMotion?: boolean }) {
  const [now, setNow] = React.useState(() => new Date());
  const { data, isLoading, isError } = trpc.ticker.quotes.useQuery(undefined, {
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    staleTime: 4_000,
  });
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const tickers = data?.items ?? unavailableTickers;
  const status = isLoading ? "Connecting" : isError || data?.source === "unavailable" ? "Live prices unavailable" : "Live prices";
  const updated = data?.asOf ? new Date(data.asOf).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null;

  return (
    <div data-testid={compact ? "header-live-ticker" : "market-ticker-rail"} data-full-bleed="true" data-motion={reducedMotion ? "disabled" : "enabled"} className={`tf-ticker-rail relative z-30 w-full overflow-hidden border-b border-white/[0.08] bg-[#050609] ${compact ? "py-2" : "py-2.5"}`}>
      <div className="flex items-center gap-4 px-4 sm:px-6">
        <span className={`hidden shrink-0 items-center gap-1.5 border-r border-white/[0.08] pr-4 font-mono text-[8px] uppercase tracking-[0.14em] sm:flex ${data?.source === "unavailable" || isError ? "text-amber-300" : "text-emerald-300"}`}>
          {data?.source === "unavailable" || isError ? <CircleAlert className="h-3 w-3" /> : <Activity className="h-3 w-3" />}
          {status}
          {updated && <span className="text-slate-600">· {updated}</span>}
        </span>
        <div className="min-w-0 flex-1 overflow-hidden">
          <div className={`${reducedMotion ? "" : "animate-ticker"} flex min-w-max items-center gap-7 font-mono text-xs`}>
            {[...tickers, ...tickers].map((ticker, index) => (
              <div key={`${ticker.symbol}-${index}`} className="flex shrink-0 items-center gap-2">
                {(() => {
                  const market = marketStatusForSymbol(ticker.symbol, now);
                  return <>
                    <span className="text-slate-400">{ticker.symbol}{ticker.isLive ? <span className="ml-1 text-emerald-400/80">●</span> : <span className="ml-1 text-[8px] uppercase tracking-wide text-amber-300/70">{isLoading ? "…" : "Unavailable"}</span>}</span>
                    <span className="font-semibold text-white">{ticker.price}</span>
                    <span className={ticker.positive === null ? "text-slate-600" : ticker.positive ? "font-medium text-emerald-400" : "font-medium text-red-400"}>{ticker.change}</span>
                    {!market.isOpen && <Tooltip>
                      <TooltipTrigger asChild>
                        <span aria-label={`${ticker.symbol} market closed: ${market.reason ?? "outside regular hours"}`} className="cursor-help rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-1.5 py-0.5 text-[8px] uppercase tracking-wide text-amber-200">Closed</span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" sideOffset={6} className="max-w-[280px] border border-amber-200/20 bg-[#101827] text-[11px] leading-4 text-slate-100 shadow-xl">
                        <p className="font-semibold text-amber-200">{ticker.symbol} market closed</p>
                        <p className="mt-1 text-slate-300">Regular hours: {regularTradingHoursForSymbol(ticker.symbol)}.</p>
                        <p className="mt-1 text-slate-500">Current status: {market.reason === "daily break" ? "scheduled maintenance break" : "weekly market closure"}.</p>
                      </TooltipContent>
                    </Tooltip>}
                  </>;
                })()}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

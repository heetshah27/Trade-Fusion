import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { BarChart3, BookOpenCheck, CalendarDays, ChartNoAxesCombined, ChevronRight, CircleUserRound, FlaskConical, Instagram, LayoutDashboard, LogOut, MessagesSquare, Plus, ShieldCheck, UserRound, WalletCards } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { TradeFusionBrand } from "./TradeFusionBrand";
import { BacktestBetaBadge } from "./BacktestBetaBadge";
import { appRoutes } from "@/lib/appRoutes";
import { trpc } from "@/lib/trpc";
import { NotificationMenu } from "./NotificationMenu";
import WorkspaceEntryChooser from "./WorkspaceEntryChooser";
import { HighImpactNewsAlert } from "./HighImpactNewsAlert";
import { LiveTickerRail } from "./LiveTickerRail";
import { TradingAccountProvider, shouldShowWorkspaceEntry, useTradingAccount } from "@/contexts/TradingAccountContext";

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", subtitle: "Command center", path: appRoutes.dashboard },
  { icon: WalletCards, label: "Trades", subtitle: "Manual trade ledger", path: appRoutes.trades },
  { icon: BookOpenCheck, label: "Journal", subtitle: "Ideas and reviews", path: appRoutes.journal },
  { icon: Instagram, label: "Content Studio", subtitle: "Weekly trade stories", path: appRoutes.content },
  { icon: BarChart3, label: "Setup Analytics", subtitle: "Live trade patterns", path: appRoutes.analytics },
  { icon: FlaskConical, label: "Backtest", subtitle: "Simulated strategy lab", path: appRoutes.backtest },
  { icon: CalendarDays, label: "Market Calendar", subtitle: "Macro events", path: appRoutes.calendar },
  { icon: MessagesSquare, label: "Trader’s Room", subtitle: "Member discussion", path: appRoutes.community },
  { icon: UserRound, label: "Account", subtitle: "Profile and privacy", path: appRoutes.account },
];
const mobileMenuItems = [menuItems[0], menuItems[1], menuItems[3], menuItems[2], menuItems[5]];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { loading, user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const { data: profile } = trpc.account.profile.useQuery(undefined, { enabled: Boolean(user) });
  const { data: accounts = [], isLoading: accountsLoading } = trpc.tradingAccounts.list.useQuery(undefined, { enabled: Boolean(user) });
  const { data: accountPreference, isLoading: preferenceLoading } = trpc.tradingAccounts.preference.useQuery(undefined, { enabled: Boolean(user) });
  const setActiveAccount = trpc.tradingAccounts.setActive.useMutation();

  if (loading) return <DashboardLayoutSkeleton />;

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#07101f] px-6 text-white">
        <div className="tf-blue-glow w-full max-w-sm rounded-[1.25rem] border border-blue-300/10 bg-[#101d35]/90 p-8 text-center shadow-2xl"><div className="mb-7 flex justify-center"><TradeFusionBrand mode="compact" /></div>
          <ShieldCheck className="mx-auto h-7 w-7 text-[oklch(0.70_0.16_250)]" />
          <h1 className="mt-4 text-xl font-semibold">Secure workspace</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">Sign in to access your private Trade Fusion journal.</p>
          <Button onClick={startLogin} className="mt-6 w-full bg-[oklch(0.66_0.18_250)] text-white hover:bg-[oklch(0.72_0.18_250)]">Sign in to continue</Button>
        </div>
      </div>
    );
  }

  return (
    <TradingAccountProvider accounts={accounts} preferredAccountId={accountPreference?.lastActiveAccountId} preferenceLoaded={!preferenceLoading} persistSelection={id => { setActiveAccount.mutate({ accountId: id }); }}>
      <DashboardShell profile={profile} user={user} logout={logout} location={location} setLocation={setLocation} accountsLoading={accountsLoading}>{children}</DashboardShell>
    </TradingAccountProvider>
  );
}

function DashboardShell({ children, profile, user, logout, location, setLocation, accountsLoading }: { children: React.ReactNode; profile?: { name?: string | null; avatarUrl?: string | null }; user: { name?: string | null }; logout: () => Promise<void>; location: string; setLocation: (path: string) => void; accountsLoading: boolean }) {
  const { accounts, selectAccount, selectedAccount: activeAccount } = useTradingAccount();
  const [showChooser, setShowChooser] = useState(false);
  const [switchingAccountId, setSwitchingAccountId] = useState<number | null>(null);
  useEffect(() => {
    if (accountsLoading || location !== appRoutes.dashboard) return;
    // Returning members with a saved account should go straight to that account's dashboard.
    // Only show onboarding after the private account query confirms there are no accounts.
    setShowChooser(accounts.length === 0 && shouldShowWorkspaceEntry());
  }, [accounts, accountsLoading, location]);
  useEffect(() => {
    if (switchingAccountId === null) return;
    const timer = window.setTimeout(() => setSwitchingAccountId(null), 420);
    return () => window.clearTimeout(timer);
  }, [switchingAccountId]);
  const switchAccount = (id: number) => {
    if (id === activeAccount?.id) return;
    selectAccount(id);
    setSwitchingAccountId(id);
    if (location !== appRoutes.dashboard) setLocation(appRoutes.dashboard);
  };

  return (
    <SidebarProvider style={{ "--sidebar-width": "258px" } as CSSProperties}>
      <HighImpactNewsAlert enabled={!showChooser} userKey={user.name ?? "authenticated-user"} onOpenCalendar={() => setLocation(appRoutes.calendar)} />
      <Sidebar collapsible="icon" className="border-r border-white/[0.07] bg-[#070a10] text-slate-300">
        <SidebarHeader className="h-[68px] border-b border-white/[0.07] px-3 py-0">
          <div className="flex h-full items-center gap-3 px-2">
            <div className="min-w-0 group-data-[collapsible=icon]:hidden"><TradeFusionBrand mode="compact" markSize="small" /></div>
            <div className="hidden group-data-[collapsible=icon]:block"><TradeFusionBrand mode="compact" markSize="small" /></div>
          </div>
        </SidebarHeader>

        <SidebarContent className="px-3 py-4">
          <p className="mb-2 px-2 font-mono text-[9px] uppercase tracking-[0.22em] text-slate-600 group-data-[collapsible=icon]:hidden">Workspace</p>
          <SidebarMenu>
            {menuItems.map((item) => {
              const isActive = location === item.path;
              return (
                <SidebarMenuItem key={item.path}>
                  <SidebarMenuButton
                    isActive={isActive}
                    onClick={() => setLocation(item.path)}
                    tooltip={item.label}
                    className={`tf-press relative h-[50px] rounded-lg px-3 text-slate-400 transition-colors hover:bg-blue-400/[0.06] hover:text-white data-[active=true]:border data-[active=true]:border-blue-300/30 data-[active=true]:bg-blue-500/[0.10] data-[active=true]:text-white ${isActive ? "before:absolute before:bottom-2 before:left-0 before:top-2 before:w-0.5 before:rounded-full before:bg-blue-300" : ""}`}
                  >
                    <item.icon className={`h-[18px] w-[18px] ${isActive ? "text-blue-300" : ""}`} />
                    <span className="flex min-w-0 flex-1 flex-col text-left group-data-[collapsible=icon]:hidden">
                      <span className="flex items-center gap-2 text-sm font-medium leading-4">{item.label}{item.path === appRoutes.backtest && <BacktestBetaBadge />}</span>
                      <span className="mt-0.5 text-[10px] font-normal text-slate-600">{item.subtitle}</span>
                    </span>
                    {isActive && <ChevronRight className="h-3.5 w-3.5 text-blue-300 group-data-[collapsible=icon]:hidden" />}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>

          <div className="mt-8 rounded-xl border border-blue-300/[0.14] bg-gradient-to-br from-blue-400/[0.09] to-transparent p-3 group-data-[collapsible=icon]:hidden">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300"><ShieldCheck className="h-3.5 w-3.5 text-blue-300" /> Private data</div>
            <p className="mt-1.5 text-[11px] leading-4 text-slate-600">Your executions and notes remain account-specific.</p>
          </div>
        </SidebarContent>

        <SidebarFooter className="border-t border-white/[0.07] p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <Avatar className="h-8 w-8 border border-white/10 bg-slate-800">
              <AvatarImage src={profile?.avatarUrl ?? undefined} alt={`${profile?.name || user.name || "Trader"} profile`} />
              <AvatarFallback className="bg-slate-800 text-xs text-[oklch(0.70_0.16_250)]">{user.name?.charAt(0).toUpperCase() ?? <CircleUserRound className="h-4 w-4" />}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
              <p className="truncate text-xs font-medium text-slate-200">{profile?.name || user.name || "Trader"}</p>
              <p className="mt-0.5 truncate text-[10px] text-slate-600">Private account</p>
            </div>
            <button onClick={() => void logout()} className="rounded-md p-1.5 text-slate-600 transition-colors hover:bg-white/[0.06] hover:text-slate-200 group-data-[collapsible=icon]:hidden" aria-label="Sign out"><LogOut className="h-3.5 w-3.5" /></button>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-h-screen bg-[#06090f]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-white/[0.07] bg-[#06090f]/92 px-5 backdrop-blur-xl lg:px-7">
          <div className="flex items-center gap-3">
            <SidebarTrigger className="h-9 w-9 rounded-lg border border-white/[0.08] bg-white/[0.025] text-slate-400 hover:bg-white/[0.06] hover:text-white" />
            <div className="hidden h-5 w-px bg-white/[0.08] sm:block" />
            <div className="hidden sm:block">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-600">Live workspace</p>
              <p className="mt-0.5 text-xs text-slate-400">Private live-trade workspace</p>
            </div>
          </div>
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2"><NotificationMenu />{accounts.length > 0 && <select aria-label="Active trading account" aria-busy={switchingAccountId !== null} disabled={switchingAccountId !== null} value={activeAccount?.id ?? ""} onChange={event => { const account = accounts.find(item => item.id === Number(event.target.value)); if (account) switchAccount(account.id); }} className="block max-w-[108px] rounded-full border border-blue-300/[0.18] bg-blue-400/[0.09] px-2 py-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-blue-100 outline-none transition-opacity disabled:cursor-wait disabled:opacity-60 sm:max-w-[150px] sm:px-3 sm:tracking-[0.10em]"><option value="" disabled>Select account</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</select>}<div className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] transition-colors sm:flex ${switchingAccountId !== null ? "border-blue-200/[0.30] bg-blue-400/[0.15] text-blue-100" : "border-blue-300/[0.18] bg-blue-400/[0.09] text-blue-200"}`}><span className={`h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_10px_oklch(0.66_0.19_255)] ${switchingAccountId !== null ? "animate-pulse" : ""}`} /> {switchingAccountId !== null ? "Switching…" : activeAccount ? activeAccount.name : "Secure sync"}</div></div>
        </header>
        <LiveTickerRail compact />
        <main className="relative min-w-0 tf-mobile-safe-bottom" aria-busy={switchingAccountId !== null}><div key={`${location}:${activeAccount?.id ?? "none"}`} className={location === appRoutes.dashboard ? "tf-account-dashboard-enter" : undefined}>{children}</div></main>
        <nav aria-label="Mobile workspace navigation" className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-6 rounded-2xl border border-white/[0.12] bg-[#0b162a]/95 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,.42)] backdrop-blur-xl md:hidden">
          {mobileMenuItems.map((item) => {
            const isActive = location === item.path;
            return <button key={item.path} type="button" onClick={() => setLocation(item.path)} className={`tf-press flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[9px] font-medium ${isActive ? "bg-blue-400/[0.16] text-blue-100" : "text-slate-500"}`}><item.icon className="h-4 w-4" /><span className="max-w-full truncate">{item.label.replace("Trader’s ", "")}</span></button>;
          })}
          <button type="button" onClick={() => { setLocation(appRoutes.trades); window.setTimeout(() => window.dispatchEvent(new Event("trade-fusion:open-log-trade")), 120); }} className="tf-press flex flex-col items-center justify-center gap-1 rounded-xl bg-gradient-to-br from-blue-400 to-blue-600 px-1 py-1.5 text-[9px] font-bold text-white shadow-[0_8px_20px_oklch(0.40_0.18_255_/_0.38)]"><Plus className="h-4 w-4" /><span>Log</span></button>
        </nav>
      </SidebarInset>
      {switchingAccountId !== null && <div className="tf-account-switch-overlay" role="status" aria-live="polite"><div className="tf-account-switch-card"><span className="tf-account-switch-spinner" /><div><p className="font-mono text-[9px] uppercase tracking-[0.18em] text-blue-200">Account workspace</p><p className="mt-1 text-sm font-medium text-white">Loading {accounts.find(account => account.id === switchingAccountId)?.name ?? "account"} dashboard</p></div></div></div>}
      {showChooser && <WorkspaceEntryChooser onComplete={() => setShowChooser(false)} />}
    </SidebarProvider>
  );
}

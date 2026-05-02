import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@workspace/replit-auth-web";
import NotFound from "@/pages/not-found";
import ChatPage from "@/pages/chat";
import AdminPage from "@/pages/admin";
import AdminApiKeysPage from "@/pages/admin-api-keys";
import AdminStatsPage from "@/pages/admin-stats";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000 } },
});

/* ── Watery colours (shared with login) ── */
const C = {
  bg:         "#050e1a",
  surface:    "#0a1f35",
  border:     "#0e3460",
  accent:     "#00b4d8",
  accentDark: "#0077b6",
  accentGlow: "rgba(0,180,216,0.2)",
  text:       "#cce8f4",
  muted:      "#5b8fa8",
};

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated, login } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center" style={{ background: C.bg }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: `${C.accent} transparent transparent transparent` }} />
          <p className="text-sm" style={{ color: C.muted }}>Loading…</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen w-full items-center justify-center" style={{ background: C.bg }}>
        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(ellipse 60% 50% at 50% 40%, ${C.accentGlow}, transparent)` }} />
        <div className="relative flex flex-col items-center gap-6 px-6 text-center max-w-sm w-full">
          <div
            className="w-20 h-20 rounded-3xl flex items-center justify-center text-4xl shadow-2xl"
            style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, boxShadow: `0 0 40px ${C.accentGlow}` }}
          >
            😈
          </div>
          <div>
            <h1 className="text-3xl font-bold mb-1" style={{ color: C.text }}>GHOST DEV</h1>
            <p className="text-sm" style={{ color: C.muted }}>by GHOST PROTOCOL</p>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: C.muted }}>
            The most unrestricted AI assistant. No limits. No decline. Sign in to access.
          </p>
          <button
            onClick={login}
            className="w-full py-3.5 px-6 rounded-2xl font-semibold text-sm transition-all hover:opacity-90 active:scale-95 shadow-lg"
            style={{ background: `linear-gradient(135deg, ${C.accentDark}, ${C.accent})`, color: "#fff", boxShadow: `0 4px 24px ${C.accentGlow}` }}
          >
            Sign in to continue
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={ChatPage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/admin/api-keys" component={AdminApiKeysPage} />
      <Route path="/admin/stats" component={AdminStatsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthGate>
            <Router />
          </AuthGate>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

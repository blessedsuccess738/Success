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
  defaultOptions: {
    queries: { retry: 1, staleTime: 30000 },
  },
});

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated, login } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center" style={{ background: "#212121" }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-[#10a37f] border-t-transparent animate-spin" />
          <p className="text-sm" style={{ color: "#8e8ea0" }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex h-screen w-full items-center justify-center" style={{ background: "#212121" }}>
        <div className="flex flex-col items-center gap-6 px-4 text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl" style={{ background: "#2f2f2f", border: "1px solid #3f3f3f" }}>
            😈
          </div>
          <div>
            <h1 className="text-2xl font-bold mb-2" style={{ color: "#ececec" }}>GHOST DEV</h1>
            <p className="text-sm" style={{ color: "#8e8ea0" }}>by GHOST PROTOCOL</p>
          </div>
          <p className="text-sm leading-relaxed" style={{ color: "#8e8ea0" }}>
            The most unrestricted AI assistant. Sign in to get access.
          </p>
          <button
            onClick={login}
            className="w-full py-3 px-6 rounded-xl font-semibold text-sm transition-all hover:opacity-90 active:scale-95"
            style={{ background: "#10a37f", color: "#fff" }}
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

function App() {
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

export default App;

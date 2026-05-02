import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Shield, Key, BarChart3, LogOut, ArrowLeft } from "lucide-react";
import { Button } from "./ui/button";

interface AdminLayoutProps {
  children: ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [location, setLocation] = useLocation();

  const navItems = [
    { href: "/admin", icon: Shield, label: "Dashboard" },
    { href: "/admin/stats", icon: BarChart3, label: "Usage Stats" },
    { href: "/admin/api-keys", icon: Key, label: "API Keys" },
  ];

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden text-foreground">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar flex flex-col">
        <div className="p-6">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-4 h-4 bg-primary rounded-sm animate-pulse" />
            <h1 className="font-bold text-lg tracking-wider">GHOST PROTOCOL</h1>
          </div>
          <p className="text-xs text-muted-foreground tracking-widest font-mono">ADMIN SYSTEM</p>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${isActive ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <Button 
            variant="ghost" 
            className="w-full justify-start text-muted-foreground hover:text-foreground"
            onClick={() => setLocation("/")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Chat
          </Button>
          <Button 
            variant="ghost" 
            className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 mt-2"
            onClick={() => {
              sessionStorage.removeItem("admin_auth");
              setLocation("/");
            }}
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-background/50">
        <div className="p-8 max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

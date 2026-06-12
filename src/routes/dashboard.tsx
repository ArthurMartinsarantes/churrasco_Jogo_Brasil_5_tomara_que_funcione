import { createFileRoute, Outlet, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { Home, Target, Trophy, User, LogOut, Settings } from "lucide-react";
import { useSession, clearSession } from "@/hooks/use-session";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

const tabs = [
  { to: "/dashboard/inicio", label: "Início", icon: Home },
  { to: "/dashboard/palpites", label: "Palpites", icon: Target },
  { to: "/dashboard/ranking", label: "Ranking", icon: Trophy },
  { to: "/dashboard/perfil", label: "Perfil", icon: User },
] as const;

function DashboardLayout() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/", replace: true });
  }, [session, loading, navigate]);

  if (loading || !session) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-primary px-4 py-2.5 text-primary-foreground shadow-sm">
        <Link to="/dashboard/inicio" className="flex items-center gap-2">
          <img
            src="/logo.png"
            alt=""
            className="h-9 w-9 rounded-full object-cover ring-2 ring-yellow-400"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
          <span className="text-base font-extrabold tracking-tight">Rumo ao Hexa</span>
        </Link>
        <div className="flex items-center gap-2">
          {session.is_admin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 rounded-md border border-yellow-400 bg-transparent px-2 py-1 text-xs font-semibold text-yellow-300 hover:bg-yellow-400/10"
            >
              <Settings className="size-3.5" />
              Admin
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-primary-foreground hover:bg-white/15 hover:text-primary-foreground"
            onClick={() => {
              clearSession();
              navigate({ to: "/", replace: true });
            }}
            aria-label="Sair"
          >
            <LogOut className="size-5" />
          </Button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto pb-24">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-card pb-[max(env(safe-area-inset-bottom),0px)]">
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to;
            return (
              <li key={to}>
                <Link
                  to={to}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className={cn("size-5", active && "stroke-[2.5]")} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

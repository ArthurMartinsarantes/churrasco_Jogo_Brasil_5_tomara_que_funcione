import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useSession } from "@/hooks/use-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Loader2, ArrowRight, Plus, Gamepad2 } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rumo ao Hexa — Bolão da Copa" },
      { name: "description", content: "Entre no bolão da Copa com um código de sala." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  const { session, loading } = useSession();
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/dashboard/inicio", replace: true });
  }, [session, loading, navigate]);

  async function handleEnter(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c) return;
    setChecking(true);
    const { data: rooms, error } = await db
      .from("rooms")
      .select("id, status, code")
      .ilike("code", c)
      .limit(1);
    setChecking(false);
    if (error) return toast.error("Erro ao buscar sala", { description: error.message });
    const room = rooms?.[0];
    if (!room) return toast.error("Sala não encontrada ❌");
    if (room.status === "finished") return toast.error("Esse bolão já encerrou ⚽");
    navigate({ to: "/join/$code", params: { code: room.code } });
  }

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#009C3B] via-[#FFDF00] to-[#002776] px-4 py-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.35),transparent_55%),radial-gradient(circle_at_90%_90%,rgba(0,0,0,0.25),transparent_50%)]" />

      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center">
        <img
          src="/logo.png"
          alt="Rumo ao Hexa"
          className="w-24 rounded-full ring-4 ring-yellow-300 drop-shadow-2xl"
          onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")}
        />
        <h1 className="mt-4 text-center text-4xl font-black tracking-tight text-white drop-shadow-lg sm:text-5xl">
          Rumo ao Hexa ⚽
        </h1>
        <p className="mt-1 text-center text-base font-bold text-white/95 drop-shadow">
          Churrasco da Copa · Palpites ao vivo
        </p>

        <div className="mt-8 grid w-full gap-4 sm:grid-cols-2">
          {/* JOIN */}
          <Card className="group flex flex-col gap-4 p-6 shadow-2xl transition hover:-translate-y-1 hover:shadow-[0_20px_60px_-15px_rgba(0,156,59,0.5)]">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#009C3B] text-2xl text-white shadow-md">
                <Gamepad2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-black leading-tight text-[#002776]">Entrar no Bolão</h2>
                <p className="text-xs font-medium text-muted-foreground">Use o código da sala</p>
              </div>
            </div>
            <form onSubmit={handleEnter} className="space-y-3">
              <Input
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="HEXA42"
                className="h-14 text-center text-2xl font-black tracking-[0.3em] uppercase"
              />
              <Button
                type="submit"
                disabled={checking || !code.trim()}
                className="h-12 w-full bg-[#009C3B] text-base font-bold text-white hover:bg-[#008132]"
              >
                {checking ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <ArrowRight className="mr-2 h-5 w-5" />
                )}
                Entrar
              </Button>
            </form>
          </Card>

          {/* CREATE */}
          <Card className="group flex flex-col gap-4 p-6 shadow-2xl transition hover:-translate-y-1 hover:shadow-[0_20px_60px_-15px_rgba(255,223,0,0.6)]">
            <div className="flex items-center gap-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FFDF00] text-2xl text-[#002776] shadow-md">
                <Plus className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-black leading-tight text-[#002776]">Criar Sala</h2>
                <p className="text-xs font-medium text-muted-foreground">Só o admin do bolão</p>
              </div>
            </div>
            <div className="flex flex-1 flex-col justify-end gap-3">
              <p className="text-sm text-muted-foreground">
                Configure o adversário, a data e compartilhe o código com a galera 🍻
              </p>
              <Button
                asChild
                className="h-12 w-full bg-[#FFDF00] text-base font-bold text-[#002776] hover:bg-yellow-300"
              >
                <Link to="/create">
                  <Plus className="mr-2 h-5 w-5" /> Criar Sala
                </Link>
              </Button>
            </div>
          </Card>
        </div>

        <p className="mt-6 text-center text-xs font-medium text-white/80 drop-shadow">
          🇧🇷 Feito com paixão para o churrasco
        </p>
      </div>
    </div>
  );
}

import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { writeSession, useSession } from "@/hooks/use-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Loader2, ArrowLeft, Copy, Share2, PartyPopper } from "lucide-react";

export const Route = createFileRoute("/create")({
  component: CreatePage,
});

function randomToken() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function suggestedCode() {
  return "HEXA" + Math.floor(10 + Math.random() * 90);
}

function CreatePage() {
  const navigate = useNavigate();
  const { session, loading } = useSession();
  const [opponent, setOpponent] = useState("");
  const [matchDate, setMatchDate] = useState("");
  const [code, setCode] = useState(suggestedCode());
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session && !created) navigate({ to: "/dashboard/inicio", replace: true });
  }, [session, loading, created, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase().slice(0, 6);
    if (!opponent.trim() || !password.trim() || !c) return;
    setBusy(true);
    const { data: room, error } = await db
      .from("rooms")
      .insert({
        opponent: opponent.trim(),
        match_date: matchDate ? new Date(matchDate).toISOString() : null,
        code: c,
        admin_password: password.trim(),
        status: "scheduled",
      })
      .select("id, code")
      .single();
    if (error || !room) {
      setBusy(false);
      toast.error("Erro ao criar sala", {
        description: error?.code === "23505" ? "Código já existe, escolha outro." : error?.message,
      });
      return;
    }
    const token = randomToken();
    const { data: admin, error: ae } = await db
      .from("participants")
      .insert({
        room_id: room.id,
        display_name: "Admin",
        session_token: token,
        is_admin: true,
        avatar_icon: "👑",
      })
      .select("id")
      .single();
    if (ae || !admin) {
      setBusy(false);
      toast.error("Erro ao criar admin", { description: ae?.message });
      return;
    }
    writeSession({
      session_token: token,
      participant_id: admin.id,
      room_id: room.id,
      display_name: "Admin",
      is_admin: true,
      avatar_icon: "👑",
    });
    setBusy(false);
    setCreated(room.code);
  }

  async function handleShare() {
    if (!created) return;
    const text = `Bora pro bolão do Brasil! ⚽🇧🇷\nCódigo da sala: ${created}\nEntra aí: ${window.location.origin}/join/${created}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Rumo ao Hexa", text });
      } catch {
        /* user cancelled */
      }
    } else {
      navigator.clipboard?.writeText(text);
      toast.success("Convite copiado!");
    }
  }

  if (created) {
    return (
      <div className="relative min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#FFDF00] via-[#009C3B] to-[#002776] px-4 py-8">
        <div className="relative z-10 mx-auto max-w-md">
          <Card className="p-6 text-center shadow-2xl">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#FFDF00]">
              <PartyPopper className="h-8 w-8 text-[#002776]" />
            </div>
            <h1 className="mt-3 text-3xl font-black text-[#002776]">Sala criada! 🎉</h1>
            <p className="mt-1 text-sm text-muted-foreground">Manda pro grupo do zap!</p>

            <div className="mt-5 rounded-2xl border-4 border-dashed border-[#009C3B] bg-[#FFFBEA] p-5">
              <p className="text-xs font-black uppercase tracking-widest text-[#002776]">
                Código da sala
              </p>
              <p className="mt-1 text-5xl font-black tracking-widest text-[#009C3B]">{created}</p>
            </div>

            <div className="mt-5 grid gap-2.5">
              <Button
                onClick={() => {
                  navigator.clipboard?.writeText(created);
                  toast.success("Código copiado!");
                }}
                variant="outline"
                className="h-12 text-base font-bold"
              >
                <Copy className="mr-2 h-5 w-5" /> Copiar código
              </Button>
              <Button
                onClick={handleShare}
                className="h-12 bg-[#009C3B] text-base font-bold text-white hover:bg-[#008132]"
              >
                <Share2 className="mr-2 h-5 w-5" /> Compartilhar
              </Button>
              <Button
                onClick={() => navigate({ to: "/admin" })}
                variant="ghost"
                className="h-11 font-bold text-[#002776]"
              >
                Ir para o painel admin →
              </Button>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#002776] via-[#009C3B] to-[#FFDF00] px-4 py-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_10%,rgba(255,255,255,0.25),transparent_60%)]" />
      <div className="relative z-10 mx-auto max-w-md">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1 text-sm font-bold text-white/95 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>

        <Card className="p-6 shadow-2xl">
          <div className="text-center">
            <h1 className="text-3xl font-black text-[#002776]">Criar Sala 🏆</h1>
            <p className="mt-1 text-sm text-muted-foreground">Configure o bolão em 4 passos</p>
          </div>

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <Step n={1} label="Qual o adversário?">
              <Input
                required
                value={opponent}
                onChange={(e) => setOpponent(e.target.value)}
                placeholder="Ex: Argentina"
                className="h-12 text-base"
              />
            </Step>
            <Step n={2} label="Quando é o jogo?">
              <Input
                type="datetime-local"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
                className="h-12 text-base"
              />
            </Step>
            <Step n={3} label="Código da sala">
              <Input
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="h-12 text-center text-xl font-black tracking-[0.25em] uppercase"
              />
            </Step>
            <Step n={4} label="Senha do admin">
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Para entrar no painel depois"
                className="h-12 text-base"
              />
            </Step>

            <Button
              type="submit"
              disabled={busy}
              className="h-14 w-full bg-[#FFDF00] text-lg font-black text-[#002776] hover:bg-yellow-300"
            >
              {busy && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
              Criar Sala 🏆
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

function Step({ n, label, children }: { n: number; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-2 text-sm font-bold text-[#002776]">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-[#009C3B] text-xs font-black text-white">
          {n}
        </span>
        {label}
      </Label>
      {children}
    </div>
  );
}

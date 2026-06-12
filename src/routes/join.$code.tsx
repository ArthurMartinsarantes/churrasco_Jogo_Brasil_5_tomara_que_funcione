import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { writeSession, useSession } from "@/hooks/use-session";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Loader2, ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/join/$code")({
  component: JoinPage,
});

const AVATARS = ["⚽", "🇧🇷", "🦁", "🔥", "⭐", "🏆", "🐆", "💛", "🥩", "🍺", "🎯", "👑"];

function randomToken() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function JoinPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const { session, loading } = useSession();
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<string>("");

  useEffect(() => {
    if (!loading && session) navigate({ to: "/dashboard/inicio", replace: true });
  }, [session, loading, navigate]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await db
        .from("rooms")
        .select("id, opponent, status, code")
        .ilike("code", code)
        .maybeSingle();
      if (cancelled) return;
      if (!data) {
        toast.error("Sala não encontrada");
        navigate({ to: "/", replace: true });
        return;
      }
      if (data.status === "finished") {
        toast.error("Esse bolão já encerrou ⚽");
        navigate({ to: "/", replace: true });
        return;
      }
      setRoomId(data.id);
      setOpponent(data.opponent);
    })();
    return () => {
      cancelled = true;
    };
  }, [code, navigate]);

  async function handleJoin() {
    if (!roomId || !name.trim() || !avatar) return;
    setBusy(true);
    const token = randomToken();
    const { data: p, error } = await db
      .from("participants")
      .insert({
        room_id: roomId,
        display_name: name.trim().slice(0, 15),
        session_token: token,
        is_admin: false,
        avatar_icon: avatar,
      })
      .select("id, display_name, avatar_icon")
      .single();
    setBusy(false);
    if (error || !p) return toast.error("Erro ao entrar", { description: error?.message });
    writeSession({
      session_token: token,
      participant_id: p.id,
      room_id: roomId,
      display_name: p.display_name,
      is_admin: false,
      avatar_icon: p.avatar_icon ?? avatar,
    });
    toast.success(`Bora, ${p.display_name}! ${avatar}`);
    navigate({ to: "/dashboard/inicio", replace: true });
  }

  const ready = name.trim().length > 0 && !!avatar && !!roomId;

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#002776] via-[#003a99] to-[#009C3B] px-4 py-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_10%,rgba(255,223,0,0.25),transparent_60%)]" />
      <div className="relative z-10 mx-auto max-w-md">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1 text-sm font-bold text-white/90 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>

        <Card className="p-6 shadow-2xl">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
              Sala {code} {opponent && `· vs ${opponent}`}
            </p>
            <h1 className="mt-1 text-3xl font-black text-[#002776]">
              Escolha seu jogador! ⚽
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Bora pro bolão — escolhe um apelido e um avatar 🎯
            </p>
          </div>

          <div className="mt-5 space-y-1.5">
            <Label htmlFor="name" className="text-sm font-bold">
              Seu apelido
            </Label>
            <Input
              id="name"
              maxLength={15}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Como te chamam?"
              className="h-12 text-base"
            />
          </div>

          <div className="mt-5">
            <Label className="text-sm font-bold">Escolha um avatar</Label>
            <div className="mt-2 grid grid-cols-4 gap-2.5">
              {AVATARS.map((emoji) => {
                const selected = avatar === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatar(emoji)}
                    className={cn(
                      "grid h-16 place-items-center rounded-xl border-2 bg-gradient-to-br from-yellow-50 to-yellow-100 text-3xl transition-all active:scale-95",
                      selected
                        ? "scale-110 border-[#009C3B] shadow-lg ring-4 ring-yellow-400"
                        : "border-transparent hover:border-yellow-300",
                    )}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            onClick={handleJoin}
            disabled={!ready || busy}
            className="mt-6 h-14 w-full bg-[#009C3B] text-lg font-black text-white hover:bg-[#008132]"
          >
            {busy ? (
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            ) : (
              <ArrowRight className="mr-2 h-5 w-5" />
            )}
            Entrar no Jogo
          </Button>
        </Card>
      </div>
    </div>
  );
}

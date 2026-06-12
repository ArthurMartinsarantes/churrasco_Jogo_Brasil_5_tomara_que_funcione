import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { db } from "@/lib/db";
import { useSession, patchSession } from "@/hooks/use-session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Loader2,
  Trash2,
  ArrowLeft,
  Calculator,
  Minus,
  Plus,
  Pencil,
} from "lucide-react";
import { BRAZIL_SQUAD, initials } from "@/data/brazil-squad";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
});

type RoomStatus = "scheduled" | "live" | "finished";
type Room = {
  id: string;
  opponent: string;
  match_date: string | null;
  status: RoomStatus;
  score_brazil: number;
  score_opponent: number;
  code: string;
};
type GameEvent = {
  id: string;
  room_id: string;
  event_type: string;
  player_name: string | null;
  minute: number | null;
  created_at: string;
};
type EventType =
  | "goal_brazil"
  | "goal_opponent"
  | "yellow_card"
  | "red_card"
  | "half_time"
  | "extra_time"
  | "full_time";

const STATUS_BAR: Record<
  RoomStatus,
  { label: string; emoji: string; bar: string; activeBtn: string }
> = {
  scheduled: {
    label: "Agendado",
    emoji: "🟡",
    bar: "bg-yellow-400 text-yellow-950",
    activeBtn: "bg-yellow-500 text-yellow-950 shadow-md ring-2 ring-yellow-700/40",
  },
  live: {
    label: "Ao Vivo",
    emoji: "🟢",
    bar: "bg-green-600 text-white",
    activeBtn: "bg-green-700 text-white shadow-md ring-2 ring-green-300/60",
  },
  finished: {
    label: "Encerrado",
    emoji: "⚫",
    bar: "bg-neutral-800 text-white",
    activeBtn: "bg-neutral-900 text-white shadow-md ring-2 ring-white/30",
  },
};

function AdminPage() {
  const { session, loading: sessionLoading } = useSession();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [pwInput, setPwInput] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  const [room, setRoom] = useState<Room | null>(null);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Sheets / dialogs
  const [scorerOpen, setScorerOpen] = useState(false);
  const [scorer, setScorer] = useState<string | null>(null);
  const [cardSheet, setCardSheet] = useState<null | "yellow_card" | "red_card">(null);
  const [cardPlayer, setCardPlayer] = useState("");
  const [cardTeam, setCardTeam] = useState<"Brasil" | "Adversário">("Brasil");
  const [endOpen, setEndOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);

  useEffect(() => {
    if (sessionLoading) return;
    if (!session) {
      navigate({ to: "/", replace: true });
      return;
    }
    if (session.is_admin) {
      setNeedsPassword(false);
      setChecking(false);
    } else {
      setNeedsPassword(true);
      setChecking(false);
    }
  }, [session, sessionLoading, navigate]);

  async function loadAll() {
    if (!session) return;
    setLoadingData(true);
    const { data: r } = await db
      .from("rooms")
      .select("*")
      .eq("id", session.room_id)
      .maybeSingle();
    const current = (r as Room | null) ?? null;
    setRoom(current);
    if (current) {
      const { data: ev } = await db
        .from("game_events")
        .select("*")
        .eq("room_id", current.id)
        .order("created_at", { ascending: false });
      setEvents((ev as GameEvent[]) ?? []);
    } else {
      setEvents([]);
    }
    setLoadingData(false);
  }

  useEffect(() => {
    if (session?.is_admin) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.is_admin, session?.room_id]);

  async function verifyPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setPwBusy(true);
    const { data, error } = await db.rpc("verify_room_admin", {
      _room_id: session.room_id,
      _password: pwInput.trim(),
      _participant_id: session.participant_id,
    });
    setPwBusy(false);
    if (error) {
      toast.error("Erro ao verificar senha", { description: error.message });
      return;
    }
    if (data === true) {
      patchSession({ is_admin: true });
      toast.success("Acesso liberado 🛡");
      setNeedsPassword(false);
    } else {
      toast.error("Senha incorreta ❌");
    }
  }

  async function updateStatus(next: RoomStatus) {
    if (!room || room.status === next) return;
    const prev = room.status;
    setRoom({ ...room, status: next });
    const { error } = await db.from("rooms").update({ status: next }).eq("id", room.id);
    if (error) {
      setRoom({ ...room, status: prev });
      toast.error("Erro ao atualizar status", { description: error.message });
      return;
    }
    toast.success(`Status: ${STATUS_BAR[next].label}`);
  }

  async function adjustScore(side: "brazil" | "opponent", delta: number) {
    if (!room) return;
    const field = side === "brazil" ? "score_brazil" : "score_opponent";
    const next = Math.max(0, room[field] + delta);
    if (next === room[field]) return;
    const optimistic = { ...room, [field]: next };
    setRoom(optimistic);
    const { error } = await db.from("rooms").update({ [field]: next }).eq("id", room.id);
    if (error) {
      setRoom(room);
      toast.error("Erro ao atualizar placar", { description: error.message });
    }
  }

  async function insertEvent(
    event_type: EventType,
    player_name: string | null = null,
    opts: { incBrazil?: boolean; incOpponent?: boolean } = {},
  ) {
    if (!room) return;
    const { error } = await db.from("game_events").insert({
      room_id: room.id,
      event_type,
      player_name,
      minute: null,
    });
    if (error) {
      toast.error("Erro ao registrar", { description: error.message });
      return;
    }
    if (opts.incBrazil) {
      await db
        .from("rooms")
        .update({ score_brazil: room.score_brazil + 1 })
        .eq("id", room.id);
    }
    if (opts.incOpponent) {
      await db
        .from("rooms")
        .update({ score_opponent: room.score_opponent + 1 })
        .eq("id", room.id);
    }
    toast.success("Evento registrado!");
    await loadAll();
  }

  async function handleFullTime() {
    if (!room) return;
    await insertEvent("full_time");
    const { error } = await db
      .from("rooms")
      .update({ status: "finished" })
      .eq("id", room.id);
    if (!error) {
      await recalcPoints(room.id);
      await loadAll();
    }
    setEndOpen(false);
  }

  async function handleDeleteEvent(id: string) {
    const { error } = await db.from("game_events").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir", { description: error.message });
      return;
    }
    toast.success("Evento removido");
    await loadAll();
  }

  if (sessionLoading || checking) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (needsPassword) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-base">🛡 Acesso de administrador</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={verifyPassword} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="adminpw">Digite a senha de admin da sala:</Label>
                <Input
                  id="adminpw"
                  type="password"
                  required
                  value={pwInput}
                  onChange={(e) => setPwInput(e.target.value)}
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                disabled={pwBusy}
                className="w-full bg-[#002776] font-semibold text-white hover:bg-[#001a55]"
              >
                {pwBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Entrar
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => navigate({ to: "/dashboard/inicio" })}
              >
                Voltar
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        {loadingData ? (
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        ) : (
          <p className="text-sm text-muted-foreground">Sala não encontrada.</p>
        )}
      </div>
    );
  }

  const statusMeta = STATUS_BAR[room.status];
  const visibleEvents = showAllEvents ? events : events.slice(0, 5);

  return (
    <div className="min-h-[100dvh] bg-background pb-8">
      {/* Header */}
      <header className="flex items-center justify-between bg-[#002776] px-4 py-3 text-white shadow-sm">
        <Link
          to="/dashboard/inicio"
          className="flex items-center gap-2 text-sm font-medium hover:opacity-80"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>
        <span className="text-sm font-semibold">⚙️ Admin</span>
        <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-xs tracking-widest">
          {room.code}
        </span>
      </header>

      {/* Sticky status bar */}
      <div
        className={cn(
          "sticky top-0 z-20 grid grid-cols-3 gap-1.5 px-3 py-2 shadow-md transition-colors",
          statusMeta.bar,
        )}
      >
        {(Object.keys(STATUS_BAR) as RoomStatus[]).map((s) => {
          const meta = STATUS_BAR[s];
          const active = room.status === s;
          return (
            <button
              key={s}
              onClick={() => updateStatus(s)}
              className={cn(
                "min-h-[44px] rounded-xl px-2 py-1.5 text-xs font-bold transition sm:text-sm",
                active
                  ? meta.activeBtn
                  : "bg-black/15 text-current hover:bg-black/25",
              )}
            >
              {meta.emoji} {meta.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 p-3 sm:p-4">
        {/* Scoreboard */}
        <Card className="overflow-hidden">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <span>🇧🇷 BRASIL vs {room.opponent || "ADVERSÁRIO"} 🆚</span>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="rounded p-1 text-muted-foreground hover:bg-muted"
                aria-label="Editar adversário"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <ScoreColumn
                label="🇧🇷 Brasil"
                value={room.score_brazil}
                accent="bg-[#009C3B]"
                onMinus={() => adjustScore("brazil", -1)}
                onPlus={() => adjustScore("brazil", 1)}
              />
              <ScoreColumn
                label={room.opponent || "Adversário"}
                value={room.score_opponent}
                accent="bg-neutral-700"
                onMinus={() => adjustScore("opponent", -1)}
                onPlus={() => adjustScore("opponent", 1)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Quick event buttons */}
        <Card>
          <CardContent className="space-y-2 p-3">
            <div className="grid grid-cols-2 gap-2">
              <QuickBtn
                className="bg-[#009C3B] text-white hover:bg-[#008132]"
                onClick={() => {
                  setScorer(null);
                  setScorerOpen(true);
                }}
              >
                ⚽ Gol Brasil
              </QuickBtn>
              <QuickBtn
                className="bg-neutral-700 text-white hover:bg-neutral-800"
                onClick={() =>
                  insertEvent("goal_opponent", null, { incOpponent: true })
                }
              >
                ⚽ Gol Adversário
              </QuickBtn>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <QuickBtn
                className="bg-yellow-400 text-yellow-950 hover:bg-yellow-500"
                onClick={() => {
                  setCardPlayer("");
                  setCardTeam("Brasil");
                  setCardSheet("yellow_card");
                }}
              >
                🟨 Cartão Amarelo
              </QuickBtn>
              <QuickBtn
                className="bg-red-600 text-white hover:bg-red-700"
                onClick={() => {
                  setCardPlayer("");
                  setCardTeam("Brasil");
                  setCardSheet("red_card");
                }}
              >
                🟥 Cartão Vermelho
              </QuickBtn>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <QuickBtn
                className="bg-blue-600 text-white hover:bg-blue-700"
                onClick={() => insertEvent("half_time")}
              >
                ⏸ Intervalo
              </QuickBtn>
              <QuickBtn
                className="bg-purple-600 text-white hover:bg-purple-700"
                onClick={() => insertEvent("extra_time")}
              >
                ⏱ Prorrogação
              </QuickBtn>
              <QuickBtn
                className="bg-[#002776] text-white hover:bg-[#001a55]"
                onClick={() => setEndOpen(true)}
              >
                🏁 Fim de Jogo
              </QuickBtn>
            </div>
          </CardContent>
        </Card>

        {/* Events feed */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-sm">
              <span>📰 Últimos eventos</span>
              {events.length > 5 && (
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => setShowAllEvents((v) => !v)}
                >
                  {showAllEvents ? "Recolher" : "Ver todos →"}
                </button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {loadingData ? (
              <div className="flex justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : visibleEvents.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Nenhum evento ainda.
              </p>
            ) : (
              <ul
                className={cn(
                  "divide-y",
                  showAllEvents && "max-h-72 overflow-y-auto",
                )}
              >
                {visibleEvents.map((e) => (
                  <li key={e.id} className="flex items-center gap-2 py-1.5">
                    <span className="w-8 text-center text-xs font-bold tabular-nums text-muted-foreground">
                      {e.minute != null ? `${e.minute}'` : "—"}
                    </span>
                    <span className="text-lg leading-none">
                      {EVENT_ICON[e.event_type] ?? "•"}
                    </span>
                    <span className="flex-1 truncate text-sm">
                      {labelFor(e.event_type)}
                      {e.player_name ? ` — ${e.player_name}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(e.id)}
                      className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label="Excluir evento"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Scorer sheet */}
      <Sheet open={scorerOpen} onOpenChange={setScorerOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>⚽ Quem marcou pelo Brasil?</SheetTitle>
          </SheetHeader>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {BRAZIL_SQUAD.map((p) => (
              <button
                type="button"
                key={p.name}
                onClick={() => setScorer(p.name)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-lg p-1.5 transition",
                  scorer === p.name && "scale-105 bg-yellow-100 ring-2 ring-yellow-400",
                )}
              >
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#009C3B] to-[#002776] text-xs font-bold text-white">
                  {initials(p.name)}
                </div>
                <span className="w-full truncate text-center text-[10px]">{p.name}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setScorerOpen(false)}>
              Cancelar
            </Button>
            <Button
              className="flex-1 bg-[#009C3B] text-white hover:bg-[#008132]"
              disabled={!scorer}
              onClick={async () => {
                if (!scorer) return;
                setScorerOpen(false);
                await insertEvent("goal_brazil", scorer, { incBrazil: true });
              }}
            >
              Confirmar gol
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Card sheet */}
      <Sheet open={cardSheet !== null} onOpenChange={(o) => !o && setCardSheet(null)}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>
              {cardSheet === "red_card" ? "🟥 Cartão vermelho" : "🟨 Cartão amarelo"}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cp">Jogador</Label>
              <Input
                id="cp"
                value={cardPlayer}
                onChange={(e) => setCardPlayer(e.target.value)}
                placeholder="Nome do jogador"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label>Time</Label>
              <Select value={cardTeam} onValueChange={(v) => setCardTeam(v as "Brasil" | "Adversário")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Brasil">Brasil</SelectItem>
                  <SelectItem value="Adversário">Adversário</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={() => setCardSheet(null)}>
                Cancelar
              </Button>
              <Button
                className="flex-1"
                onClick={async () => {
                  if (!cardSheet) return;
                  const t = cardSheet;
                  setCardSheet(null);
                  await insertEvent(t, `${cardPlayer.trim() || "?"} (${cardTeam})`);
                }}
              >
                Confirmar
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Edit opponent dialog */}
      <EditOpponentDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        room={room}
        onSaved={loadAll}
      />

      {/* End of match confirm */}
      <AlertDialog open={endOpen} onOpenChange={setEndOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Encerrar o jogo?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso encerra a partida e calcula a pontuação de todos os palpites.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[#002776] text-white hover:bg-[#001a55]"
              onClick={handleFullTime}
            >
              Encerrar e calcular
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ScoreColumn({
  label,
  value,
  accent,
  onMinus,
  onPlus,
}: {
  label: string;
  value: number;
  accent: string;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl bg-muted/40 p-2">
      <span className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMinus}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-foreground hover:bg-muted-foreground/20"
          aria-label="Diminuir"
        >
          <Minus className="h-4 w-4" />
        </button>
        <div
          className={cn(
            "flex h-14 w-14 items-center justify-center rounded-xl text-4xl font-extrabold tabular-nums text-white shadow-inner",
            accent,
          )}
        >
          {value}
        </div>
        <button
          type="button"
          onClick={onPlus}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-foreground hover:bg-muted-foreground/20"
          aria-label="Aumentar"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function QuickBtn({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      className={cn(
        "h-16 whitespace-normal rounded-2xl text-base font-semibold shadow-sm",
        className,
      )}
    >
      {children}
    </Button>
  );
}

function EditOpponentDialog({
  open,
  onOpenChange,
  room,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  room: Room;
  onSaved: () => void;
}) {
  const [opponent, setOpponent] = useState(room.opponent ?? "");
  const [matchDate, setMatchDate] = useState(toLocalInput(room.match_date));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setOpponent(room.opponent ?? "");
      setMatchDate(toLocalInput(room.match_date));
    }
  }, [open, room.id, room.opponent, room.match_date]);

  async function save() {
    setSaving(true);
    const { error } = await db
      .from("rooms")
      .update({
        opponent: opponent.trim(),
        match_date: matchDate ? new Date(matchDate).toISOString() : null,
      })
      .eq("id", room.id);
    setSaving(false);
    if (error) {
      toast.error("Erro ao salvar", { description: error.message });
      return;
    }
    toast.success("Atualizado!");
    onOpenChange(false);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar adversário</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="opp">Adversário</Label>
            <Input
              id="opp"
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
              placeholder="Ex: Argentina"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dt">Data e hora</Label>
            <Input
              id="dt"
              type="datetime-local"
              value={matchDate}
              onChange={(e) => setMatchDate(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={save}
            disabled={saving}
            className="bg-[#009C3B] text-white hover:bg-[#008132]"
          >
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

const EVENT_ICON: Record<string, string> = {
  goal_brazil: "⚽🇧🇷",
  goal_opponent: "⚽",
  yellow_card: "🟨",
  red_card: "🟥",
  half_time: "⏸",
  extra_time: "⏱",
  full_time: "🏁",
};

function labelFor(type: string) {
  switch (type) {
    case "goal_brazil":
      return "Gol Brasil";
    case "goal_opponent":
      return "Gol Adversário";
    case "yellow_card":
      return "Cartão Amarelo";
    case "red_card":
      return "Cartão Vermelho";
    case "half_time":
      return "Intervalo";
    case "extra_time":
      return "Prorrogação";
    case "full_time":
      return "Fim de Jogo";
    default:
      return type;
  }
}

async function recalcPoints(roomId: string): Promise<void> {
  const toastId = toast.loading("Calculando pontuações...", {
    icon: <Calculator className="h-4 w-4" />,
  });
  try {
    const [{ data: r }, { data: preds }, { data: evs }] = await Promise.all([
      db.from("rooms").select("score_brazil, score_opponent").eq("id", roomId).maybeSingle(),
      db
        .from("predictions")
        .select("id, score_brazil, score_opponent, first_scorer, total_cards, extra_time")
        .eq("room_id", roomId),
      db.from("game_events").select("event_type, player_name").eq("room_id", roomId),
    ]);

    if (!r || !preds) {
      toast.error("Sem dados para calcular", { id: toastId });
      return;
    }

    const events = (evs as { event_type: string; player_name: string | null }[]) ?? [];
    const totalCards = events.filter(
      (e) => e.event_type === "yellow_card" || e.event_type === "red_card",
    ).length;
    const hadExtraTime = events.some((e) => e.event_type === "extra_time");
    const brazilScorers = new Set(
      events
        .filter((e) => e.event_type === "goal_brazil" && e.player_name)
        .map((e) => (e.player_name as string).toLowerCase().trim()),
    );

    const finalBrazil = r.score_brazil;
    const finalOpp = r.score_opponent;
    const finalResult = Math.sign(finalBrazil - finalOpp);

    let success = 0;
    let failed = 0;
    for (const p of preds as Array<{
      id: string;
      score_brazil: number;
      score_opponent: number;
      first_scorer: string | null;
      total_cards: number | null;
      extra_time: boolean;
    }>) {
      let pts = 0;
      const exact = p.score_brazil === finalBrazil && p.score_opponent === finalOpp;
      if (exact) {
        pts += 15;
      } else if (Math.sign(p.score_brazil - p.score_opponent) === finalResult) {
        pts += 6;
      }
      if (p.first_scorer && brazilScorers.has(p.first_scorer.toLowerCase().trim())) {
        pts += 8;
      }
      if (p.total_cards != null) {
        const diff = Math.abs(p.total_cards - totalCards);
        if (diff === 0) pts += 5;
        else if (diff === 1) pts += 2;
      }
      if (p.extra_time === hadExtraTime) {
        pts += 3;
      }

      const { error } = await db.from("predictions").update({ points: pts }).eq("id", p.id);
      if (error) failed++;
      else success++;
    }
    toast.success(`Pontuações atualizadas (${success}/${success + failed})`, { id: toastId });
  } catch (err) {
    toast.error("Falha ao recalcular", {
      id: toastId,
      description: err instanceof Error ? err.message : String(err),
    });
  }
}

export type _AdminTypes = ReactNode;

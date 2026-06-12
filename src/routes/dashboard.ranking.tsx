import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Trophy, Radio } from "lucide-react";
import confetti from "canvas-confetti";
import { db } from "@/lib/db";
import { useSession } from "@/hooks/use-session";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dashboard/ranking")({
  component: RankingPage,
});

type Room = {
  id: string;
  opponent: string;
  status: string;
  score_brazil: number;
  score_opponent: number;
  match_date: string | null;
};

type Prediction = {
  id: string;
  participant_id: string;
  score_brazil: number;
  score_opponent: number;
  first_scorer: string | null;
  total_cards: number | null;
  points: number;
  display_name?: string;
  avatar_icon?: string;
};

function statusBadge(status: string) {
  if (status === "live")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-600 px-2.5 py-1 text-xs font-bold text-white">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        AO VIVO
      </span>
    );
  if (status === "finished")
    return <Badge variant="secondary" className="bg-gray-700 text-white">⚫ Encerrado</Badge>;
  return <Badge className="bg-yellow-400 text-yellow-950 hover:bg-yellow-400">🟡 Agendado</Badge>;
}

function useLiveClock(room: Room | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (room?.status !== "live") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [room?.status]);
  if (!room || room.status !== "live" || !room.match_date) return null;
  const start = new Date(room.match_date).getTime();
  const diff = Math.max(0, Math.floor((now - start) / 1000));
  const m = String(Math.floor(diff / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function tierStyles(rank: number) {
  if (rank === 0)
    return "bg-gradient-to-r from-yellow-300 via-yellow-400 to-amber-500 text-yellow-950 border-yellow-500 shadow-lg";
  if (rank === 1)
    return "bg-gradient-to-r from-slate-200 via-slate-300 to-slate-400 text-slate-900 border-slate-400 shadow-md";
  if (rank === 2)
    return "bg-gradient-to-r from-orange-300 via-amber-500 to-orange-600 text-orange-950 border-orange-600 shadow-md";
  return "bg-card text-card-foreground border-border opacity-95";
}

const MEDALS = ["🥇", "🥈", "🥉"];

function shortName(p: Prediction, currentId?: string | null) {
  if (currentId && p.participant_id === currentId) return "Você";
  return p.display_name || "Palpiteiro";
}

function RankingPage() {
  const { session } = useSession();
  const [room, setRoom] = useState<Room | null>(null);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [participantInfo, setParticipantInfo] = useState<
    Record<string, { display_name: string; avatar_icon: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [firedConfetti, setFiredConfetti] = useState(false);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      const { data } = await db
        .from("rooms")
        .select("*")
        .eq("id", session.room_id)
        .maybeSingle();
      if (!cancelled) {
        setRoom((data as Room) ?? null);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.room_id]);

  useEffect(() => {
    if (!room) return;
    let cancelled = false;

    const load = async () => {
      const [{ data: preds }, { data: parts }] = await Promise.all([
        db
          .from("predictions")
          .select("id,participant_id,score_brazil,score_opponent,first_scorer,total_cards,points")
          .eq("room_id", room.id)
          .order("points", { ascending: false }),
        db.from("participants").select("id, display_name, avatar_icon").eq("room_id", room.id),
      ]);
      if (cancelled) return;
      const info: Record<string, { display_name: string; avatar_icon: string }> = {};
      for (const p of (parts as { id: string; display_name: string; avatar_icon: string | null }[]) ?? []) {
        info[p.id] = { display_name: p.display_name, avatar_icon: p.avatar_icon ?? "⚽" };
      }
      setParticipantInfo(info);
      const list = ((preds as Prediction[]) ?? []).map((p) => ({
        ...p,
        display_name: info[p.participant_id]?.display_name,
        avatar_icon: info[p.participant_id]?.avatar_icon,
      }));
      setPredictions(list);
    };
    load();

    const channel = db
      .channel(`predictions-${room.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "predictions", filter: `room_id=eq.${room.id}` },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants", filter: `room_id=eq.${room.id}` },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` },
        (payload: any) => {
          setRoom((m) => (m ? { ...m, ...(payload.new as Room) } : m));
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      db.removeChannel(channel);
    };
  }, [room?.id]);

  const sorted = useMemo(
    () => [...predictions].sort((a, b) => b.points - a.points),
    [predictions],
  );

  const winner = sorted[0];
  const myPrediction = useMemo(
    () => predictions.find((p) => p.participant_id === session?.participant_id) ?? null,
    [predictions, session?.participant_id],
  );

  const clock = useLiveClock(room);

  useEffect(() => {
    if (room?.status === "finished" && !firedConfetti && winner) {
      setFiredConfetti(true);
      const end = Date.now() + 1500;
      const tick = () => {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
        if (Date.now() < end) requestAnimationFrame(tick);
      };
      tick();
    }
  }, [room?.status, firedConfetti, winner]);

  if (loading) {
    return (
      <div className="space-y-3 p-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="p-4">
        <Card className="p-6 text-center">
          <p className="text-sm text-muted-foreground">Nenhum jogo configurado ainda 🏆</p>
        </Card>
      </div>
    );
  }

  void participantInfo;

  return (
    <div className="space-y-4 p-4 pb-32">
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-[#009C3B] via-[#007a2e] to-[#002776] p-5 text-white shadow-xl">
        <div className="flex items-center justify-between">
          {statusBadge(room.status)}
          {clock && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 font-mono text-xs font-bold">
              <Radio className="size-3" /> {clock}
            </span>
          )}
        </div>
        <div className="mt-4 flex items-center justify-center gap-4 text-center">
          <div className="flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-90">Brasil 🇧🇷</p>
            <p className="text-5xl font-black tabular-nums">{room.score_brazil}</p>
          </div>
          <div className="text-2xl font-bold opacity-70">×</div>
          <div className="flex-1">
            <p className="truncate text-xs font-semibold uppercase tracking-wide opacity-90">
              {room.opponent}
            </p>
            <p className="text-5xl font-black tabular-nums">{room.score_opponent}</p>
          </div>
        </div>
      </Card>

      {room.status === "finished" && winner && (
        <Card className="border-yellow-400 bg-gradient-to-br from-yellow-300 to-amber-500 p-6 text-center text-yellow-950 shadow-xl">
          <Trophy className="mx-auto size-10" />
          <h2 className="mt-2 text-xl font-black">
            🎉 Parabéns {shortName(winner, session?.participant_id)}! 🎉
          </h2>
          <p className="mt-1 text-sm font-semibold">Vai buscar seu brinde! 🏆</p>
        </Card>
      )}

      <div>
        <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          🏆 Classificação
        </h2>
        {sorted.length === 0 ? (
          <Card className="p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Nenhum palpite registrado ainda — seja o primeiro! ⚽
            </p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {sorted.map((p, idx) => {
              const isMe = p.participant_id === session?.participant_id;
              return (
                <li
                  key={p.id}
                  className={cn(
                    "rounded-xl border p-3 transition-all duration-500",
                    tierStyles(idx),
                    isMe && "ring-2 ring-offset-2 ring-blue-500 ring-offset-background",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex w-10 shrink-0 flex-col items-center">
                      <span className="text-lg leading-none">{MEDALS[idx] ?? ""}</span>
                      <span className="text-xs font-bold opacity-80">#{idx + 1}</span>
                    </div>
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70 text-2xl shadow-inner ring-1 ring-black/5">
                      {p.avatar_icon ?? "⚽"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        {shortName(p, session?.participant_id)}
                      </p>
                      <p className="truncate text-[11px] font-medium opacity-80">
                        Brasil {p.score_brazil} x {p.score_opponent}{" "}
                        {room.opponent.split(" ")[0]}
                        {" • "}⚽ {p.first_scorer ?? "—"}
                        {" • "}🟨 {p.total_cards ?? "—"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black leading-none tabular-nums">{p.points}</p>
                      <p className="text-[10px] font-bold uppercase opacity-70">pts</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {myPrediction && (
        <div className="fixed inset-x-0 bottom-16 z-10 px-4 pb-2">
          <Card className="mx-auto max-w-md border-blue-500/40 bg-[#002776] p-3 text-white shadow-2xl ring-1 ring-blue-400/40">
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold uppercase opacity-80">Meus</span>
                <span className="text-2xl font-black tabular-nums">{myPrediction.points}</span>
                <span className="text-[10px] font-bold uppercase opacity-80">pontos</span>
              </div>
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/15 text-2xl ring-2 ring-yellow-300/60">
                {session?.avatar_icon ?? "⚽"}
              </div>
              <div className="min-w-0 flex-1 border-l border-white/20 pl-3">
                <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                  Meu palpite
                </p>
                <p className="truncate text-sm font-semibold">
                  Brasil {myPrediction.score_brazil} x {myPrediction.score_opponent}
                </p>
                <p className="truncate text-[11px] opacity-90">
                  ⚽ {myPrediction.first_scorer ?? "—"} • 🟨 {myPrediction.total_cards ?? "—"}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

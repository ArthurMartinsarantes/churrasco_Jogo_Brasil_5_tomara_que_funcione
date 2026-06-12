import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/db";
import { useSession } from "@/hooks/use-session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  Trophy,
  Target,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Copy,
} from "lucide-react";

type Participant = { id: string; display_name: string; avatar_icon: string | null };

export const Route = createFileRoute("/dashboard/inicio")({
  component: Inicio,
});

type Room = {
  id: string;
  opponent: string;
  match_date: string | null;
  status: "scheduled" | "live" | "finished";
  score_brazil: number;
  score_opponent: number;
  code: string;
};

type Prediction = {
  id: string;
  participant_id: string;
  score_brazil: number;
  score_opponent: number;
  first_scorer: string | null;
  points: number;
};

function statusBadge(status: string) {
  if (status === "live")
    return (
      <Badge className="bg-green-600 text-white hover:bg-green-600">
        <span className="relative mr-1.5 flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
        </span>
        Ao Vivo
      </Badge>
    );
  if (status === "finished")
    return (
      <Badge variant="secondary" className="bg-gray-700 text-white hover:bg-gray-700">
        Encerrado
      </Badge>
    );
  return (
    <Badge className="bg-yellow-400 text-yellow-950 hover:bg-yellow-400">Agendado</Badge>
  );
}

function Inicio() {
  const { session } = useSession();
  const [loading, setLoading] = useState(true);
  const [room, setRoom] = useState<Room | null>(null);
  const [myPrediction, setMyPrediction] = useState<Prediction | null>(null);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    async function load() {
      const { data: r } = await db
        .from("rooms")
        .select("id, opponent, match_date, status, score_brazil, score_opponent, code")
        .eq("id", session!.room_id)
        .maybeSingle();
      if (cancelled) return;
      setRoom((r as Room) ?? null);

      if (r) {
        const { data: preds } = await db
          .from("predictions")
          .select("id, participant_id, score_brazil, score_opponent, first_scorer, points")
          .eq("room_id", r.id)
          .order("points", { ascending: false });
        if (!cancelled) {
          setPredictions((preds as Prediction[]) ?? []);
          const mine = (preds as Prediction[] | null)?.find(
            (p) => p.participant_id === session!.participant_id,
          );
          setMyPrediction(mine ?? null);
        }
      }
      if (!cancelled) setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [session?.room_id, session?.participant_id]);

  useEffect(() => {
    if (!room || !session) return;
    let cancelled = false;

    async function loadParticipants() {
      const { data } = await db
        .from("participants")
        .select("id, display_name, avatar_icon")
        .eq("room_id", room!.id)
        .order("created_at", { ascending: true });
      if (!cancelled) setParticipants((data as Participant[]) ?? []);
    }
    loadParticipants();

    const channel = db
      .channel(`inicio-${room.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "predictions", filter: `room_id=eq.${room.id}` },
        async () => {
          const { data } = await db
            .from("predictions")
            .select("id, participant_id, score_brazil, score_opponent, first_scorer, points")
            .eq("room_id", room.id)
            .order("points", { ascending: false });
          setPredictions((data as Prediction[]) ?? []);
          const mine = (data as Prediction[] | null)?.find(
            (p) => p.participant_id === session.participant_id,
          );
          setMyPrediction(mine ?? null);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants", filter: `room_id=eq.${room.id}` },
        () => loadParticipants(),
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
  }, [room?.id, session?.participant_id]);

  const formattedDate = useMemo(() => {
    if (!room?.match_date) return "Data a definir";
    try {
      return new Date(room.match_date).toLocaleString("pt-BR", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return room.match_date;
    }
  }, [room]);

  const myRank = useMemo(() => {
    if (!myPrediction || !predictions.length) return null;
    const idx = predictions.findIndex((p) => p.participant_id === session?.participant_id);
    return idx >= 0 ? idx + 1 : null;
  }, [predictions, myPrediction, session?.participant_id]);

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <Card
        className={
          room
            ? "overflow-hidden border-0 bg-gradient-to-br from-[#009C3B] via-[#007a2e] to-[#002776] p-5 text-white shadow-xl"
            : "overflow-hidden border-0 bg-gradient-to-br from-[#009C3B] via-primary to-accent p-5 text-primary-foreground shadow-lg"
        }
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
            {room ? `Sala ${room.code}` : "Rumo ao Hexa"}
          </span>
          {room && statusBadge(room.status)}
        </div>

        {room ? (
          <>
            <div className="mt-3 flex items-center gap-2 text-2xl font-extrabold">
              <span>🇧🇷 Brasil</span>
              <span className="text-white/60 text-lg">vs</span>
              <span className="truncate">{room.opponent}</span>
            </div>
            <p className="mt-2 text-sm opacity-90 capitalize">{formattedDate}</p>
            {(room.status === "live" || room.status === "finished") && (
              <div className="mt-3 flex items-center gap-4">
                <div className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                  <span className="text-xs font-bold uppercase opacity-80">Brasil</span>
                  <span className="text-xl font-black tabular-nums">{room.score_brazil}</span>
                </div>
                <span className="text-sm font-bold opacity-60">×</span>
                <div className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-1.5 backdrop-blur-sm">
                  <span className="text-xs font-bold uppercase opacity-80">
                    {room.opponent.split(" ")[0]}
                  </span>
                  <span className="text-xl font-black tabular-nums">{room.score_opponent}</span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="mt-3">
            <h2 className="text-2xl font-extrabold">Nenhum jogo configurado ainda 🏆</h2>
            <p className="mt-2 text-sm opacity-90">
              Peça ao admin para configurar o jogo.
            </p>
          </div>
        )}
      </Card>

      {room && room.status === "scheduled" && (
        <Card className="overflow-hidden border-2 border-[#FFDF00] bg-gradient-to-br from-[#FFFBEA] to-yellow-50 p-5 shadow-md">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#002776]">
                Aguardando o jogo começar... ⚽
              </h3>
              <p className="text-xs font-bold text-[#002776]/70">
                {participants.length} {participants.length === 1 ? "pessoa" : "pessoas"} na sala
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="border-[#002776] text-[#002776]"
              onClick={() => {
                navigator.clipboard?.writeText(room.code);
                toast.success(`Código ${room.code} copiado!`);
              }}
            >
              <Copy className="mr-1 h-3.5 w-3.5" /> {room.code}
            </Button>
          </div>

          {participants.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {participants.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#002776] shadow-sm ring-1 ring-[#002776]/10"
                >
                  <span className="text-base leading-none">{p.avatar_icon ?? "⚽"}</span>
                  {p.display_name}
                </span>
              ))}
            </div>
          )}

          {!myPrediction && (
            <Button
              asChild
              className="mt-4 h-12 w-full bg-[#009C3B] text-base font-black text-white hover:bg-[#008132]"
            >
              <Link to="/dashboard/palpites">
                Fazer Palpite <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          )}
        </Card>
      )}

      {room && (
        <Card className="overflow-hidden border-l-4 border-l-[#009C3B]">
          <CardContent className="p-5">
            {myPrediction ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[#009C3B]">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-bold">Palpite enviado ✅</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <div className="rounded-lg bg-muted px-3 py-2 font-bold">
                    🇧🇷 {myPrediction.score_brazil} × {myPrediction.score_opponent}{" "}
                    {room.opponent.split(" ")[0]}
                  </div>
                  {myPrediction.first_scorer && (
                    <div className="rounded-lg bg-[#FFFBEA] px-3 py-2 font-medium text-[#002776]">
                      ⚽ {myPrediction.first_scorer}
                    </div>
                  )}
                </div>
                {(room.status === "live" || room.status === "finished") && (
                  <div className="flex items-center gap-2 text-sm">
                    <Trophy className="h-4 w-4 text-yellow-500" />
                    <span className="font-semibold">{myPrediction.points} pontos</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-amber-600">
                  <AlertCircle className="h-5 w-5" />
                  <span className="font-bold">Você ainda não enviou seu palpite!</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Envie seu palpite antes do jogo começar para participar do ranking.
                </p>
                {room.status === "scheduled" && (
                  <Button
                    asChild
                    className="w-full bg-[#009C3B] font-semibold text-white hover:bg-[#008132]"
                  >
                    <Link to="/dashboard/palpites">
                      Fazer Palpite <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {room && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="text-center">
            <CardContent className="flex flex-col items-center gap-1 p-4">
              <Users className="h-5 w-5 text-primary" />
              <p className="text-xl font-black text-foreground">{predictions.length}</p>
              <p className="text-[10px] font-bold uppercase leading-tight text-muted-foreground">
                Participantes
              </p>
            </CardContent>
          </Card>
          <Card className="text-center">
            <CardContent className="flex flex-col items-center gap-1 p-4">
              <Trophy className="h-5 w-5 text-yellow-500" />
              <p className="text-xl font-black text-foreground">{myRank ?? "—"}</p>
              <p className="text-[10px] font-bold uppercase leading-tight text-muted-foreground">
                Sua posição
              </p>
            </CardContent>
          </Card>
          <Card className="text-center">
            <CardContent className="flex flex-col items-center gap-1 p-4">
              <Target className="h-5 w-5 text-accent" />
              <p className="text-xl font-black text-foreground">{myPrediction?.points ?? 0}</p>
              <p className="text-[10px] font-bold uppercase leading-tight text-muted-foreground">
                Pontuação
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {(!room || room.status === "scheduled") && (
        <Card className="border-[#FFDF00] bg-[#FFFBEA]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[#002776]">📋 Como funciona a pontuação</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-[#002776]">
            <ScoreRow label="Placar exato" pts="15 pts" />
            <ScoreRow label="Resultado certo (vitoria/empate/derrota)" pts="6 pts" />
            <ScoreRow label="Artilheiro do Brasil" pts="8 pts" />
            <ScoreRow label="Cartões exato" pts="5 pts" />
            <ScoreRow label="Cartões ±1" pts="2 pts" />
            <ScoreRow label="Prorrogação certa" pts="3 pts" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ScoreRow({ label, pts }: { label: string; pts: string }) {
  return (
    <div className="flex items-center justify-between border-b border-yellow-200 py-1 last:border-0">
      <span className="text-xs">{label}</span>
      <span className="text-xs font-bold">{pts}</span>
    </div>
  );
}

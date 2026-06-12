import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/db";
import { useSession, clearSession, patchSession } from "@/hooks/use-session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { LogOut, Trophy, Target, Pencil, Check, X } from "lucide-react";

export const Route = createFileRoute("/dashboard/perfil")({
  component: Perfil,
});

type Prediction = {
  id: string;
  room_id: string;
  points: number;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function avatarColor(seed: string) {
  const colors = ["#009C3B", "#002776", "#FFDF00", "#006400", "#1E90FF", "#228B22", "#4169E1", "#DAA520"];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

function Perfil() {
  const { session } = useSession();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [roomCode, setRoomCode] = useState<string>("");

  const displayName = session?.display_name ?? "Palpiteiro";

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    (async () => {
      const [{ data: preds }, { data: room }] = await Promise.all([
        db
          .from("predictions")
          .select("id, room_id, points")
          .eq("participant_id", session.participant_id)
          .order("points", { ascending: false }),
        db.from("rooms").select("code").eq("id", session.room_id).maybeSingle(),
      ]);
      if (cancelled) return;
      setPredictions((preds as Prediction[]) ?? []);
      setRoomCode((room as { code: string } | null)?.code ?? "");
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.participant_id]);

  const stats = useMemo(() => {
    const total = predictions.length;
    const best = predictions.length > 0 ? Math.max(...predictions.map((p) => p.points)) : 0;
    return { total, best };
  }, [predictions]);

  async function saveName() {
    if (!session || !nameValue.trim()) return;
    setSavingName(true);
    const newName = nameValue.trim().slice(0, 20);
    const { error } = await db
      .from("participants")
      .update({ display_name: newName })
      .eq("id", session.participant_id);
    setSavingName(false);
    if (error) {
      toast.error("Erro ao atualizar nome", { description: error.message });
      return;
    }
    patchSession({ display_name: newName });
    toast.success("Nome atualizado! ✅");
    setEditingName(false);
  }

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="mx-auto h-24 w-24 rounded-full" />
        <Skeleton className="mx-auto h-6 w-40" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 pb-8">
      <div className="flex flex-col items-center text-center">
        <div
          className="flex h-24 w-24 items-center justify-center rounded-full text-3xl font-black text-white shadow-lg"
          style={{ backgroundColor: avatarColor(session?.participant_id ?? "x") }}
        >
          {initials(displayName)}
        </div>

        {editingName ? (
          <div className="mt-3 flex w-full max-w-xs items-center gap-2">
            <Input
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              placeholder="Seu nome"
              maxLength={20}
              className="text-center"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") saveName();
                if (e.key === "Escape") setEditingName(false);
              }}
            />
            <Button
              size="icon"
              className="shrink-0 bg-[#009C3B] text-white hover:bg-[#008132]"
              onClick={saveName}
              disabled={savingName}
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="shrink-0"
              onClick={() => setEditingName(false)}
              disabled={savingName}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-2">
            <h2 className="text-lg font-bold">{displayName}</h2>
            <button
              onClick={() => {
                setNameValue(displayName);
                setEditingName(true);
              }}
              className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Editar nome"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {roomCode && (
          <p className="mt-1 text-sm text-muted-foreground">
            Sala <span className="font-bold tracking-widest">{roomCode}</span>
          </p>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">📊 Estatísticas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-muted p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Target className="h-4 w-4 text-primary" />
              Total de palpites enviados
            </div>
            <span className="text-lg font-black">{stats.total}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#FFFBEA] p-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#002776]">
              <Trophy className="h-4 w-4 text-yellow-500" />
              Melhor pontuação
            </div>
            <span className="text-lg font-black text-[#002776]">{stats.best}</span>
          </div>
        </CardContent>
      </Card>

      <Button
        variant="destructive"
        className="w-full"
        onClick={() => {
          clearSession();
          navigate({ to: "/", replace: true });
        }}
      >
        <LogOut className="mr-2 h-4 w-4" />
        Sair
      </Button>
    </div>
  );
}

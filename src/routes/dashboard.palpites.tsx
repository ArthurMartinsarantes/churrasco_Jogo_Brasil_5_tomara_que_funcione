import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/db";
import { useSession } from "@/hooks/use-session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Trophy, Lock, CheckCircle2 } from "lucide-react";
import { ScorerPicker } from "@/components/ScorerPicker";

export const Route = createFileRoute("/dashboard/palpites")({
  component: PalpitesPage,
});

type Room = {
  id: string;
  opponent: string;
  match_date: string | null;
  status: "scheduled" | "live" | "finished";
};

type Prediction = {
  id?: string;
  score_brazil: number;
  score_opponent: number;
  first_scorer: string | null;
  total_cards: number | null;
  extra_time: boolean;
};

const EMPTY: Prediction = {
  score_brazil: 0,
  score_opponent: 0,
  first_scorer: "",
  total_cards: 0,
  extra_time: false,
};

function PalpitesPage() {
  const { session } = useSession();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [room, setRoom] = useState<Room | null>(null);
  const [existing, setExisting] = useState<Prediction | null>(null);
  const [form, setForm] = useState<Prediction>(EMPTY);

  const locked = room?.status === "live" || room?.status === "finished";

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data: r } = await db
        .from("rooms")
        .select("id, opponent, match_date, status")
        .eq("id", session!.room_id)
        .maybeSingle();
      if (cancelled) return;
      setRoom((r as Room) ?? null);

      if (r) {
        const { data: pred } = await db
          .from("predictions")
          .select("id, score_brazil, score_opponent, first_scorer, total_cards, extra_time")
          .eq("room_id", r.id)
          .eq("participant_id", session!.participant_id)
          .maybeSingle();

        if (cancelled) return;
        if (pred) {
          const p = pred as Prediction;
          setExisting(p);
          setForm({
            score_brazil: p.score_brazil,
            score_opponent: p.score_opponent,
            first_scorer: p.first_scorer ?? "",
            total_cards: p.total_cards ?? 0,
            extra_time: p.extra_time,
          });
        } else {
          setExisting(null);
          setForm(EMPTY);
        }
      }
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [session?.room_id, session?.participant_id]);

  const formattedDate = useMemo(() => {
    if (!room?.match_date) return "Data a definir";
    try {
      return new Date(room.match_date).toLocaleString("pt-BR", {
        weekday: "short",
        day: "2-digit",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return room.match_date;
    }
  }, [room]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session || !room || locked) return;
    setSaving(true);
    const payload = {
      participant_id: session.participant_id,
      room_id: room.id,
      score_brazil: Math.max(0, Number(form.score_brazil) || 0),
      score_opponent: Math.max(0, Number(form.score_opponent) || 0),
      first_scorer: form.first_scorer?.trim() || null,
      total_cards: form.total_cards === null ? null : Math.max(0, Number(form.total_cards) || 0),
      extra_time: !!form.extra_time,
    };
    const { error } = await db
      .from("predictions")
      .upsert(payload, { onConflict: "participant_id,room_id" });
    setSaving(false);
    if (error) {
      toast.error("Erro ao salvar palpite", { description: error.message });
      return;
    }
    setExisting({ ...payload, first_scorer: payload.first_scorer });
    toast.success("Palpite salvo! ✅");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!room) {
    return (
      <div className="p-4">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Trophy className="h-10 w-10 text-secondary" />
            <p className="font-semibold">Nenhum jogo configurado ainda 🏆</p>
            <p className="text-sm text-muted-foreground">Aguarde o admin configurar.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 pb-8">
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-[#009C3B] via-[#009C3B] to-[#002776] text-white shadow-lg">
        <CardContent className="space-y-2 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-white/80">Próximo jogo</span>
            {existing && (
              <Badge className="bg-[#FFDF00] text-[#002776] hover:bg-[#FFDF00]">
                <CheckCircle2 className="mr-1 h-3 w-3" /> Palpite enviado
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-3 text-2xl font-bold">
            <span>🇧🇷 Brasil</span>
            <span className="text-white/60">vs</span>
            <span>{room.opponent}</span>
          </div>
          <p className="text-sm text-white/90 capitalize">{formattedDate}</p>
        </CardContent>
      </Card>

      {locked && (
        <Card className="border-yellow-400/60 bg-yellow-50">
          <CardContent className="flex items-center gap-2 py-4 text-sm font-medium text-[#002776]">
            <Lock className="h-4 w-4" />
            Palpites encerrados ⚽
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Seu palpite</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="brazil">Placar Brasil</Label>
                <Input
                  id="brazil"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={locked}
                  value={form.score_brazil}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, score_brazil: Number(e.target.value) }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="opp">Placar Adversário</Label>
                <Input
                  id="opp"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  disabled={locked}
                  value={form.score_opponent}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, score_opponent: Number(e.target.value) }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Artilheiro do Brasil (opcional)</Label>
              <ScorerPicker
                value={form.first_scorer || null}
                onChange={(name) => setForm((f) => ({ ...f, first_scorer: name ?? "" }))}
                disabled={locked}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cards">Total de cartões no jogo</Label>
              <Input
                id="cards"
                type="number"
                min={0}
                inputMode="numeric"
                disabled={locked}
                value={form.total_cards ?? 0}
                onChange={(e) =>
                  setForm((f) => ({ ...f, total_cards: Number(e.target.value) }))
                }
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="extra" className="text-sm font-medium">
                  Vai ter prorrogação?
                </Label>
                <p className="text-xs text-muted-foreground">
                  Marque se acha que o jogo passa do tempo normal.
                </p>
              </div>
              <Switch
                id="extra"
                checked={form.extra_time}
                disabled={locked}
                onCheckedChange={(v) => setForm((f) => ({ ...f, extra_time: v }))}
              />
            </div>

            <Button
              type="submit"
              disabled={locked || saving}
              className="w-full bg-[#009C3B] font-semibold text-white hover:bg-[#008132]"
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Salvando...
                </>
              ) : existing ? (
                "Atualizar palpite"
              ) : (
                "Enviar palpite"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-[#FFDF00] bg-[#FFFBEA]">
        <CardHeader>
          <CardTitle className="text-base text-[#002776]">Como funciona a pontuação</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5 text-sm text-[#002776]">
          <ScoreRow label="Placar exato" pts="15 pts" />
          <ScoreRow label="Resultado certo" pts="6 pts" />
          <ScoreRow label="Artilheiro" pts="8 pts" />
          <ScoreRow label="Cartões exato" pts="5 pts" />
          <ScoreRow label="Cartões ±1" pts="2 pts" />
          <ScoreRow label="Prorrogação certa" pts="3 pts" />
        </CardContent>
      </Card>
    </div>
  );
}

function ScoreRow({ label, pts }: { label: string; pts: string }) {
  return (
    <div className="flex items-center justify-between border-b border-yellow-200 py-1 last:border-0">
      <span>{label}</span>
      <span className="font-bold">{pts}</span>
    </div>
  );
}

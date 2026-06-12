import { useState } from "react";
import {
  BRAZIL_SQUAD,
  POSITION_GROUPS,
  POSITION_BADGE,
  initials,
  type Player,
} from "@/data/brazil-squad";
import { cn } from "@/lib/utils";

type Props = {
  value: string | null;
  onChange: (name: string | null) => void;
  disabled?: boolean;
};

export function ScorerPicker({ value, onChange, disabled }: Props) {
  return (
    <div className="space-y-3">
      <PlayerCardGrid
        players={[]}
        value={value}
        onChange={onChange}
        disabled={disabled}
        leading={
          <NoneCard
            selected={!value}
            disabled={disabled}
            onClick={() => onChange(null)}
          />
        }
      />
      {POSITION_GROUPS.map((group) => {
        const players = BRAZIL_SQUAD.filter((p) => p.position === group.key);
        if (!players.length) return null;
        return (
          <div key={group.key} className="space-y-1.5">
            <h4 className="text-xs uppercase tracking-wide text-muted-foreground">
              {group.label}
            </h4>
            <PlayerCardGrid
              players={players}
              value={value}
              onChange={onChange}
              disabled={disabled}
            />
          </div>
        );
      })}
    </div>
  );
}

function PlayerCardGrid({
  players,
  value,
  onChange,
  disabled,
  leading,
}: Props & { players: Player[]; leading?: React.ReactNode }) {
  if (!leading && !players.length) return null;
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {leading}
      {players.map((p) => (
        <PlayerCard
          key={p.name}
          player={p}
          selected={value === p.name}
          disabled={disabled}
          onClick={() => onChange(p.name)}
        />
      ))}
    </div>
  );
}

function PlayerCard({
  player,
  selected,
  disabled,
  onClick,
}: {
  player: Player;
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  const [errored, setErrored] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group flex flex-col items-center gap-1 rounded-lg p-1.5 transition-transform",
        !disabled && "hover:scale-105 active:scale-100",
        disabled && !selected && "opacity-50",
        selected && "scale-105",
      )}
    >
      <div className="relative">
        <div
          className={cn(
            "h-16 w-16 overflow-hidden rounded-full bg-muted ring-2 ring-transparent transition",
            selected && "ring-4 ring-yellow-400",
          )}
        >
          {!errored ? (
            <img
              src={player.photo}
              alt={player.name}
              crossOrigin="anonymous"
              loading="lazy"
              onError={() => setErrored(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#009C3B] to-[#002776] text-sm font-bold text-white">
              {initials(player.name)}
            </div>
          )}
        </div>
        {selected && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400 text-[10px] shadow">
            ✅
          </span>
        )}
      </div>
      <span className="w-full truncate text-center text-xs font-medium">
        {player.name}
      </span>
      <span
        className={cn(
          "rounded px-1.5 py-px text-[10px] font-semibold",
          POSITION_BADGE[player.position],
        )}
      >
        {player.position}
      </span>
    </button>
  );
}

function NoneCard({
  selected,
  disabled,
  onClick,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex flex-col items-center gap-1 rounded-lg p-1.5 transition-transform",
        !disabled && "hover:scale-105 active:scale-100",
        disabled && !selected && "opacity-50",
        selected && "scale-105",
      )}
    >
      <div className="relative">
        <div
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-full bg-muted text-2xl ring-2 ring-transparent",
            selected && "ring-4 ring-yellow-400",
          )}
        >
          ⚽
        </div>
        {selected && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400 text-[10px] shadow">
            ✅
          </span>
        )}
      </div>
      <span className="w-full truncate text-center text-xs font-medium">
        Nenhum / Não sei
      </span>
      <span className="rounded bg-muted px-1.5 py-px text-[10px] font-semibold text-muted-foreground">
        —
      </span>
    </button>
  );
}

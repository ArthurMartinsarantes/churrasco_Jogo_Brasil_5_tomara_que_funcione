export type Player = {
  name: string;
  position: "GK" | "DEF" | "MID" | "ATK";
  club: string;
  photo: string;
};

function avatar(name: string, bg: string, color = "fff") {
  const encoded = encodeURIComponent(name);
  return `https://ui-avatars.com/api/?name=${encoded}&background=${bg}&color=${color}&size=128&bold=true&format=png`;
}

export const brazilSquad: Player[] = [
  // ── ATACANTES (primeiro no picker) ──────────────────────
  {
    name: "Vinícius Jr",
    position: "ATK",
    club: "Real Madrid",
    photo: avatar("Vinícius Jr", "FFD700", "002776"),
  },
  {
    name: "Neymar",
    position: "ATK",
    club: "Santos",
    photo: avatar("Neymar", "FFD700", "002776"),
  },
  {
    name: "Raphinha",
    position: "ATK",
    club: "Barcelona",
    photo: avatar("Raphinha", "009C3B"),
  },
  {
    name: "Endrick",
    position: "ATK",
    club: "Lyon",
    photo: avatar("Endrick", "FFD700", "002776"),
  },
  {
    name: "Gabriel Martinelli",
    position: "ATK",
    club: "Arsenal",
    photo: avatar("Martinelli", "009C3B"),
  },
  {
    name: "Matheus Cunha",
    position: "ATK",
    club: "Manchester United",
    photo: avatar("M. Cunha", "009C3B"),
  },
  {
    name: "Igor Thiago",
    position: "ATK",
    club: "Brentford",
    photo: avatar("Igor Thiago", "009C3B"),
  },
  {
    name: "Luiz Henrique",
    position: "ATK",
    club: "Zenit",
    photo: avatar("L. Henrique", "009C3B"),
  },
  {
    name: "Rayan",
    position: "ATK",
    club: "Bournemouth",
    photo: avatar("Rayan", "009C3B"),
  },

  // ── MEIAS ────────────────────────────────────────────────
  {
    name: "Lucas Paquetá",
    position: "MID",
    club: "Flamengo",
    photo: avatar("Paquetá", "002776"),
  },
  {
    name: "Bruno Guimarães",
    position: "MID",
    club: "Newcastle",
    photo: avatar("B. Guimarães", "002776"),
  },
  {
    name: "Casemiro",
    position: "MID",
    club: "Manchester United",
    photo: avatar("Casemiro", "002776"),
  },
  {
    name: "Fabinho",
    position: "MID",
    club: "Al-Ittihad",
    photo: avatar("Fabinho", "002776"),
  },
  {
    name: "Danilo Santos",
    position: "MID",
    club: "Botafogo",
    photo: avatar("D. Santos", "002776"),
  },
  {
    name: "Éderson",
    position: "MID",
    club: "Atalanta",
    photo: avatar("Éderson M", "002776"),
  },

  // ── DEFENSORES ───────────────────────────────────────────
  {
    name: "Marquinhos",
    position: "DEF",
    club: "PSG",
    photo: avatar("Marquinhos", "888888"),
  },
  {
    name: "Gabriel Magalhães",
    position: "DEF",
    club: "Arsenal",
    photo: avatar("G. Magalhães", "888888"),
  },
  {
    name: "Bremer",
    position: "DEF",
    club: "Juventus",
    photo: avatar("Bremer", "888888"),
  },
  {
    name: "Léo Pereira",
    position: "DEF",
    club: "Flamengo",
    photo: avatar("Léo Pereira", "888888"),
  },
  {
    name: "Danilo",
    position: "DEF",
    club: "Flamengo",
    photo: avatar("Danilo", "888888"),
  },
  {
    name: "Alex Sandro",
    position: "DEF",
    club: "Flamengo",
    photo: avatar("Alex Sandro", "888888"),
  },
  {
    name: "Douglas Santos",
    position: "DEF",
    club: "Zenit",
    photo: avatar("D. Santos D", "888888"),
  },
  {
    name: "Roger Ibañez",
    position: "DEF",
    club: "Al-Ahli",
    photo: avatar("R. Ibañez", "888888"),
  },

  // ── GOLEIROS ─────────────────────────────────────────────
  {
    name: "Alisson",
    position: "GK",
    club: "Liverpool",
    photo: avatar("Alisson", "1a1a1a"),
  },
  {
    name: "Ederson",
    position: "GK",
    club: "Fenerbahçe",
    photo: avatar("Ederson", "1a1a1a"),
  },
  {
    name: "Weverton",
    position: "GK",
    club: "Grêmio",
    photo: avatar("Weverton", "1a1a1a"),
  },
];

// Aliases para compatibilidade com imports existentes
export const BRAZIL_SQUAD = brazilSquad;

export function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

// Grupos de posição para o picker
export const POSITION_GROUPS: { key: Player["position"]; label: string }[] = [
  { key: "ATK", label: "Atacantes" },
  { key: "MID", label: "Meias" },
  { key: "DEF", label: "Defensores" },
  { key: "GK",  label: "Goleiros" },
];

// Badge de cor por posição
export const POSITION_BADGE: Record<Player["position"], string> = {
  ATK: "bg-green-100 text-green-800",
  MID: "bg-blue-100 text-blue-800",
  DEF: "bg-gray-100 text-gray-700",
  GK:  "bg-zinc-800 text-zinc-100",
};

import {
  CalendarCheck,
  Eye,
  KeyRound,
  RotateCw,
  Shuffle,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { EmojiName } from "@/components/ui/emoji";
import type { AdminGame, Metric } from "@/lib/admin";
import { parseIsoDate } from "@/lib/format";

export const number = new Intl.NumberFormat("pt-BR");

export const decimal = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 1,
});

export function formatDay(
  iso: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) {
  return parseIsoDate(iso).toLocaleDateString("pt-BR", options);
}

export const tones = {
  warm: { color: "#ff6b3d" },
  blue: { color: "#2f7bff" },
  pink: { color: "#d94fa6" },
  green: { color: "#2fa865" },
  purple: { color: "#a55eea" },
  gray: { color: "#8e8e93" },
} as const;

export type Tone = keyof typeof tones;

export const metrics: {
  key: Metric;
  label: string;
  title: string;
  icon: LucideIcon;
  tone: Tone;
}[] = [
  {
    key: "groups_created",
    label: "Grupos",
    title: "Grupos criados",
    icon: CalendarCheck,
    tone: "warm",
  },
  {
    key: "participants_joined",
    label: "Pessoas",
    title: "Participantes",
    icon: Users,
    tone: "blue",
  },
  {
    key: "draws",
    label: "Sorteios",
    title: "Sorteios feitos",
    icon: Shuffle,
    tone: "pink",
  },
  {
    key: "reveals",
    label: "Vistos",
    title: "Resultados vistos",
    icon: Eye,
    tone: "green",
  },
  {
    key: "spins",
    label: "Giros",
    title: "Giros da roleta",
    icon: RotateCw,
    tone: "warm",
  },
  {
    key: "recoveries",
    label: "Links",
    title: "Links recuperados",
    icon: KeyRound,
    tone: "blue",
  },
];

export const games: Record<
  AdminGame,
  { label: string; short: string; emoji: EmojiName; color: string }
> = {
  secret: {
    label: "Amigo secreto",
    short: "Secreto",
    emoji: "shush",
    color: "#ff5c5c",
  },
  colors: {
    label: "Amigo das cores",
    short: "Cores",
    emoji: "palette",
    color: "#bf5af2",
  },
  onca: {
    label: "Amigo da onça",
    short: "Onça",
    emoji: "leopard",
    color: "#ff9f0a",
  },
  wheel: {
    label: "Roleta de jogos",
    short: "Roleta",
    emoji: "dice",
    color: "#0a84ff",
  },
};

export function trend(current: number, previous: number) {
  if (!previous) return current ? null : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function todayBr() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
}

export function daysUntil(iso: string) {
  const [y1, m1, d1] = todayBr().split("-").map(Number);
  const [y2, m2, d2] = iso.split("-").map(Number);
  return Math.round(
    (Date.UTC(y2 ?? 0, (m2 ?? 1) - 1, d2 ?? 1) -
      Date.UTC(y1 ?? 0, (m1 ?? 1) - 1, d1 ?? 1)) /
      86_400_000,
  );
}

export function relativeDays(iso: string) {
  const diff = daysUntil(iso);
  if (diff === 0) return "hoje";
  if (diff === 1) return "amanhã";
  if (diff === -1) return "ontem";
  return diff > 0 ? `em ${diff} dias` : `há ${-diff} dias`;
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function brDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", {
    timeZone: "America/Sao_Paulo",
  });
}

export const percentOf = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;

export function timeAgo(iso: string) {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(iso).getTime()) / 60_000),
  );
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return days === 1 ? "ontem" : `há ${days} dias`;
  const months = Math.round(days / 30);
  return months === 1 ? "há 1 mês" : `há ${months} meses`;
}

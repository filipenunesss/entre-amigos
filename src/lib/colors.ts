import type { Locale } from "@/i18n/locale";

export type Game = "secret" | "colors" | "wheel" | "onca";
export type AppGame = "secret" | "colors";

export const gameEmoji = {
  secret: "shush",
  colors: "palette",
  wheel: "dice",
  onca: "leopard",
} as const satisfies Record<Game, string>;

export interface PaletteColor {
  key: string | null;
  name: string | null;
  hex: string;
}

const names: Record<string, { pt: string; en: string; hex: string }> = {
  red: { pt: "Vermelho", en: "Red", hex: "#ff3b30" },
  blue: { pt: "Azul", en: "Blue", hex: "#0a84ff" },
  green: { pt: "Verde", en: "Green", hex: "#34c759" },
  yellow: { pt: "Amarelo", en: "Yellow", hex: "#ffcc00" },
  purple: { pt: "Roxo", en: "Purple", hex: "#9b51e0" },
  orange: { pt: "Laranja", en: "Orange", hex: "#ff9500" },
  pink: { pt: "Rosa", en: "Pink", hex: "#ff2d92" },
  turquoise: { pt: "Turquesa", en: "Turquoise", hex: "#2ec4c4" },
  brown: { pt: "Marrom", en: "Brown", hex: "#9a6b43" },
  black: { pt: "Preto", en: "Black", hex: "#1c1c1e" },
  white: { pt: "Branco", en: "White", hex: "#ffffff" },
  gray: { pt: "Cinza", en: "Gray", hex: "#8e8e93" },
  navy: { pt: "Azul-marinho", en: "Navy", hex: "#1d3a8a" },
  lime: { pt: "Verde-limão", en: "Lime", hex: "#a3e635" },
  wine: { pt: "Vinho", en: "Burgundy", hex: "#8b1e3f" },
  gold: { pt: "Dourado", en: "Gold", hex: "#d4a017" },
  silver: { pt: "Prata", en: "Silver", hex: "#c4c7ce" },
  "dark-green": { pt: "Verde-escuro", en: "Dark green", hex: "#1f6b3a" },
  "light-pink": { pt: "Rosa-claro", en: "Light pink", hex: "#ffb3c7" },
  lilac: { pt: "Lilás", en: "Lilac", hex: "#c3b1ff" },
  "baby-blue": { pt: "Azul-bebê", en: "Baby blue", hex: "#a8d8ff" },
  mint: { pt: "Menta", en: "Mint", hex: "#a8e6cf" },
  peach: { pt: "Pêssego", en: "Peach", hex: "#ffc49b" },
  "light-yellow": { pt: "Amarelo-claro", en: "Light yellow", hex: "#fff09a" },
  lavender: { pt: "Lavanda", en: "Lavender", hex: "#e2d4f5" },
  coral: { pt: "Coral", en: "Coral", hex: "#ff8a80" },
};

const presetKeys = {
  rainbow: [
    "red",
    "blue",
    "green",
    "yellow",
    "purple",
    "orange",
    "pink",
    "turquoise",
    "brown",
    "black",
    "white",
    "gray",
    "navy",
    "lime",
    "wine",
  ],
  christmas: [
    "red",
    "green",
    "gold",
    "white",
    "wine",
    "dark-green",
    "silver",
    "brown",
    "black",
    "navy",
    "orange",
    "blue",
  ],
  pastel: [
    "light-pink",
    "lilac",
    "baby-blue",
    "mint",
    "peach",
    "light-yellow",
    "lavender",
    "coral",
    "white",
  ],
} as const;

export type PresetId = keyof typeof presetKeys;

export const presetIds = Object.keys(presetKeys) as PresetId[];

export function preset(id: PresetId): PaletteColor[] {
  return presetKeys[id].map((key) => ({
    key,
    name: null,
    hex: names[key]?.hex ?? "#000000",
  }));
}

export function matchingPreset(colors: PaletteColor[]): PresetId | null {
  const keys = colors.filter((c) => c.key).map((c) => c.key);
  return (
    presetIds.find(
      (id) =>
        presetKeys[id].length === keys.length &&
        presetKeys[id].every((key) => keys.includes(key)),
    ) ?? null
  );
}

export function colorName(
  color: Pick<PaletteColor, "key" | "name">,
  locale: Locale,
) {
  if (color.name) return color.name;
  return (color.key && names[color.key]?.[locale]) || color.key || "";
}

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function toHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function linear(channel: number) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map(linear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLight(hex: string) {
  return luminance(hex) > 0.45;
}

export function mix(hex: string, target: string, amount: number) {
  const a = rgb(hex);
  const b = rgb(target);
  return toHex([
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ]);
}

export function hue(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return null;
  const h =
    max === r
      ? ((g - b) / d) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
}

function lab(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map(linear) as [number, number, number];
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) =>
    t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29;
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

export function colorDistance(a: string, b: string) {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

export function closestColor(hex: string, palette: PaletteColor[]) {
  let best: { color: PaletteColor; distance: number } | null = null;
  for (const color of palette) {
    const distance = colorDistance(hex, color.hex);
    if (!best || distance < best.distance) best = { color, distance };
  }
  return best;
}

export const similarThreshold = 18;

export function cardColors(hex: string) {
  const light = isLight(hex);
  return {
    background: `radial-gradient(110% 70% at 50% 0%, rgb(255 255 255 / 0.22), transparent 60%), linear-gradient(160deg, ${mix(hex, "#ffffff", 0.12)} 0%, ${hex} 50%, ${mix(hex, "#000000", light ? 0.12 : 0.22)} 100%)`,
    ink: light ? "#1c1c1e" : "#ffffff",
    shadow: `0 18px 40px -18px ${mix(hex, "#000000", 0.2)}99`,
  };
}

export function queueColor(position: number, total: number) {
  const t = total > 1 ? (position - 1) / (total - 1) : 0;
  const hue = Math.round(10 + t * 30);
  return `hsl(${hue} 92% ${Math.round(50 - t * 5)}%)`;
}

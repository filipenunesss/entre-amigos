import { readFile } from "node:fs/promises";
import type { ReactElement } from "react";
import type { InviteCard } from "./invite.js";

type Game = NonNullable<InviteCard["game"]>;
type Style = Record<string, string | number>;
type Child = Node | string | false | null | undefined;
interface Node {
  type: string;
  key: null;
  props: Record<string, unknown>;
}

export interface OgCard {
  game: Game;
  kicker: string;
  title: string;
  chips: string[];
  note?: string;
}

const games = {
  secret: {
    emoji: "1f92b",
    label: "Você tirou",
    back: [
      ["#0a84ff", "#5e5ce6"],
      ["#bf5af2", "#ff375f"],
    ],
    text: ["#ff5c5c", "#ff9f0a"],
    extra: "1f381",
  },
  colors: {
    emoji: "1f3a8",
    label: "Sua cor é",
    back: [
      ["#bf5af2", "#5e5ce6"],
      ["#ff375f", "#ff9f0a"],
    ],
    text: ["#bf5af2", "#ff375f"],
  },
  onca: {
    emoji: "1f406",
    label: "Sua posição",
    back: [
      ["#ff9f0a", "#e8590c"],
      ["#ff5c5c", "#ff9f0a"],
    ],
    text: ["#ffb340", "#e8590c"],
  },
  wheel: {
    emoji: "1f3b2",
    label: "A roleta escolheu",
    back: [
      ["#0a84ff", "#64d2ff"],
      ["#5e5ce6", "#bf5af2"],
    ],
    text: ["#64d2ff", "#0a84ff"],
  },
} satisfies Record<
  Game,
  {
    emoji: string;
    label: string;
    back: string[][];
    text: string[];
    extra?: string;
  }
>;

function h(type: string, style: Style, ...children: Child[]): Node;
function h(type: "img", style: Style, ...children: [{ src: string }]): Node;
function h(type: string, style: Style, ...children: unknown[]): Node {
  if (type === "img") {
    const { src } = children[0] as { src: string };
    return { type, key: null, props: { src, style } };
  }
  const kids = (children as Child[]).filter(
    (child) => child !== false && child !== null && child !== undefined,
  );
  const layout = { display: "flex", ...style };
  return {
    type,
    key: null,
    props: { style: layout, children: kids.length === 1 ? kids[0] : kids },
  };
}

const gradient = (stops: string[], angle = 90) =>
  `linear-gradient(${angle}deg, ${stops.join(", ")})`;

const asset = (name: string) => new URL(`./og/${name}`, import.meta.url);

let assets: Promise<{
  fonts: { name: string; data: ArrayBuffer; weight: 500 | 700 | 800 }[];
  images: Record<string, string>;
}> | null = null;

function toArrayBuffer(buffer: Buffer) {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  ) as ArrayBuffer;
}

export function loadAssets() {
  assets ??= (async () => {
    const weights = [500, 700, 800] as const;
    const fonts = await Promise.all(
      weights.map(async (weight) => ({
        name: "Inter",
        weight,
        data: toArrayBuffer(await readFile(asset(`inter-${weight}.woff`))),
      })),
    );
    const names = ["1f92b", "1f3a8", "1f406", "1f3b2", "1f381"];
    const images: Record<string, string> = {};
    await Promise.all(
      names.map(async (name) => {
        const data = await readFile(asset(`${name}.png`));
        images[name] = `data:image/png;base64,${data.toString("base64")}`;
      }),
    );
    const logo = await readFile(asset("logo.svg"));
    images.logo = `data:image/svg+xml;base64,${logo.toString("base64")}`;
    return { fonts, images };
  })();
  return assets;
}

function truncate(text: string, max: number) {
  const chars = Array.from(text);
  return chars.length > max
    ? `${chars
        .slice(0, max - 1)
        .join("")
        .trimEnd()}…`
    : text;
}

export function ogElement(card: OgCard, images: Record<string, string>) {
  const g = games[card.game];
  const title = truncate(card.title, 52);
  const titleSize = title.length > 30 ? 58 : 66;

  let inner: Node[];
  if (card.game === "onca") {
    inner = [
      h(
        "div",
        {
          fontSize: 116,
          fontWeight: 800,
          letterSpacing: "-0.04em",
          lineHeight: 1,
          marginTop: 8,
          backgroundImage: gradient(["#ffb340", "#e8590c"], 180),
          backgroundClip: "text",
          color: "transparent",
        },
        "4º",
      ),
    ];
  } else if (card.game === "colors") {
    inner = [
      h("div", {
        marginTop: 18,
        width: 200,
        height: 46,
        borderRadius: 14,
        backgroundImage: gradient(["#bf5af2", "#ff375f"]),
      }),
      h(
        "div",
        { display: "flex", marginTop: 18 },
        ...["#ff9f0a", "#30d158", "#0a84ff", "#ff375f"].map((color, index) =>
          h("div", {
            width: 40,
            height: 40,
            borderRadius: 12,
            marginLeft: index ? 10 : 0,
            backgroundColor: color,
          }),
        ),
      ),
    ];
  } else {
    inner = [
      h("div", {
        marginTop: 18,
        width: 200,
        height: 46,
        borderRadius: 14,
        backgroundColor: "#e8e8ed",
      }),
      h("div", {
        marginTop: 14,
        width: 140,
        height: 14,
        borderRadius: 7,
        backgroundColor: "#f0f0f3",
      }),
    ];
  }

  const back = (stops: string[], transform: string) =>
    h("div", {
      position: "absolute",
      left: 120,
      top: 120,
      width: 300,
      height: 400,
      borderRadius: 34,
      backgroundImage: gradient(stops, 135),
      transform,
    });

  return h(
    "div",
    {
      position: "relative",
      display: "flex",
      width: 1200,
      height: 630,
      fontFamily: "Inter",
      color: "#ffffff",
      backgroundImage: gradient(["#2a2766", "#131136"], 180),
    },
    h("div", {
      position: "absolute",
      left: 520,
      top: -420,
      width: 900,
      height: 900,
      backgroundImage:
        "radial-gradient(circle, rgba(94,92,230,0.35), rgba(94,92,230,0) 60%)",
    }),
    h("div", {
      position: "absolute",
      left: -260,
      top: 300,
      width: 700,
      height: 700,
      backgroundImage:
        "radial-gradient(circle, rgba(191,90,242,0.18), rgba(191,90,242,0) 60%)",
    }),
    h(
      "div",
      {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: 700,
        padding: "72px 0 0 80px",
      },
      h(
        "div",
        { display: "flex", alignItems: "center" },
        h(
          "img",
          { width: 64, height: 64, borderRadius: 16 },
          {
            src: images.logo ?? "",
          },
        ),
        h(
          "div",
          {
            display: "flex",
            marginLeft: 20,
            fontSize: 30,
            fontWeight: 700,
            letterSpacing: "-0.02em",
          },
          "entr",
          h("span", { color: "#ff5c5c" }, "a"),
          "migos",
        ),
      ),
      h(
        "div",
        {
          display: "flex",
          flexDirection: "column",
          flexGrow: 1,
          justifyContent: "center",
          paddingBottom: 72,
        },
        h(
          "div",
          {
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.18em",
            marginBottom: 18,
            backgroundImage: gradient(g.text),
            backgroundClip: "text",
            color: "transparent",
          },
          card.kicker.toUpperCase(),
        ),
        h(
          "div",
          {
            fontSize: titleSize,
            fontWeight: 800,
            wordBreak: "break-word",
            lineHeight: 1.06,
            letterSpacing: "-0.035em",
          },
          title,
        ),
        card.chips.length > 0 &&
          h(
            "div",
            { display: "flex", flexWrap: "wrap", marginTop: 26 },
            ...card.chips.map((chip) =>
              h(
                "div",
                {
                  fontSize: 22,
                  fontWeight: 700,
                  padding: "10px 18px",
                  marginRight: 12,
                  marginBottom: 12,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.12)",
                  color: "rgba(255,255,255,0.88)",
                },
                chip,
              ),
            ),
          ),
        card.note &&
          h(
            "div",
            {
              marginTop: 22,
              fontSize: 26,
              fontWeight: 500,
              color: "rgba(255,255,255,0.72)",
            },
            card.note,
          ),
      ),
    ),
    h(
      "div",
      { position: "relative", display: "flex", flexGrow: 1 },
      back(g.back[0] ?? [], "translate(-40px, 20px) rotate(-14deg)"),
      back(g.back[1] ?? [], "translate(44px, -6px) rotate(9deg)"),
      h(
        "div",
        {
          position: "absolute",
          left: 120,
          top: 126,
          width: 300,
          height: 390,
          borderRadius: 34,
          backgroundColor: "#ffffff",
          transform: "rotate(-3deg)",
          boxShadow: "0 30px 70px rgba(10,8,40,0.55)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: 58,
          color: "#1d1d1f",
        },
        h("img", { width: 104, height: 104 }, { src: images[g.emoji] ?? "" }),
        h(
          "div",
          {
            marginTop: 26,
            fontSize: 19,
            fontWeight: 700,
            letterSpacing: "0.14em",
            color: "#86868b",
          },
          g.label.toUpperCase(),
        ),
        ...inner,
      ),
      "extra" in g &&
        h(
          "img",
          {
            position: "absolute",
            left: 360,
            top: 440,
            width: 96,
            height: 96,
            transform: "rotate(10deg)",
          },
          { src: images[g.extra] ?? "" },
        ),
    ),
  ) as unknown as ReactElement;
}

export async function renderOgPng(card: OgCard) {
  const [{ ImageResponse }, { fonts, images }] = await Promise.all([
    import("@vercel/og"),
    loadAssets(),
  ]);
  const response = new ImageResponse(ogElement(card, images), {
    width: 1200,
    height: 630,
    fonts,
  });
  return response.arrayBuffer();
}

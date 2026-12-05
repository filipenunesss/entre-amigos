const codes = {
  shush: "1f92b",
  party: "1f389",
  palette: "1f3a8",
  dice: "1f3b2",
  leopard: "1f406",
} as const;

export type EmojiName = keyof typeof codes;

interface EmojiProps {
  name: EmojiName;
  className?: string;
}

export function Emoji({ name, className = "" }: EmojiProps) {
  return (
    <img
      src={`/emoji/${codes[name]}.png`}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      className={`inline-block size-[1em] shrink-0 select-none ${className}`}
    />
  );
}

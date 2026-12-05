import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { GiftIcon } from "@/components/ui/gift-icon";
import { WheelMark } from "@/components/features/wheel";
import { colorName, isLight, mix, preset } from "@/lib/colors";
import type { Locale } from "@/i18n/locale";

interface PreviewProps {
  playing: boolean;
  onDone: () => void;
}

const names = ["Bruna", "Carlos", "Duda", "Lucas"];
const smooth = [0.23, 1, 0.32, 1] as const;
const morph = { type: "spring", duration: 0.45, bounce: 0.15 } as const;

export function SecretPreview({ playing, onDone }: PreviewProps) {
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timers = [
      setTimeout(() => setOpen(true), 100),
      setTimeout(() => setOpen(false), 1900),
      setTimeout(() => {
        setRound((value) => value + 1);
        onDone();
      }, 2500),
    ];
    return () => timers.forEach(clearTimeout);
  }, [playing, onDone]);

  const hidden =
    "inline-flex size-8 items-center justify-center rounded-full bg-fill-strong text-footnote font-semibold text-label-secondary ring-2 ring-bg-secondary";
  const label = open ? names[round % names.length]! : "?";

  return (
    <span aria-hidden className="flex items-center -space-x-2">
      <motion.span layout transition={morph} className={hidden}>
        ?
      </motion.span>
      <motion.span
        layout
        transition={morph}
        style={{ borderRadius: 999 }}
        className={`relative z-[2] inline-flex h-8 min-w-8 items-center justify-center text-footnote ring-2 ring-bg-secondary transition-colors duration-200 ${open ? "bg-accent px-3 font-bold text-white" : "bg-fill-strong font-semibold text-label-secondary"}`}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={label}
            layout="position"
            initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
            transition={{ duration: 0.2, ease: smooth }}
            className="whitespace-nowrap"
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </motion.span>
      <motion.span layout transition={morph} className={hidden}>
        ?
      </motion.span>
    </span>
  );
}

const palette = preset("rainbow").filter(
  (color) =>
    !["white", "black", "navy", "brown", "wine", "lime"].includes(
      color.key ?? "",
    ),
);

export function ColorsPreview({
  playing,
  onDone,
  locale,
}: PreviewProps & { locale: Locale }) {
  const [index, setIndex] = useState(1);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const delays = [70, 80, 90, 105, 125, 150, 185, 230, 290];
    const timers: ReturnType<typeof setTimeout>[] = [
      setTimeout(() => setLanded(false), 0),
    ];
    let at = 0;
    delays.forEach((delay, step) => {
      at += delay;
      timers.push(
        setTimeout(() => {
          setIndex((value) => {
            let next =
              (value + 1 + Math.floor(Math.random() * 3)) % palette.length;
            while (next === 0 || next === 2) next = (next + 1) % palette.length;
            return next;
          });
          if (step === delays.length - 1) setLanded(true);
        }, at),
      );
    });
    timers.push(
      setTimeout(() => {
        setLanded(false);
        onDone();
      }, at + 1600),
    );
    return () => timers.forEach(clearTimeout);
  }, [playing, onDone]);

  const color = palette[index]!;
  const sides = [palette[0]!, palette[2]!];

  const ease = [0.23, 1, 0.32, 1] as const;
  const side = (hex: string, key: string) => (
    <motion.span
      key={key}
      layout
      initial={{ opacity: 0, scale: 0.9, filter: "blur(3px)" }}
      animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.9, filter: "blur(3px)" }}
      transition={{ duration: 0.25, ease }}
    >
      <GiftIcon hex={hex} className="size-8" />
    </motion.span>
  );

  return (
    <span aria-hidden className="flex items-center gap-1">
      <AnimatePresence mode="popLayout" initial={false}>
        {!landed && side(sides[0]!.hex, "left")}
        <motion.span
          key="pick"
          layout
          className="relative z-10 origin-bottom-left"
          animate={{ scale: landed ? 1.3 : 1 }}
          transition={{
            layout: { type: "spring", duration: 0.45, bounce: 0.2 },
            scale: landed
              ? { type: "spring", duration: 0.45, bounce: 0.25 }
              : { duration: 0.25, ease },
          }}
        >
          <GiftIcon hex={color.hex} className="size-8" />
        </motion.span>
        {!landed && side(sides[1]!.hex, "right")}
        {landed && (
          <motion.span
            key={`name-${color.hex}`}
            layout
            className="ml-3 text-footnote font-bold whitespace-nowrap"
            style={{
              color: isLight(color.hex)
                ? mix(color.hex, "#000000", 0.25)
                : color.hex,
            }}
            initial={{ opacity: 0, x: -6, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.25, delay: 0.15, ease }}
          >
            {colorName(color, locale)}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

const oncaLabel = {
  pt: (n: number) => `${n}º da fila`,
  en: (n: number) => `No. ${n} in line`,
};

export function OncaPreview({
  playing,
  onDone,
  locale,
}: PreviewProps & { locale: Locale }) {
  const [number, setNumber] = useState(1);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const delays = [70, 80, 90, 105, 125, 150, 185, 230, 290];
    const timers: ReturnType<typeof setTimeout>[] = [
      setTimeout(() => setLanded(false), 0),
    ];
    let at = 0;
    delays.forEach((delay, step) => {
      at += delay;
      timers.push(
        setTimeout(() => {
          setNumber(
            (value) => ((value + 1 + Math.floor(Math.random() * 4)) % 9) + 1,
          );
          if (step === delays.length - 1) setLanded(true);
        }, at),
      );
    });
    timers.push(
      setTimeout(() => {
        setLanded(false);
        onDone();
      }, at + 1600),
    );
    return () => timers.forEach(clearTimeout);
  }, [playing, onDone]);

  return (
    <span aria-hidden className="flex items-center gap-3">
      <motion.span
        className={`inline-flex size-8 items-center justify-center rounded-[10px] text-headline font-extrabold tabular-nums transition-colors duration-200 ${landed ? "bg-onca text-white" : "bg-fill-strong text-label-secondary"}`}
        animate={{ scale: landed ? 1.2 : 1 }}
        transition={
          landed
            ? { type: "spring", duration: 0.45, bounce: 0.25 }
            : { duration: 0.25, ease: smooth }
        }
      >
        {number}
      </motion.span>
      <AnimatePresence initial={false}>
        {landed && (
          <motion.span
            key={number}
            className="text-footnote font-bold whitespace-nowrap text-onca-ink"
            initial={{ opacity: 0, x: -6, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.25, delay: 0.1, ease: smooth }}
          >
            {oncaLabel[locale](number)}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

export function WheelPreview({ playing, onDone }: PreviewProps) {
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const start = setTimeout(
      () =>
        setRotation(
          (value) => value + 720 + Math.floor(Math.random() * 6) * 60 + 30,
        ),
      50,
    );
    const finish = setTimeout(onDone, 2600);
    return () => {
      clearTimeout(start);
      clearTimeout(finish);
    };
  }, [playing, onDone]);

  return (
    <motion.span
      aria-hidden
      className="block size-8"
      animate={{ rotate: rotation }}
      transition={{ duration: 1.8, ease: [0.12, 0.75, 0.1, 1] }}
    >
      <WheelMark className="size-8" />
    </motion.span>
  );
}

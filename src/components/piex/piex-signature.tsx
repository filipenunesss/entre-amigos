"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import logo from "./logo-piex.png";
import styles from "./piex-signature.module.css";

const PIEX_URL = "https://www.piexagency.com.br";
const LOGO_RATIO = "583 / 118";

type Props = {
  client?: string;
  logoWidth?: string;
  textClassName?: string;
  className?: string;
};

export function PiexSignature({
  client,
  logoWidth = "3.25rem",
  textClassName = "font-mono text-[10px] uppercase leading-relaxed tracking-wider",
  className = "",
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const alternate = client ? `${new Date().getFullYear()} · ${client}` : undefined;
  const src = logo;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const vars = {
    "--logo-src": `url(${src})`,
    "--logo-ratio": LOGO_RATIO,
    "--logo-width": logoWidth,
  } as CSSProperties;

  return (
    <a
      href={PIEX_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={alternate ? `${alternate}. Desenvolvido por Piex Agency` : "Desenvolvido por Piex Agency"}
      className={`inline-block transition ${className}`}
    >
      <span
        ref={ref}
        aria-hidden
        className={`${styles.root} ${alternate ? styles.swap : ""}`}
        data-visible={visible || undefined}
        style={vars}
      >
        <span className={styles.logo} />
        {alternate && (
          <span className={`${styles.alt} ${textClassName}`}>
            {alternate.split(" ").map((word, i) => (
              <span key={i}>
                {i > 0 && " "}
                <span className={styles.word} style={{ "--i": i } as CSSProperties}>
                  {word}
                </span>
              </span>
            ))}
          </span>
        )}
      </span>
    </a>
  );
}

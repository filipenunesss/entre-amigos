import { useEffect, useRef, useState } from "react";
import { Check, Download, ImageDown, LoaderCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { defineCopy } from "@/i18n/locale";
import { useCopy } from "@/i18n/use-locale";
import type { CardData } from "@/lib/match-card";

const copy = defineCopy({
  pt: {
    title: "Seu cartão do amigo secreto",
    description: "Guarde no celular para não perder quem você tirou.",
    alt: (name: string) => `Cartão do amigo secreto: você tirou ${name}`,
    save: "Salvar na galeria",
    download: "Baixar imagem",
    hint: "No celular, você também pode tocar e segurar a imagem para salvar na galeria.",
    close: "Fechar",
    failed: "Não foi possível gerar o cartão. Tente de novo.",
    sharedTitle: "Prontinho!",
    sharedText:
      "Se você tocou em Salvar imagem, o cartão já está na sua galeria de fotos.",
    downloadedTitle: "Imagem baixada!",
    downloadedText:
      "Ela fica na pasta de downloads do aparelho. No iPhone, abra o app Arquivos.",
    colorsTitle: "Seu cartão do amigo das cores",
    colorsDescription: "Guarde no celular ou poste para mostrar a sua cor.",
    colorsAlt: (color: string) =>
      `Cartão do amigo das cores: sua cor é ${color}`,
    oncaTitle: "Seu cartão do amigo da onça",
    oncaDescription: "Guarde no celular para não esquecer a sua vez.",
    queueTitle: "Cartão da fila",
    queueDescription: "Salve e mande no grupo para todo mundo saber a sua vez.",
    queueAlt: (n: number) => `Cartão do amigo da onça com a fila de ${n} pessoas`,
    oncaAlt: (position: number) =>
      `Cartão do amigo da onça: você é o número ${position} da fila`,
  },
  en: {
    title: "Your secret santa card",
    description: "Keep it on your phone so you don't lose who you drew.",
    alt: (name: string) => `Secret santa card: you drew ${name}`,
    save: "Save to photos",
    download: "Download image",
    hint: "On your phone, you can also tap and hold the image to save it to your gallery.",
    close: "Close",
    failed: "Couldn't create the card. Please try again.",
    sharedTitle: "All set!",
    sharedText: "If you tapped Save Image, the card is already in your photos.",
    downloadedTitle: "Image downloaded!",
    downloadedText:
      "It's in your device's downloads folder. On iPhone, open the Files app.",
    colorsTitle: "Your color exchange card",
    colorsDescription: "Keep it on your phone or post it to show your color.",
    colorsAlt: (color: string) => `Color exchange card: your color is ${color}`,
    oncaTitle: "Your white elephant card",
    oncaDescription: "Keep it on your phone so you don't forget your turn.",
    queueTitle: "Line card",
    queueDescription: "Save it and send it to the group so everyone knows their turn.",
    queueAlt: (n: number) => `White elephant card with the line of ${n} people`,
    oncaAlt: (position: number) =>
      `White elephant card: you are number ${position} in line`,
  },
});

function shareableFile(url: string, fileName: string) {
  if (typeof navigator.canShare !== "function") return null;
  const binary = atob(url.slice(url.indexOf(",") + 1));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const file = new File([bytes], fileName, { type: "image/png" });
  return navigator.canShare({ files: [file] }) ? file : null;
}

interface MatchCardSheetProps {
  data: CardData | null;
  onClose: () => void;
}

export function MatchCardSheet({ data, onClose }: MatchCardSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const [image, setImage] = useState<{
    url: string;
    fileName: string;
    file: File | null;
  } | null>(null);
  const [sharing, setSharing] = useState(false);
  const [done, setDone] = useState<"shared" | "downloaded" | null>(null);
  const [failed, setFailed] = useState(false);
  const t = useCopy(copy);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!data || !dialog) return;
    if (!dialog.open) dialog.showModal();
    let active = true;
    setImage(null);
    setFailed(false);
    setDone(null);
    import("@/lib/match-card")
      .then(async ({ renderCard, cardFileName }) => {
        const url = await renderCard(data);
        const fileName = cardFileName(data);
        return { url, fileName, file: shareableFile(url, fileName) };
      })
      .then(
        (result) => active && setImage(result),
        () => active && setFailed(true),
      );
    return () => {
      active = false;
    };
  }, [data]);

  async function save() {
    if (!image?.file) return;
    setSharing(true);
    try {
      await navigator.share({ files: [image.file] });
      setDone("shared");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        downloadRef.current?.click();
    } finally {
      setSharing(false);
    }
  }

  function close() {
    dialogRef.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="match-card-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
      className="sheet m-0 mt-auto max-h-dvh w-full max-w-none bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      {data && (
        <div className="max-h-dvh overflow-y-auto overscroll-contain rounded-t-sheet bg-bg-elevated p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-label sm:max-h-[calc(100dvh-2rem)] sm:rounded-sheet">
          <div className="flex items-start justify-between gap-3">
            <h2
              id="match-card-title"
              className="pt-0.5 text-title-2 font-semibold"
            >
              {"kind" in data
                ? data.kind === "onca"
                  ? data.position === null
                    ? t.queueTitle
                    : t.oncaTitle
                  : t.colorsTitle
                : t.title}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label={t.close}
              className="group -mt-1.5 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-label-secondary transition hover:text-label"
            >
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-fill-strong transition group-hover:brightness-95 dark:group-hover:brightness-125">
                <X className="size-[1.125rem]" strokeWidth={2.5} aria-hidden />
              </span>
            </button>
          </div>
          <p className="mt-1 text-subhead text-label-secondary">
            {"kind" in data
              ? data.kind === "onca"
                ? data.position === null
                  ? t.queueDescription
                  : t.oncaDescription
                : t.colorsDescription
              : t.description}
          </p>

          <div className="mx-auto mt-5 flex aspect-[9/16] max-h-[52dvh] items-center justify-center overflow-hidden rounded-card bg-[#1d1b4e] shadow-raised">
            {image ? (
              <img
                src={image.url}
                alt={
                  "kind" in data
                    ? data.kind === "onca"
                      ? data.position === null
                        ? t.queueAlt(data.queue.length)
                        : t.oncaAlt(data.position)
                      : t.colorsAlt(data.color.name)
                    : t.alt(data.receiverName)
                }
                className="size-full object-contain animate-toast-in"
              />
            ) : failed ? (
              <p className="px-6 text-center text-subhead text-white/80">
                {t.failed}
              </p>
            ) : (
              <LoaderCircle
                className="size-7 animate-spin text-white/70"
                aria-hidden
              />
            )}
          </div>

          <div role="status" aria-live="polite" className="mt-4">
            {done ? (
              <div
                key={done}
                className="flex animate-toast-in items-start gap-3 rounded-field bg-success-soft p-3.5"
              >
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-white">
                  <Check className="size-4" strokeWidth={3} aria-hidden />
                </span>
                <div>
                  <p className="text-subhead font-semibold">
                    {done === "shared" ? t.sharedTitle : t.downloadedTitle}
                  </p>
                  <p className="text-footnote text-label-secondary">
                    {done === "shared" ? t.sharedText : t.downloadedText}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-center text-footnote text-label-tertiary">
                {t.hint}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            {image?.file ? (
              <Button
                block
                loading={sharing}
                onClick={save}
                icon={<ImageDown className="size-5" aria-hidden />}
              >
                {t.save}
              </Button>
            ) : (
              !image && (
                <Button
                  block
                  disabled
                  icon={<Download className="size-5" aria-hidden />}
                >
                  {t.download}
                </Button>
              )
            )}
            {image && (
              <a
                ref={downloadRef}
                href={image.url}
                download={image.fileName}
                onClick={() => setDone("downloaded")}
                className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-button px-5 text-headline font-semibold transition duration-200 ease-standard active:scale-[0.98] ${
                  image.file
                    ? "bg-accent-soft text-accent hover:bg-accent/15"
                    : "bg-accent text-white hover:bg-accent-hover"
                }`}
              >
                <Download className="size-5" aria-hidden />
                {t.download}
              </a>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}

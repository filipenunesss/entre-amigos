import { useEffect, useRef, useState } from 'react'
import { Download, ImageDown, LoaderCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'
import type { MatchCardData } from '@/lib/match-card'

const copy = defineCopy({
  pt: {
    title: 'Seu cartão do amigo secreto',
    description: 'Guarde no celular para não perder quem você tirou.',
    alt: (name: string) => `Cartão do amigo secreto: você tirou ${name}`,
    save: 'Salvar na galeria',
    download: 'Baixar imagem',
    hint: 'No celular, você também pode tocar e segurar a imagem para salvar na galeria.',
    close: 'Fechar',
    failed: 'Não foi possível gerar o cartão. Tente de novo.',
  },
  en: {
    title: 'Your secret santa card',
    description: "Keep it on your phone so you don't lose who you drew.",
    alt: (name: string) => `Secret santa card: you drew ${name}`,
    save: 'Save to photos',
    download: 'Download image',
    hint: 'On your phone, you can also tap and hold the image to save it to your gallery.',
    close: 'Close',
    failed: "Couldn't create the card. Please try again.",
  },
})

function shareableFile(url: string, fileName: string) {
  if (typeof navigator.canShare !== 'function') return null
  const binary = atob(url.slice(url.indexOf(',') + 1))
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  const file = new File([bytes], fileName, { type: 'image/png' })
  return navigator.canShare({ files: [file] }) ? file : null
}

interface MatchCardSheetProps {
  data: MatchCardData | null
  onClose: () => void
}

export function MatchCardSheet({ data, onClose }: MatchCardSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const downloadRef = useRef<HTMLAnchorElement>(null)
  const [image, setImage] = useState<{ url: string; fileName: string; file: File | null } | null>(null)
  const [sharing, setSharing] = useState(false)
  const [failed, setFailed] = useState(false)
  const t = useCopy(copy)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!data || !dialog) return
    if (!dialog.open) dialog.showModal()
    let active = true
    setImage(null)
    setFailed(false)
    import('@/lib/match-card')
      .then(async ({ renderMatchCard, matchCardFileName }) => {
        const url = await renderMatchCard(data)
        const fileName = matchCardFileName(data.groupName)
        return { url, fileName, file: shareableFile(url, fileName) }
      })
      .then(
        (result) => active && setImage(result),
        () => active && setFailed(true),
      )
    return () => {
      active = false
    }
  }, [data])

  async function save() {
    if (!image?.file) return
    setSharing(true)
    try {
      await navigator.share({ files: [image.file] })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) downloadRef.current?.click()
    } finally {
      setSharing(false)
    }
  }

  function close() {
    dialogRef.current?.close()
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="match-card-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close()
      }}
      className="sheet m-0 mt-auto max-h-dvh w-full max-w-none bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-sm sm:m-auto sm:max-w-md"
    >
      {data && (
        <div className="max-h-dvh overflow-y-auto overscroll-contain rounded-t-sheet bg-bg-elevated p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-label sm:max-h-[calc(100dvh-2rem)] sm:rounded-sheet">
          <div className="flex items-start justify-between gap-3">
            <h2 id="match-card-title" className="pt-0.5 text-title-2 font-semibold">
              {t.title}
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
          <p className="mt-1 text-subhead text-label-secondary">{t.description}</p>

          <div className="mx-auto mt-5 flex aspect-[9/16] max-h-[52dvh] items-center justify-center overflow-hidden rounded-card bg-[#1d1b4e] shadow-raised">
            {image ? (
              <img src={image.url} alt={t.alt(data.receiverName)} className="size-full object-contain animate-toast-in" />
            ) : failed ? (
              <p className="px-6 text-center text-subhead text-white/80">{t.failed}</p>
            ) : (
              <LoaderCircle className="size-7 animate-spin text-white/70" aria-hidden />
            )}
          </div>

          <p className="mt-4 text-center text-footnote text-label-tertiary">{t.hint}</p>

          <div className="mt-5 flex flex-col gap-2.5">
            {image?.file ? (
              <Button block loading={sharing} onClick={save} icon={<ImageDown className="size-5" aria-hidden />}>
                {t.save}
              </Button>
            ) : (
              !image && (
                <Button block disabled icon={<Download className="size-5" aria-hidden />}>
                  {t.download}
                </Button>
              )
            )}
            {image && (
              <a
                ref={downloadRef}
                href={image.url}
                download={image.fileName}
                className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-button px-5 text-headline font-semibold transition duration-200 ease-standard active:scale-[0.98] ${
                  image.file ? 'bg-accent-soft text-accent hover:bg-accent/15' : 'bg-accent text-white hover:bg-accent-hover'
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
  )
}

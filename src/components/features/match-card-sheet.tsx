import { useEffect, useRef, useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'
import type { MatchCardData } from '@/lib/match-card'

const copy = defineCopy({
  pt: {
    title: 'Seu cartão do amigo secreto',
    description: 'Guarde no celular para não perder quem você tirou. O QR code leva de volta à sua página.',
    alt: (name: string) => `Cartão do amigo secreto: você tirou ${name}`,
    download: 'Baixar imagem',
    hint: 'No celular, você também pode tocar e segurar a imagem para salvar na galeria.',
    close: 'Fechar',
    failed: 'Não foi possível gerar o cartão. Tente de novo.',
  },
  en: {
    title: 'Your secret santa card',
    description: "Keep it on your phone so you don't lose who you drew. The QR code takes you back to your page.",
    alt: (name: string) => `Secret santa card: you drew ${name}`,
    download: 'Download image',
    hint: 'On your phone, you can also tap and hold the image to save it to your gallery.',
    close: 'Close',
    failed: "Couldn't create the card. Please try again.",
  },
})

interface MatchCardSheetProps {
  data: MatchCardData | null
  onClose: () => void
}

export function MatchCardSheet({ data, onClose }: MatchCardSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [image, setImage] = useState<{ url: string; fileName: string } | null>(null)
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
      .then(async ({ renderMatchCard, matchCardFileName }) => ({
        url: await renderMatchCard(data),
        fileName: matchCardFileName(data.groupName),
      }))
      .then(
        (result) => active && setImage(result),
        () => active && setFailed(true),
      )
    return () => {
      active = false
    }
  }, [data])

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
        <div className="rounded-t-sheet bg-bg-elevated p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-label sm:rounded-sheet">
          <h2 id="match-card-title" className="text-title-2 font-semibold">
            {t.title}
          </h2>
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

          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close}>
              {t.close}
            </Button>
            {image ? (
              <a
                href={image.url}
                download={image.fileName}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white transition duration-200 ease-standard hover:bg-accent-hover active:scale-[0.98]"
              >
                <Download className="size-5" aria-hidden />
                {t.download}
              </a>
            ) : (
              <Button disabled icon={<Download className="size-5" aria-hidden />}>
                {t.download}
              </Button>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}

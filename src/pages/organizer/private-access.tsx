import { Copy, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFeedback } from '@/hooks/use-feedback'
import { links } from '@/lib/format'
import { useCopy } from '@/i18n/use-locale'
import { copy } from './copy'

export function PrivateAccess({ token }: { token: string }) {
  const t = useCopy(copy)
  const { toast } = useFeedback()

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(links.organizer(token))
      toast(t.panelCopied)
    } catch {
      window.prompt(t.copyPanelLink, links.organizer(token))
    }
  }

  return (
    <section className="rounded-card border border-dashed border-separator p-5 sm:p-6">
      <h2 className="inline-flex items-center gap-2 text-headline font-semibold">
        <Lock className="size-4 text-label-secondary" aria-hidden />
        {t.privateTitle}
      </h2>
      <p className="mt-2 text-subhead text-label-secondary">{t.panelLinkDescription}</p>
      <Button variant="secondary" onClick={copyLink} icon={<Copy className="size-5" aria-hidden />} className="mt-4" block>
        {t.copyPanelLink}
      </Button>
    </section>
  )
}

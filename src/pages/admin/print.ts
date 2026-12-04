import { todayBr } from './utils'

function slug(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function exportPdf(name: string, target?: HTMLElement | null) {
  const root = document.documentElement
  const { title } = document
  const theme = root.dataset.theme

  document.title = `entramigos-${slug(name)}-${todayBr()}`
  root.dataset.theme = 'light'
  if (target) {
    target.dataset.printTarget = ''
    document.body.dataset.print = ''
  }

  const restore = () => {
    window.removeEventListener('afterprint', restore)
    document.title = title
    if (theme) root.dataset.theme = theme
    else delete root.dataset.theme
    delete document.body.dataset.print
    if (target) delete target.dataset.printTarget
  }

  window.addEventListener('afterprint', restore)
  window.print()
}

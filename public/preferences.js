;(function () {
  var root = document.documentElement
  var theme = null
  var locale = null
  try {
    theme = localStorage.getItem('entre-amigos:theme')
    var legacyTheme = localStorage.getItem('entre-amigos:tema')
    if (theme === null && legacyTheme !== null) {
      localStorage.setItem('entre-amigos:theme', legacyTheme)
      localStorage.removeItem('entre-amigos:tema')
      theme = legacyTheme
    }
    locale = localStorage.getItem('entre-amigos:locale')
  } catch {}
  var dark = theme === 'dark'
  root.dataset.theme = dark ? 'dark' : 'light'
  root.lang = locale === 'en' ? 'en' : 'pt-BR'
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = dark ? '#000000' : '#ffffff'
})()

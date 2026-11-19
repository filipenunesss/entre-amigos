;(function () {
  var root = document.documentElement
  var theme = null
  var locale = null
  var renamed = [
    ['entre-amigos:groups', 'entramigos:groups'],
    ['entre-amigos:grupos', 'entramigos:groups'],
    ['entre-amigos:theme', 'entramigos:theme'],
    ['entre-amigos:tema', 'entramigos:theme'],
    ['entre-amigos:locale', 'entramigos:locale'],
  ]
  try {
    for (var i = 0; i < renamed.length; i++) {
      var value = localStorage.getItem(renamed[i][0])
      if (value === null) continue
      if (localStorage.getItem(renamed[i][1]) === null) localStorage.setItem(renamed[i][1], value)
      localStorage.removeItem(renamed[i][0])
    }
    theme = localStorage.getItem('entramigos:theme')
    locale = localStorage.getItem('entramigos:locale')
  } catch {}
  var dark = theme === 'dark'
  root.dataset.theme = dark ? 'dark' : 'light'
  root.lang = locale === 'en' ? 'en' : 'pt-BR'
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = dark ? '#000000' : '#ffffff'
})()

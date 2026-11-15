;(function () {
  var dark = false
  try {
    dark = localStorage.getItem('entre-amigos:tema') === 'dark'
  } catch {}
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = dark ? '#000000' : '#ffffff'
})()

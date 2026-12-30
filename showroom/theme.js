// Resolve the palette before first paint. A shared preview URL must not change preferences.
{
  let mode = new URLSearchParams(location.search).get('theme')
  if (!['dark', 'light'].includes(mode)) {
    try {
      mode = localStorage.getItem('hudger.theme')
    } catch {
      // Storage is optional.
    }
  }
  document.documentElement.dataset.theme = ['dark', 'light'].includes(mode)
    ? mode
    : matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
}

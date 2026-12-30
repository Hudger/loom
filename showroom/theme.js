// Resolve the palette before first paint. A shared preview URL must not change preferences.
{
  try {
    if (localStorage.getItem('hudger.kit.sidebar') === 'compact')
      document.documentElement.setAttribute('data-sidebar-compact', '')
  } catch { /* The full rail works without storage. */ }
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

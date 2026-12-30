try {
  if (localStorage.getItem('hudger.theme') === 'dark') document.documentElement.dataset.theme = 'dark'
} catch {
  /* Browsers can block storage. The toggle still works for this page. */
}

(function () {
  try {
    var theme = localStorage.getItem('forge-theme') || 'auto';
    var dark =
      theme === 'dark' ||
      (theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
  } catch (error) {
    // Sin localStorage, el tema sigue funcionando con la preferencia del sistema.
  }
})();

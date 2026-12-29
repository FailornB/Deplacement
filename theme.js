/* Thème clair ou sombre, posé avant le premier affichage pour éviter un éclair blanc. */
(() => {
  const nuit = matchMedia('(prefers-color-scheme: dark)');
  window.applyTheme = () => {
    let choix = ''; try { choix = localStorage.getItem('a-deux-theme') || ''; } catch {}
    const t = choix || (nuit.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#101726' : '#f4f6f9');
  };
  window.applyTheme(); nuit.addEventListener?.('change', window.applyTheme);
})();

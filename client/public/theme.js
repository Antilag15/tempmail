(function () {
  try {
    var saved = localStorage.getItem('tempmail.theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {
    /* storage unavailable: keep default light theme */
  }
})();

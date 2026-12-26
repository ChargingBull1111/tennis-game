// Is this a phone? If so, the page gets the class "phone". A plain script, window.PHONE. It runs before the page is drawn.
// The game plays upright or sideways, and the layout is the same as on any touch screen. The class only makes things fit a short screen, and saves memory.
(() => {
  /* the browser says what the device is, but never the exact model. A phone set to "Request Desktop Site" says it is a computer, so a small touch screen counts too. Tablets and laptops do not */
  const is = (n, s) => /iPhone|iPod|Windows Phone/.test(n.userAgent) || (/Android/.test(n.userAgent) && /Mobile/.test(n.userAgent)) || (n.maxTouchPoints > 1 && Math.min(s.width, s.height) <= 500);
  const on = is(navigator, screen); if (on) document.documentElement.classList.add('phone');
  window.PHONE = { on, is };
})();

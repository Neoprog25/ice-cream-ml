/* Plotly yordamchilari: mavzu ranglari CSS o'zgaruvchilaridan olinadi (light/dark). */
(function () {
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const C = {
    get series() { return [1, 2, 3, 4, 5, 6, 7, 8].map((i) => css('--s' + i)); },
    get ink() { return css('--ink'); }, get ink2() { return css('--ink-2'); }, get muted() { return css('--muted'); },
    get grid() { return css('--grid'); }, get surface() { return css('--surface'); }, get accent() { return css('--accent'); },
    get seqLo() { return css('--seq-lo'); }, get seqHi() { return css('--seq-hi'); }, get bg() { return css('--surface'); },
  };
  // Har bir model doim bitta rangda (rang entity'ga bog'liq, rank'ga emas)
  const MODEL_COLOR = { 'Linear Regression': 0, 'Polynomial Regression': 1, 'Decision Tree': 2, 'KNN': 3, 'Random Forest': 6 };
  const modelColor = (name) => C.series[MODEL_COLOR[name] ?? 7];

  function layout(extra = {}) {
    const ax = { gridcolor: C.grid, linecolor: C.grid, zerolinecolor: C.grid, tickfont: { color: C.muted, size: 11 }, title: { font: { color: C.ink2, size: 12 } }, automargin: true };
    const base = {
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Nunito, system-ui, sans-serif', color: C.ink2, size: 12 },
      margin: { l: 50, r: 16, t: 10, b: 44 },
      xaxis: { ...ax }, yaxis: { ...ax },
      legend: { orientation: 'h', y: -0.2, font: { color: C.ink2 } },
      hoverlabel: { bgcolor: C.surface, bordercolor: C.grid, font: { color: C.ink, family: 'Nunito, system-ui' } },
      bargap: 0.25,
    };
    const merged = { ...base, ...extra };
    merged.xaxis = { ...ax, ...(extra.xaxis || {}) };
    merged.yaxis = { ...ax, ...(extra.yaxis || {}) };
    if (extra.xaxis && extra.xaxis.title && typeof extra.xaxis.title === 'string') merged.xaxis.title = { text: extra.xaxis.title, font: { color: C.ink2, size: 12 } };
    if (extra.yaxis && extra.yaxis.title && typeof extra.yaxis.title === 'string') merged.yaxis.title = { text: extra.yaxis.title, font: { color: C.ink2, size: 12 } };
    return merged;
  }
  const config = { displayModeBar: false, responsive: true };
  function plot(el, traces, lay, anim) {
    if (typeof el === 'string') el = document.getElementById(el);
    if (!el) return;
    if (anim && el.data) return Plotly.animate(el, { data: traces, layout: layout(lay) }, { transition: { duration: 600, easing: 'cubic-in-out' }, frame: { duration: 600, redraw: true } });
    return Plotly.react(el, traces, layout(lay), config);
  }
  function hist(arr, bins = 40) {
    let lo = Infinity, hi = -Infinity; for (const v of arr) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const w = (hi - lo) / bins || 1; const c = new Array(bins).fill(0);
    for (const v of arr) c[Math.min(bins - 1, Math.floor((v - lo) / w))]++;
    return { x: c.map((_, i) => lo + w * (i + 0.5)), y: c, w };
  }
  function corr(a, b) {
    const n = a.length; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i] / n; mb += b[i] / n; }
    let s = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { const x = a[i] - ma, y = b[i] - mb; s += x * y; sa += x * x; sb += y * y; }
    return s / Math.sqrt(sa * sb || 1);
  }
  window.Charts = { C, plot, layout, hist, corr, modelColor, css };
})();

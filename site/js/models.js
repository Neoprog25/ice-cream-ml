/* Modellar bo'limlari: Regression, Classification, Cross-Validation, Grid/Random Search, Natijalar, Bashorat */
(function () {
  'use strict';
  const { $, $$, fmt, esc } = App;
  const { plot, C, modelColor, hist } = Charts;
  const REG = ['Linear Regression', 'Polynomial Regression', 'Decision Tree', 'KNN', 'Random Forest'];
  const CLS = ['Decision Tree', 'KNN', 'Random Forest'];
  const LEVELS = ['Low', 'Medium', 'High'];
  const FEATS = ['Temperature', 'Humidity', 'Is_Weekend', 'Rain_Code'];
  const SK_REG = { 'Linear Regression': 'Linear Regression', 'Polynomial Regression': 'Polynomial Regression (deg 3)', 'Decision Tree': 'Decision Tree', 'KNN': 'KNN', 'Random Forest': 'Random Forest' };
  const R = { reg: null, cls: null, regV: -1, clsV: -1, busy: {} };
  App.results = R;
  const val = (id) => +$('#' + id).value;
  const short = (n) => n.replace(' Regression', '').replace('Polynomial', 'Poly');
  const emoji = { 'Linear Regression': '📏', 'Polynomial Regression': '〰️', 'Decision Tree': '🌳', 'KNN': '👥', 'Random Forest': '🌲' };

  // ============ REGRESSION ============
  App.bindRange('regTest', (v) => v + '%'); App.bindRange('regDeg'); App.bindRange('regK'); App.bindRange('regDepth'); App.bindRange('regTrees');
  $('#regSeed').oninput = () => ($('#regSeedOut').textContent = $('#regSeed').value);
  $('#regSeedRnd').onclick = () => { $('#regSeed').value = Math.floor(Math.random() * 1000); $('#regSeed').oninput(); runReg(); };

  function regCards() {
    $('#regCards').innerHTML = REG.map((m) => `<div class="card model-card" data-m="${m}"><h3>${emoji[m]} ${short(m)}</h3><div class="status">Kutilmoqda</div><div class="bar"><i></i></div>
      <div class="metric-row"><div>MAE <b data-k="MAE">—</b></div><div>RMSE <b data-k="RMSE">—</b></div><div>MSE <b data-k="MSE">—</b></div><div>R² <b data-k="R2">—</b></div></div><div class="small muted mt" data-k="time"></div></div>`).join('');
  }
  function setCard(root, m, st, frac, res, keys) {
    const card = $(`.model-card[data-m="${m}"]`, root); if (!card) return;
    card.className = 'card model-card ' + st;
    $('.status', card).innerHTML = st === 'training' ? '<span class="spinner"></span> O\'qitilmoqda…' : st === 'done' ? '✔ Tayyor' : 'Kutilmoqda';
    gsap.to($('.bar i', card), { width: (st === 'done' ? 100 : (frac || 0.15) * 90) + '%', duration: 0.4 });
    if (res) {
      keys.forEach(([k, d, mul]) => { const el = $(`[data-k="${k}"]`, card); if (el) App.count(el, res[k] * (mul || 1), d, 0); });
      $('[data-k="time"]', card).textContent = `⏱ ${fmt(res.fitMs)} ms`;
      gsap.fromTo(card, { scale: 0.97 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' });
    }
  }
  async function runReg() {
    if (R.busy.reg) return R.busy.reg;
    if (!$('#regCards .model-card')) regCards();
    REG.forEach((m) => setCard($('#regCards'), m, ''));
    $('#regRun').disabled = true;
    const p = { rows: Store.plain(), testSize: val('regTest') / 100, degree: val('regDeg'), k: val('regK'), depth: val('regDepth'), trees: val('regTrees'), seed: val('regSeed') };
    R.busy.reg = Store.run('regression', p, (d) => { if (REG.includes(d.model)) setCard($('#regCards'), d.model, d.status, d.frac, d.result, [['MAE', 1], ['RMSE', 1], ['MSE', 0], ['R2', 3]]); })
      .then((res) => { R.reg = res; R.regV = Store.version; R.regParams = p; drawReg(); return res; })
      .catch((e) => App.toast(e.message, true))
      .finally(() => { $('#regRun').disabled = false; R.busy.reg = null; });
    return R.busy.reg;
  }
  $('#regRun').onclick = runReg;
  let regMetric = 'RMSE';
  $('#regMetricSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $$('#regMetricSeg button').forEach((x) => x.classList.toggle('on', x === b)); regMetric = b.dataset.m; drawRegBars(); };
  function drawRegBars() {
    const r = R.reg; if (!r) return;
    const names = REG.filter((m) => r.models[m]);
    plot('regBars', [{ type: 'bar', x: names.map(short), y: names.map((m) => r.models[m][regMetric]), marker: { color: names.map(modelColor) }, text: names.map((m) => fmt(r.models[m][regMetric], regMetric === 'R2' ? 3 : 1)), textposition: 'outside', cliponaxis: false, hovertemplate: '%{x}: %{y:.3f}<extra></extra>' }],
      { yaxis: { title: regMetric + (regMetric === 'R2' ? ' (ko\'proq = yaxshi)' : ' (kamroq = yaxshi)') }, margin: { l: 56, r: 10, t: 24, b: 44 } }, true);
  }
  function drawReg() {
    const r = R.reg; if (!r) return;
    const names = REG.filter((m) => r.models[m]);
    plot('regCurve', [
      { type: 'scattergl', mode: 'markers', name: 'Haqiqiy kunlar', x: r.scatter.map((d) => d[0]), y: r.scatter.map((d) => d[1]), marker: { size: 4, color: C.muted, opacity: 0.35 }, hovertemplate: '%{x:.1f}°C → $%{y:.0f}<extra>kun</extra>' },
      ...names.map((m) => ({ type: 'scatter', mode: 'lines', name: m === 'Polynomial Regression' ? `Poly (deg ${R.regParams.degree})` : short(m), x: r.grid, y: r.models[m].curve, line: { width: m === 'Polynomial Regression' ? 3 : 2, color: modelColor(m), shape: 'linear' }, hovertemplate: `${short(m)}: %{x}°C → $%{y:.0f}<extra></extra>` })),
    ], { xaxis: { title: 'Temperature, °C' }, yaxis: { title: 'Sales_Revenue, $' }, legend: { orientation: 'h', y: -0.18 } });
    drawRegBars();
    const sel = $('#regPvaModel');
    if (!sel.options.length) { REG.forEach((m) => sel.add(new Option(m, m))); sel.value = 'Polynomial Regression'; sel.onchange = drawPva; }
    drawPva();
    plot('regPoly', [
      { type: 'scatter', mode: 'lines+markers', name: 'Train RMSE', x: r.polyCurve.map((d) => d.degree), y: r.polyCurve.map((d) => d.train), line: { color: C.series[0], width: 2 }, marker: { size: 9 } },
      { type: 'scatter', mode: 'lines+markers', name: 'Test RMSE', x: r.polyCurve.map((d) => d.degree), y: r.polyCurve.map((d) => d.test), line: { color: C.series[1], width: 2 }, marker: { size: 9 }, text: r.polyCurve.map((d) => d.features + ' ta feature'), hovertemplate: 'degree %{x}: %{y:.1f}<br>%{text}<extra>Test</extra>' },
    ], { xaxis: { title: 'Polynomial degree', dtick: 1 }, yaxis: { title: 'RMSE, $' } });
    const lin = r.coef;
    $('#regCurveSub').innerHTML = `Harorat o'zgarganda har bir model qancha tushum bashorat qiladi (namlik ≈ ${fmt(r.hMed)}%, ish kuni, yomg'irsiz). Linear Regression formulasi: <code>ŷ = ${fmt(lin.intercept, 1)} ${lin.coef.map((c, i) => (c >= 0 ? '+ ' : '− ') + fmt(Math.abs(c), 2) + '·' + lin.features[i]).join(' ')}</code>. To'g'ri chiziq U shaklidagi bog'liqlikni ushlay olmaydi.`;
    $('#regSk').innerHTML = `<tr><th>Model</th><th class="num">sklearn MAE</th><th class="num">JS MAE</th><th class="num">sklearn RMSE</th><th class="num">JS RMSE</th><th class="num">sklearn R²</th><th class="num">JS R²</th></tr>` +
      REG.map((m) => { const s = Store.report.sklearn.regression[SK_REG[m]], j = r.models[m]; return `<tr><td><b>${m}</b></td><td class="num">${fmt(s.MAE, 2)}</td><td class="num">${fmt(j.MAE, 2)}</td><td class="num">${fmt(s.RMSE, 2)}</td><td class="num">${fmt(j.RMSE, 2)}</td><td class="num">${fmt(s.R2, 3)}</td><td class="num">${fmt(j.R2, 3)}</td></tr>`; }).join('');
    $('#regPolyAnim').value = R.regParams.degree; $('#regPolyAnimOut').textContent = R.regParams.degree;
  }
  function drawPva() {
    const r = R.reg, m = $('#regPvaModel').value, s = r.models[m].sample;
    const lo = Math.min(...s.map((d) => d[0])), hi = Math.max(...s.map((d) => d[0]));
    plot('regPva', [
      { type: 'scattergl', mode: 'markers', name: m, x: s.map((d) => d[0]), y: s.map((d) => d[1]), marker: { size: 6, color: modelColor(m), opacity: 0.6, line: { width: 1, color: C.surface } }, hovertemplate: 'haqiqiy $%{x:.0f}<br>bashorat $%{y:.0f}<extra></extra>' },
      { type: 'scatter', mode: 'lines', name: 'Ideal (y = ŷ)', x: [lo, hi], y: [lo, hi], line: { color: C.ink2, dash: 'dash', width: 1.5 }, hoverinfo: 'skip' },
    ], { xaxis: { title: 'Haqiqiy, $' }, yaxis: { title: 'Bashorat, $' }, showlegend: false });
    const h = hist(r.models[m].residuals, 50);
    plot('regRes', [{ type: 'bar', x: h.x, y: h.y, width: h.w * 0.9, marker: { color: modelColor(m) }, hovertemplate: 'xato ≈ $%{x:.0f}: %{y} kun<extra></extra>' }], { xaxis: { title: `Residual, $ (${m})` }, yaxis: { title: 'Kunlar' }, shapes: [{ type: 'line', x0: 0, x1: 0, y0: 0, y1: 1, yref: 'paper', line: { color: C.ink2, dash: 'dot' } }] });
  }
  $('#regPolyAnim').oninput = () => {
    const d = val('regPolyAnim'); $('#regPolyAnimOut').textContent = d;
    const r = R.reg; if (!r) return;
    const el = $('#regCurve'), idx = 2; // Poly trace index (scatter=0, Linear=1, Poly=2)
    const pc = r.polyCurve[d - 1];
    Plotly.animate(el, { data: [{ y: pc.curve, name: `Poly (deg ${d})` }], traces: [idx] }, { transition: { duration: 500, easing: 'cubic-in-out' }, frame: { duration: 500, redraw: false } });
    Plotly.restyle('regPoly', { 'marker.size': [r.polyCurve.map((x) => (x.degree === d ? 16 : 9)), r.polyCurve.map((x) => (x.degree === d ? 16 : 9))] });
  };
  App.pages.regression = () => {
    if (!$('#regCards .model-card')) regCards();
    if (!R.reg || R.regV !== Store.version) runReg(); else drawReg();
  };

  // ============ CLASSIFICATION ============
  App.bindRange('clsK'); App.bindRange('clsDepth'); App.bindRange('clsTrees');
  $('#clsSeed').oninput = () => ($('#clsSeedOut').textContent = $('#clsSeed').value);
  $('#clsSeedRnd').onclick = () => { $('#clsSeed').value = Math.floor(Math.random() * 1000); $('#clsSeed').oninput(); runCls(); };
  let cmModel = 'Random Forest';
  function clsCards() {
    $('#clsCards').innerHTML = CLS.map((m) => `<div class="card model-card" data-m="${m}"><h3>${emoji[m]} ${m}</h3><div class="status">Kutilmoqda</div><div class="bar"><i></i></div>
      <div class="metric-row"><div>Accuracy <b data-k="Accuracy">—</b></div><div>Precision <b data-k="Precision">—</b></div><div>Recall <b data-k="Recall">—</b></div><div>F1 <b data-k="F1">—</b></div></div><div class="small muted mt" data-k="time"></div></div>`).join('');
    $('#clsCmSeg').innerHTML = CLS.map((m) => `<button data-m="${m}" class="${m === cmModel ? 'on' : ''}">${m === 'Random Forest' ? 'RF' : m === 'Decision Tree' ? 'Tree' : m}</button>`).join('');
  }
  async function runCls() {
    if (R.busy.cls) return R.busy.cls;
    if (!$('#clsCards .model-card')) clsCards();
    CLS.forEach((m) => setCard($('#clsCards'), m, ''));
    $('#clsRun').disabled = true;
    const p = { rows: Store.plain(), testSize: 0.2, k: val('clsK'), depth: val('clsDepth'), trees: val('clsTrees'), seed: val('clsSeed') };
    const keys = [['Accuracy', 1, 100], ['Precision', 1, 100], ['Recall', 1, 100], ['F1', 1, 100]];
    R.busy.cls = Store.run('classification', p, (d) => { if (CLS.includes(d.model)) setCard($('#clsCards'), d.model, d.status, d.frac, d.result, keys); })
      .then((res) => { R.cls = res; R.clsV = Store.version; drawCls(); return res; })
      .catch((e) => App.toast(e.message, true))
      .finally(() => { $('#clsRun').disabled = false; R.busy.cls = null; });
    return R.busy.cls;
  }
  $('#clsRun').onclick = runCls;
  $('#clsCmSeg').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; cmModel = b.dataset.m; $$('#clsCmSeg button').forEach((x) => x.classList.toggle('on', x === b)); drawCm(); };
  function mix(a, b, t) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
  function drawCm() {
    const r = R.cls; if (!r) return;
    const res = r.models[cmModel], cm = res.confusion, max = Math.max(...cm.flat());
    const lo = C.seqLo, hi = C.seqHi;
    let html = `<div class="cm" style="grid-template-columns: 80px repeat(3, 1fr)"><div class="lab"></div>${LEVELS.map((l) => `<div class="lab">Bashorat: ${l}</div>`).join('')}`;
    cm.forEach((row, i) => { html += `<div class="lab">Haqiqiy: ${LEVELS[i]}</div>` + row.map((v, j) => { const t = v / max; return `<div class="cell" style="background:${mix(lo, hi, Math.sqrt(t))};color:${t > 0.35 ? '#fff' : C.ink}" data-v="${v}" title="Haqiqiy ${LEVELS[i]}, bashorat ${LEVELS[j]}: ${v}">0</div>`; }).join(''); });
    $('#clsCm').innerHTML = html + '</div>';
    $$('#clsCm .cell').forEach((el, i) => { gsap.from(el, { scale: 0.3, opacity: 0, duration: 0.45, delay: i * 0.06, ease: 'back.out(2)' }); App.count(el, +el.dataset.v, 0, 0); });
    $('#clsCmExplain').innerHTML = res.perClass.map((c) => `<div><span class="level-pill level-${c.label}">${c.label}</span> TP=${c.tp}, FP=${c.fp}, FN=${c.fn} → Precision ${fmt(c.precision * 100, 1)}%, Recall ${fmt(c.recall * 100, 1)}%, F1 ${fmt(c.f1 * 100, 1)}%</div>`).join('');
  }
  function drawTree(tree) {
    const W = 1000, levelH = 105, nodes = [], links = [];
    let leafX = 0; const leaves = []; (function count(n) { if (!n.children) leaves.push(n); else n.children.forEach(count); })(tree);
    const step = W / leaves.length;
    (function place(n, d) {
      if (!n.children) { n.x = step * (leafX++ + 0.5); } else { n.children.forEach((c) => place(c, d + 1)); n.x = (n.children[0].x + n.children[1].x) / 2; }
      n.y = 30 + d * levelH; nodes.push(n);
      if (n.children) n.children.forEach((c, i) => links.push([n, c, i]));
    })(tree, 0);
    const colors = { Low: C.series[0], Medium: C.series[3], High: C.series[7] };
    const bw = Math.min(150, step - 8);
    const svg = `<svg viewBox="0 0 ${W} ${30 + 4 * levelH}" role="img" aria-label="Decision tree">
      ${links.map(([a, b, i]) => `<path d="M${a.x},${a.y + 22} C${a.x},${a.y + 60} ${b.x},${b.y - 40} ${b.x},${b.y - 22}" fill="none" stroke="${C.muted}" stroke-width="1.5" class="tl"/><text x="${(a.x + b.x) / 2 + (i ? 8 : -8)}" y="${(a.y + b.y) / 2}" text-anchor="${i ? 'start' : 'end'}" font-size="11" fill="${C.muted}">${i ? 'yo\'q' : 'ha'}</text>`).join('')}
      ${nodes.map((n) => { const tot = n.value.reduce((a, b) => a + b, 0); const maj = n.value.indexOf(Math.max(...n.value)); const lbl = n.children ? `${FEATS[n.f]} ≤ ${fmt(n.t, 1)}` : (n.truncated ? '… ' : '') + LEVELS[maj];
        let x0 = n.x - bw / 2; const bars = n.value.map((v, i) => { const w = (v / tot) * bw; const s = `<rect x="${x0}" y="${n.y + 12}" width="${w}" height="6" fill="${colors[LEVELS[i]]}"/>`; x0 += w; return s; }).join('');
        return `<g class="tn"><rect x="${n.x - bw / 2}" y="${n.y - 22}" width="${bw}" height="42" rx="9" fill="${C.surface}" stroke="${n.children ? C.muted : colors[LEVELS[maj]]}" stroke-width="${n.children ? 1 : 2.5}"/>
          <text x="${n.x}" y="${n.y - 5}" text-anchor="middle" font-size="${bw < 110 ? 10 : 12}" font-weight="800" fill="${C.ink}">${esc(lbl)}</text><text x="${n.x}" y="${n.y + 8}" text-anchor="middle" font-size="10" fill="${C.muted}">n=${fmt(n.n)}</text>${bars}</g>`; }).join('')}
    </svg>`;
    $('#clsTree').innerHTML = svg + `<div class="legend mt">${LEVELS.map((l) => `<span><i style="background:${colors[l]}"></i>${l}</span>`).join('')}<span class="muted">· chiziqcha = tugundagi sinflar ulushi</span></div>`;
    gsap.from('#clsTree .tn', { opacity: 0, y: -10, stagger: 0.05, duration: 0.3 });
    gsap.from('#clsTree .tl', { opacity: 0, duration: 0.6, delay: 0.3 });
  }
  function drawCls() {
    const r = R.cls; if (!r) return;
    $('#clsIntro').innerHTML = `Tushum 3 ta teng guruhga bo'linadi (tertillar): <span class="level-pill level-Low">Low ≤ $${fmt(r.cuts[0])}</span> <span class="level-pill level-Medium">Medium</span> <span class="level-pill level-High">High &gt; $${fmt(r.cuts[1])}</span>. Model ob-havoga qarab kun qaysi guruhga tushishini aytadi. Train: ${fmt(r.n.train)}, test: ${fmt(r.n.test)}.`;
    drawCm();
    const mets = ['Accuracy', 'Precision', 'Recall', 'F1'];
    plot('clsBars', CLS.map((m) => ({ type: 'bar', name: m, x: mets, y: mets.map((k) => r.models[m][k] * 100), marker: { color: modelColor(m) }, hovertemplate: `${m} · %{x}: %{y:.1f}%<extra></extra>` })),
      { barmode: 'group', yaxis: { title: '%', range: [Math.max(0, Math.min(...CLS.flatMap((m) => mets.map((k) => r.models[m][k] * 100))) - 8), 100] }, bargroupgap: 0.08 });
    const best = r.kCurve.reduce((a, b) => (b.acc > a.acc ? b : a));
    plot('clsKChart', [{ type: 'scatter', mode: 'lines+markers', name: 'Accuracy', x: r.kCurve.map((d) => d.k), y: r.kCurve.map((d) => d.acc * 100), line: { color: modelColor('KNN'), width: 2 }, marker: { size: 6 }, hovertemplate: 'k=%{x}: %{y:.1f}%<extra></extra>' }],
      { xaxis: { title: 'k (qo\'shnilar soni)' }, yaxis: { title: 'Accuracy, %' }, annotations: [{ x: best.k, y: best.acc * 100, text: `eng yaxshi k=${best.k}`, showarrow: true, arrowhead: 0, ay: -30, font: { color: C.ink } }] });
    plot('clsImp', ['Decision Tree', 'Random Forest'].map((m) => ({ type: 'bar', orientation: 'h', name: m, y: FEATS, x: r.importance[m].map((v) => v * 100), marker: { color: modelColor(m) }, hovertemplate: `${m} · %{y}: %{x:.1f}%<extra></extra>` })), { barmode: 'group', xaxis: { title: 'Muhimlik, %' }, margin: { l: 100, r: 10, t: 10, b: 44 } });
    $('#clsTreeSub').textContent = `To'liq daraxt chuqurligi: ${r.treeDepth}. Bu yerda yuqori 3 daraja ko'rsatilgan. Har bir tugun savol beradi: “ha” bo'lsa chapga, “yo'q” bo'lsa o'ngga.`;
    drawTree(r.tree);
    $('#clsSk').innerHTML = `<tr><th>Model</th>${['Accuracy', 'Precision', 'Recall', 'F1'].map((k) => `<th class="num">sklearn ${k}</th><th class="num">JS ${k}</th>`).join('')}</tr>` +
      CLS.map((m) => { const s = Store.report.sklearn.classification[m], j = r.models[m]; return `<tr><td><b>${m}</b></td>${['Accuracy', 'Precision', 'Recall', 'F1'].map((k) => `<td class="num">${fmt(s[k] * 100, 1)}%</td><td class="num">${fmt(j[k] * 100, 1)}%</td>`).join('')}</tr>`; }).join('');
  }
  App.pages.classification = () => {
    if (!$('#clsCards .model-card')) clsCards();
    if (!R.cls || R.clsV !== Store.version) runCls(); else drawCls();
  };

  // ============ CROSS-VALIDATION ============
  App.bindRange('cvK'); App.bindRange('cvSample', (v) => fmt(+v));
  $('#cvSeed').oninput = () => ($('#cvSeedOut').textContent = $('#cvSeed').value);
  $('#cvSeedRnd').onclick = () => { $('#cvSeed').value = Math.floor(Math.random() * 1000); $('#cvSeed').oninput(); runCv(); };
  let cvBusy = false;
  async function runCv() {
    if (cvBusy) return; cvBusy = true; $('#cvRun').disabled = true;
    const [task, model] = $('#cvModel').value.split('|'), K = val('cvK');
    const metric = task === 'cls' ? 'Accuracy' : 'RMSE';
    const scores = [];
    $('#cvSummary').innerHTML = '';
    const draw = () => plot('cvChart', [{ type: 'bar', x: scores.map((_, i) => 'Fold ' + (i + 1)), y: scores.map((s) => (task === 'cls' ? s * 100 : s)), marker: { color: modelColor(model) }, text: scores.map((s) => (task === 'cls' ? fmt(s * 100, 1) + '%' : '$' + fmt(s, 1))), textposition: 'outside', cliponaxis: false, hovertemplate: '%{x}: %{y:.2f}<extra></extra>' }],
      { yaxis: { title: task === 'cls' ? 'Accuracy, %' : 'RMSE, $', range: task === 'cls' ? [Math.max(0, Math.min(...scores.map((s) => s * 100), 100) - 6), 100] : undefined }, xaxis: { range: [-0.5, K - 0.5] }, margin: { l: 56, r: 10, t: 24, b: 40 },
        shapes: scores.length === K ? [{ type: 'line', x0: -0.5, x1: K - 0.5, y0: mean() * (task === 'cls' ? 100 : 1), y1: mean() * (task === 'cls' ? 100 : 1), line: { color: C.ink, dash: 'dash', width: 2 } }] : [] });
    const mean = () => scores.reduce((a, b) => a + b, 0) / scores.length;
    draw();
    try {
      const res = await Store.run('cv', { rows: Store.plain(), task, model, k: K, sample: Math.min(val('cvSample'), Store.rows.length), seed: val('cvSeed'), params: { k: 15, depth: 8, degree: 3, trees: 20 } }, (d) => {
        if (d.status === 'folds') {
          $('#cvFolds').innerHTML = d.sizes.map((s, i) => `<div class="fold-row" data-f="${i}"><div class="small"><b>Fold ${i + 1}</b></div><div class="fold-blocks">${d.sizes.map((_, j) => `<i class="${j === i ? 'test' : ''}" style="opacity:.25"></i>`).join('')}</div><div class="score">…</div></div>`).join('') + `<div class="legend mt"><span><i style="background:var(--accent)"></i>Test bo'lagi</span><span><i style="background:color-mix(in srgb, var(--s1) 30%, transparent)"></i>Train bo'laklari</span><span class="muted">Har bo'lakda ~${fmt(d.sizes[0])} qator</span></div>`;
          gsap.from('#cvFolds .fold-row', { x: -20, opacity: 0, stagger: 0.06 });
        }
        if (d.status === 'fold-start') { const row = $(`#cvFolds .fold-row[data-f="${d.fold}"]`); gsap.to($$('i', row), { opacity: 1, stagger: 0.04, duration: 0.25 }); $('.score', row).innerHTML = '<span class="spinner"></span>'; }
        if (d.status === 'fold-done') { scores.push(d.score); const row = $(`#cvFolds .fold-row[data-f="${d.fold}"]`); $('.score', row).textContent = task === 'cls' ? fmt(d.score * 100, 2) + '%' : '$' + fmt(d.score, 1); gsap.fromTo($('.score', row), { scale: 1.6, color: Charts.css('--accent') }, { scale: 1, color: Charts.css('--ink'), duration: 0.6 }); draw(); }
      });
      const m = task === 'cls' ? 100 : 1, u = task === 'cls' ? '%' : '$';
      $('#cvSummary').innerHTML = `<div class="kpi"><span class="label">O'rtacha ${res.metric}</span><span class="value">${u === '$' ? '$' : ''}${fmt(res.mean * m, 2)}${u === '%' ? '%' : ''}</span><span class="delta">± ${fmt(res.std * m, 2)} (standart og'ish)</span></div><p class="small" style="max-width:340px">Fold'lar orasidagi farq kichik bo'lsa, model barqaror. Bitta train/test bo'linishi “omadli” yoki “omadsiz” bo'lishi mumkin. CV esa buni o'rtachalab beradi.</p>`;
      gsap.from('#cvSummary > *', { y: 10, opacity: 0, stagger: 0.1 });
    } catch (e) { App.toast(e.message, true); }
    cvBusy = false; $('#cvRun').disabled = false;
  }
  $('#cvRun').onclick = runCv;
  App.pages.cv = () => {
    const cv = Store.report.sklearn.cv;
    $('#cvSk').innerHTML = `<tr><th>Model</th>${[1, 2, 3, 4, 5].map((i) => `<th class="num">Fold ${i}</th>`).join('')}<th class="num">O'rtacha</th><th class="num">± std</th></tr>` +
      Object.entries(cv).map(([k, v]) => { const isR = k.includes('RMSE'); const f = (x) => (isR ? '$' + fmt(x, 1) : fmt(x * 100, 2) + '%'); return `<tr><td><b>${k.includes('RMSE') ? k : k + ' · Accuracy'}</b></td>${v.folds.map((x) => `<td class="num">${f(x)}</td>`).join('')}<td class="num"><b>${f(v.mean)}</b></td><td class="num">${isR ? fmt(v.std, 2) : fmt(v.std * 100, 2)}</td></tr>`; }).join('');
    if (!$('#cvFolds').innerHTML) runCv();
  };

  // ============ GRID / RANDOM SEARCH ============
  App.bindRange('tuneIter'); App.bindRange('tuneFolds'); App.bindRange('tuneSample', (v) => fmt(+v));
  $('#tuneSeed').oninput = () => ($('#tuneSeedOut').textContent = $('#tuneSeed').value);
  $('#tuneSeedRnd').onclick = () => { $('#tuneSeed').value = Math.floor(Math.random() * 1000); $('#tuneSeed').oninput(); runTune(); };
  const DEPTHS = [2, 4, 6, 8, 10, 12], LEAVES = [1, 5, 10, 20, 35, 50];
  function hpMap(id) {
    $('#' + id).style.gridTemplateColumns = `70px repeat(${LEAVES.length}, 1fr)`;
    $('#' + id).innerHTML = `<div class="h small">depth \\ leaf</div>${LEAVES.map((l) => `<div class="h">${l}</div>`).join('')}` + DEPTHS.map((d) => `<div class="h">${d}</div>${LEAVES.map((l) => `<div class="c" data-k="${d}_${l}"></div>`).join('')}`).join('');
  }
  let tuneBusy = false;
  async function runTune() {
    if (tuneBusy) return; tuneBusy = true; $('#tuneRun').disabled = true;
    hpMap('gridMap'); hpMap('randMap');
    $('#gridSub').textContent = `${DEPTHS.length} × ${LEAVES.length} = ${DEPTHS.length * LEAVES.length} kombinatsiya × ${val('tuneFolds')} fold = ${DEPTHS.length * LEAVES.length * val('tuneFolds')} ta fit`;
    $('#randSub').textContent = `Tasodifiy ${val('tuneIter')} ta kombinatsiya × ${val('tuneFolds')} fold = ${val('tuneIter') * val('tuneFolds')} ta fit`;
    ['grid', 'rand'].forEach((k) => { $('#' + k + 'Bar').style.width = '0'; $('#' + k + 'Stats').innerHTML = ''; });
    const curves = { grid: [], random: [] }; let lo = 1, hi = 0;
    const draw = () => plot('tuneChart', [['grid', 'GridSearchCV', 0], ['random', 'RandomizedSearchCV', 1]].map(([k, n, ci]) => ({ type: 'scatter', mode: 'lines+markers', name: n, x: curves[k].map((d) => d.fits), y: curves[k].map((d) => d.best * 100), line: { color: C.series[ci], width: 2, shape: 'hv' }, marker: { size: 6 }, hovertemplate: `${n}<br>%{x} ta fit: eng yaxshi %{y:.2f}%<extra></extra>` })),
      { xaxis: { title: 'Bajarilgan fitlar soni (≈ vaqt)' }, yaxis: { title: 'Hozirgacha eng yaxshi CV accuracy, %' } });
    const folds = val('tuneFolds');
    try {
      const res = await Store.run('search', { rows: Store.plain(), sample: Math.min(val('tuneSample'), Store.rows.length), folds, nIter: val('tuneIter'), seed: val('tuneSeed'), depths: DEPTHS, leaves: LEAVES }, (d) => {
        const map = d.kind === 'grid' ? '#gridMap' : '#randMap';
        lo = Math.min(lo, d.score); hi = Math.max(hi, d.score);
        const cell = $(`${map} .c[data-k="${d.params.max_depth}_${d.params.min_samples_leaf}"]`);
        const t = hi > lo ? (d.score - lo) / (hi - lo) : 1;
        cell.style.background = mix(C.seqLo, C.seqHi, 0.15 + 0.85 * t); cell.style.color = t > 0.4 ? '#fff' : C.ink; cell.textContent = fmt(d.score * 100, 1);
        gsap.fromTo(cell, { scale: 1.35 }, { scale: 1, duration: 0.35 });
        $$(`${map} .c.best`).forEach((c) => c.classList.remove('best'));
        $(`${map} .c[data-k="${d.best.max_depth}_${d.best.min_samples_leaf}"]`).classList.add('best');
        $((d.kind === 'grid' ? '#grid' : '#rand') + 'Bar').style.width = ((d.i + 1) / d.total) * 100 + '%';
        curves[d.kind].push({ fits: (d.i + 1) * folds, best: d.best.score }); draw();
      });
      const stats = (r) => `<div>Fitlar <b>${r.fits}</b></div><div>Vaqt <b>${fmt(r.seconds, 2)} s</b></div><div>max_depth <b>${r.best.max_depth}</b></div><div>min_samples_leaf <b>${r.best.min_samples_leaf}</b></div><div>CV accuracy <b>${fmt(r.best.score * 100, 2)}%</b></div><div>Test accuracy <b>${fmt(r.test * 100, 2)}%</b></div>`;
      $('#gridStats').innerHTML = stats(res.grid); $('#randStats').innerHTML = stats(res.random);
      gsap.from('#gridStats div, #randStats div', { opacity: 0, y: 8, stagger: 0.04 });
      const speed = res.grid.seconds / res.random.seconds;
      App.toast(`🎛 Random Search ${fmt(speed, 1)}× tezroq, farq ${fmt((res.grid.best.score - res.random.best.score) * 100, 2)} foiz punkt`);
    } catch (e) { App.toast(e.message, true); }
    tuneBusy = false; $('#tuneRun').disabled = false;
  }
  $('#tuneRun').onclick = runTune;
  App.pages.tuning = () => {
    const s = Store.report.sklearn.search;
    $('#tuneSk').innerHTML = `<tr><th></th><th>Eng yaxshi parametrlar</th><th class="num">CV accuracy</th><th class="num">Test accuracy</th><th class="num">Fitlar</th><th class="num">Vaqt</th></tr>` +
      [['GridSearchCV', s.grid], ['RandomizedSearchCV', s.random]].map(([n, r]) => `<tr><td><b>${n}</b></td><td><code>${esc(JSON.stringify(r.best_params))}</code></td><td class="num">${fmt(r.best_cv * 100, 2)}%</td><td class="num">${fmt(r.test * 100, 2)}%</td><td class="num">${r.fits}</td><td class="num">${fmt(r.seconds, 2)} s</td></tr>`).join('');
    if (!$('#gridMap').innerHTML) { hpMap('gridMap'); hpMap('randMap'); runTune(); }
  };

  // ============ LEADERBOARD ============
  function drawLb() {
    const r = R.reg, c = R.cls;
    if (r) {
      const rows = REG.map((m) => ({ m, ...r.models[m] })).sort((a, b) => a.RMSE - b.RMSE);
      $('#lbReg').innerHTML = `<tr><th>#</th><th>Model</th><th class="num">MAE</th><th class="num">MSE</th><th class="num">RMSE</th><th class="num">R²</th><th class="num">Vaqt</th></tr>` + rows.map((x, i) => `<tr class="${i ? '' : 'best'}"><td>${['🥇', '🥈', '🥉'][i] || i + 1}</td><td>${x.m}</td><td class="num">${fmt(x.MAE, 1)}</td><td class="num">${fmt(x.MSE, 0)}</td><td class="num">${fmt(x.RMSE, 1)}</td><td class="num">${fmt(x.R2, 3)}</td><td class="num">${fmt(x.fitMs)} ms</td></tr>`).join('');
      plot('lbRegChart', [{ type: 'bar', orientation: 'h', y: rows.map((x) => short(x.m)).reverse(), x: rows.map((x) => x.R2).reverse(), marker: { color: rows.map((x) => modelColor(x.m)).reverse() }, text: rows.map((x) => fmt(x.R2, 3)).reverse(), textposition: 'outside', cliponaxis: false, hovertemplate: '%{y}: R² %{x:.3f}<extra></extra>' }], { xaxis: { title: 'R²', range: [0, 1.08] }, margin: { l: 90, r: 20, t: 6, b: 40 } });
    }
    if (c) {
      const rows = CLS.map((m) => ({ m, ...c.models[m] })).sort((a, b) => b.F1 - a.F1);
      $('#lbCls').innerHTML = `<tr><th>#</th><th>Model</th><th class="num">Accuracy</th><th class="num">Precision</th><th class="num">Recall</th><th class="num">F1</th></tr>` + rows.map((x, i) => `<tr class="${i ? '' : 'best'}"><td>${['🥇', '🥈', '🥉'][i]}</td><td>${x.m}</td><td class="num">${fmt(x.Accuracy * 100, 1)}%</td><td class="num">${fmt(x.Precision * 100, 1)}%</td><td class="num">${fmt(x.Recall * 100, 1)}%</td><td class="num">${fmt(x.F1 * 100, 1)}%</td></tr>`).join('');
      plot('lbClsChart', [{ type: 'bar', orientation: 'h', y: rows.map((x) => x.m).reverse(), x: rows.map((x) => x.F1 * 100).reverse(), marker: { color: rows.map((x) => modelColor(x.m)).reverse() }, text: rows.map((x) => fmt(x.F1 * 100, 1) + '%').reverse(), textposition: 'outside', cliponaxis: false, hovertemplate: '%{y}: F1 %{x:.1f}%<extra></extra>' }], { xaxis: { title: 'F1, %', range: [0, 105] }, margin: { l: 110, r: 20, t: 6, b: 40 } });
    }
    if (r && c) {
      const br = REG.reduce((a, m) => (r.models[m].RMSE < r.models[a].RMSE ? m : a)), bc = CLS.reduce((a, m) => (c.models[m].F1 > c.models[a].F1 ? m : a));
      const lin = r.models['Linear Regression'], poly = r.models['Polynomial Regression'];
      $('#lbSummary').innerHTML = `<ul>
        <li>Regressiyada eng yaxshi model: <b>${br}</b> (RMSE $${fmt(r.models[br].RMSE, 1)}, R² ${fmt(r.models[br].R2, 3)}).</li>
        <li>Linear Regression R² atigi <b>${fmt(lin.R2, 3)}</b>, chunki harorat va tushum bog'liqligi U shaklida. Polynomial (degree ${R.regParams.degree}) esa R² <b>${fmt(poly.R2, 3)}</b> ga chiqdi: xato ${fmt(lin.RMSE / poly.RMSE, 1)} marta kamaydi.</li>
        <li>Klassifikatsiyada eng yaxshi: <b>${bc}</b> (F1 ${fmt(c.models[bc].F1 * 100, 1)}%). Xatolar asosan qo'shni sinflar orasida (Low↔Medium, Medium↔High). Low va High deyarli adashtirilmaydi.</li>
        <li>Dataset: ${Store.isModified() ? `<b>o'zgartirilgan</b> (${fmt(Store.changed.size)} katak, ${fmt(Store.rows.length)} qator)` : `asl toza (${fmt(Store.rows.length)} qator)`}.</li></ul>`;
      $('#lbSummary').classList.remove('muted');
    }
  }
  $('#lbRun').onclick = async () => { $('#lbRun').disabled = true; App.toast('🤖 Regression modellari o\'qitilmoqda…'); await runReg(); App.toast('🎯 Classification modellari o\'qitilmoqda…'); await runCls(); drawLb(); gsap.from('#page-leaderboard tr', { opacity: 0, x: -10, stagger: 0.03 }); $('#lbRun').disabled = false; App.toast('✅ Hammasi tayyor'); };
  App.pages.leaderboard = () => { drawLb(); if ((!R.reg || R.regV !== Store.version) && !R.busy.reg) $('#lbRun').click(); };

  // ============ PREDICT ============
  App.bindRange('pT'); App.bindRange('pH');
  Store.RAIN.forEach((r) => $('#pR').add(new Option(r, r)));
  let predTimer;
  async function predict() {
    const x = [val('pT'), val('pH'), val('pW'), Store.RAIN.indexOf($('#pR').value)];
    if (!R.reg || !R.cls || R.regV !== Store.version || R.clsV !== Store.version) {
      $('#pAvg').innerHTML = '<span class="spinner"></span>';
      if (!R.reg || R.regV !== Store.version) await runReg();
      if (!R.cls || R.clsV !== Store.version) await runCls();
    }
    const res = await Store.run('predict', { x });
    const names = REG.filter((m) => res.reg[m] != null);
    const avg = names.reduce((s, m) => s + res.reg[m], 0) / names.length;
    App.count('#pAvg', avg, 0); setTimeout(() => ($('#pAvg').textContent = '$' + fmt(avg)), 950);
    const n = Math.max(1, Math.min(20, Math.round(avg / 100)));
    $('#pScoops').textContent = '🍦'.repeat(n);
    $('#pScoops').title = `≈ ${fmt(avg / 3.5)} ta muzqaymoq ($3.5 dan)`;
    gsap.from('#pScoops', { scale: 0.6, duration: 0.4, ease: 'back.out(3)' });
    const votes = {}; CLS.forEach((m) => (votes[res.cls[m]] = (votes[res.cls[m]] || 0) + 1));
    const lvl = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0];
    $('#pLevel').innerHTML = `<span class="level-pill level-${lvl}">${lvl} kun</span> <span class="small muted">≈ ${fmt(avg / 3.5)} ta muzqaymoq</span>`;
    plot('pChart', [{ type: 'bar', orientation: 'h', y: names.map(short), x: names.map((m) => res.reg[m]), marker: { color: names.map(modelColor) }, text: names.map((m) => '$' + fmt(res.reg[m])), textposition: 'outside', cliponaxis: false, hovertemplate: '%{y}: $%{x:.0f}<extra></extra>' }], { xaxis: { title: 'Bashorat qilingan tushum, $', range: [0, Math.max(...names.map((m) => res.reg[m])) * 1.2] }, margin: { l: 80, r: 20, t: 6, b: 44 } }, !!$('#pChart').data);
    $('#pCls').innerHTML = CLS.map((m) => `<span class="badge">${emoji[m]} ${m}: <span class="level-pill level-${res.cls[m]}">${res.cls[m]}</span></span>`).join('');
    $('#pPath').innerHTML = res.path.length ? `<ol>${res.path.map((s) => `<li><b>${FEATS[s.f]}</b> = ${fmt(x[s.f], 1)} ${s.left ? '≤' : '>'} ${fmt(s.t, 2)} → <b>${s.left ? 'ha (chapga)' : 'yo\'q (o\'ngga)'}</b></li>`).join('')}</ol><p>Natija: <span class="level-pill level-${res.cls['Decision Tree']}">${res.cls['Decision Tree']}</span></p>` : '—';
    gsap.from('#pPath li', { opacity: 0, x: -10, stagger: 0.08 });
    if (res.neighbors) $('#pNb').innerHTML = `<tr><th>#</th><th class="num">°C</th><th class="num">Namlik</th><th class="num">Dam olish</th><th>Yomg'ir</th><th class="num">Tushum</th></tr>` + res.neighbors.map((nb, i) => `<tr><td>${i + 1}</td><td class="num">${fmt(nb.x[0], 1)}</td><td class="num">${fmt(nb.x[1], 0)}</td><td class="num">${nb.x[2]}</td><td>${Store.RAIN[nb.x[3]]}</td><td class="num">$${fmt(nb.y)}</td></tr>`).join('') + `<tr><td colspan="5"><b>KNN (k=5) o'rtachasi</b></td><td class="num"><b>$${fmt(res.neighbors.reduce((s, nb) => s + nb.y, 0) / res.neighbors.length)}</b></td></tr>`;
  }
  ['pT', 'pH', 'pW', 'pR'].forEach((id) => $('#' + id).addEventListener('input', () => { clearTimeout(predTimer); predTimer = setTimeout(predict, 150); }));
  $('#predRnd').onclick = () => {
    const w = Store.randomWeather();
    const target = { t: w.Temperature, h: w.Humidity }, cur = { t: val('pT'), h: val('pH') };
    gsap.to(cur, { t: target.t, h: target.h, duration: 0.8, ease: 'power2.inOut', onUpdate: () => { $('#pT').value = cur.t; $('#pH').value = cur.h; $('#pTOut').textContent = fmt(cur.t, 1); $('#pHOut').textContent = fmt(cur.h); }, onComplete: predict });
    $('#pW').value = w.Is_Weekend; $('#pR').value = w.Rainfall_Intensity;
  };
  App.pages.predict = predict;
  App.pages.predict.always = true;
  App.pages.home && (App.pages.home.static = true);
  App.pages.clean && (App.pages.clean.static = true);
})();

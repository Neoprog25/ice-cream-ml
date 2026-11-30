/* Asosiy UI: navigatsiya, Bosh sahifa, EDA, Data Cleaning, Dataset muharriri */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmt = (v, d = 0) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/,/g, ' '));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const { plot, hist, corr, C } = Charts;

  const App = { $, $$, fmt, esc, pages: {}, rendered: {}, current: null };
  window.App = App;

  // ---------- util ----------
  let toastT;
  App.toast = (msg, err) => { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast' + (err ? ' err' : '')), 2600); };
  App.count = (el, to, d = 0, from) => {
    if (typeof el === 'string') el = $(el); if (!el) return;
    const o = { v: from != null ? from : parseFloat((el.dataset.v || '0')) };
    el.dataset.v = to;
    gsap.to(o, { v: to, duration: 0.9, ease: 'power2.out', onUpdate: () => (el.textContent = fmt(o.v, d)) });
  };
  App.enter = (root) => gsap.from($$('.card, .hero, .kpi-card', root), { y: 18, opacity: 0, duration: 0.45, stagger: 0.035, ease: 'power2.out', clearProps: 'all' });
  App.bindRange = (id, fmtFn = (v) => v) => { const i = $('#' + id), o = $('#' + id + 'Out'); const up = () => (o.textContent = fmtFn(i.value)); i.addEventListener('input', up); up(); return i; };
  App.kpi = (label, value, d = 0, sub = '') => `<div class="card kpi-card"><div class="kpi"><span class="label">${label}</span><span class="value" data-count="${value}" data-d="${d}">0</span><span class="delta">${sub}</span></div></div>`;
  App.runKpis = (root) => $$('[data-count]', root).forEach((el) => App.count(el, +el.dataset.count, +el.dataset.d, 0));

  // ---------- router ----------
  const TITLES = { home: 'Bosh sahifa', eda: 'Dataset (EDA)', clean: 'Data Cleaning', play: 'Dataset muharriri', regression: 'Regression', classification: 'Classification', cv: 'Cross-Validation', tuning: 'Grid / Random Search', leaderboard: 'Natijalar', predict: 'Bashorat', game: '3D O\'yin' };
  function go() {
    const id = (location.hash || '#home').slice(1);
    const page = TITLES[id] ? id : 'home';
    $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + page));
    $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.page === page));
    $('#pageTitle').textContent = TITLES[page];
    $('#sidebar').classList.remove('open');
    App.current = page;
    window.scrollTo(0, 0);
    if (!Store.rows.length) return;
    const fn = App.pages[page];
    if (fn && (!App.rendered[page] || (!fn.static && App.rendered[page] !== Store.version) || fn.always)) { fn(); App.rendered[page] = Store.version; }
    App.enter($('#page-' + page));
  }
  App.go = go;
  window.addEventListener('hashchange', go);
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  $('#themeBtn').onclick = () => {
    const dark = getComputedStyle(document.documentElement).getPropertyValue('color-scheme').trim() === 'dark';
    document.documentElement.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', document.documentElement.dataset.theme); } catch (e) {}
    App.rendered = {}; go();
  };
  try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}

  function badge() {
    const b = $('#dsBadge');
    if (Store.isModified()) { b.className = 'badge mod'; b.innerHTML = `<span class="dot"></span>O'zgartirilgan · ${fmt(Store.rows.length)} qator · ${fmt(Store.changed.size)} katak`; }
    else { b.className = 'badge ok'; b.innerHTML = `<span class="dot"></span>Toza dataset · ${fmt(Store.rows.length)} qator`; }
  }
  Store.on(badge);

  // ---------- HOME ----------
  App.pages.home = () => {
    const r = Store.report;
    $('#homeKpis').innerHTML = App.kpi('Xom qatorlar', r.raw_rows, 0, 'Kaggle CSV') + App.kpi('Toza qatorlar', r.clean_rows, 0, `${fmt(r.raw_rows - r.clean_rows)} ta muammoli qator olib tashlandi`) +
      App.kpi('Eng yaxshi R² (sklearn)', Math.max(...Object.values(r.sklearn.regression).map((m) => m.R2)), 3, 'Polynomial Regression') +
      App.kpi('Eng yaxshi Accuracy', Math.max(...Object.values(r.sklearn.classification).map((m) => m.Accuracy)) * 100, 1, 'Random Forest, %');
    App.runKpis($('#homeKpis'));
    const tiles = [
      ['eda', '📊', 'Dataset (EDA)', 'Taqsimotlar, korrelyatsiya, bog\'liqliklar'], ['clean', '🧹', 'Data Cleaning', 'None, NaN, dublikat, outlier, aralash tip'],
      ['play', '✏️', 'Dataset muharriri', 'Qo\'lda tahrirlash va 🎲 random funksiyalar'], ['regression', '📈', 'Regression', 'Linear, Polynomial, Tree, KNN, Forest · MAE, MSE, RMSE'],
      ['classification', '🎯', 'Classification', 'Confusion Matrix, Accuracy, Precision, Recall, F1'], ['cv', '🔁', 'Cross-Validation', 'K-Fold animatsiyasi'],
      ['tuning', '🎛️', 'Grid / Random Search', 'Giperparametrlarni qidirish'], ['predict', '🔮', 'Bashorat', 'Ertangi tushumni hisoblash'], ['game', '🎮', '3D O\'yin', 'Muzqaymoq do\'konida ML o\'rganish'],
    ];
    $('#homeTiles').innerHTML = tiles.map(([h, e, t, d]) => `<a class="card tile" href="#${h}"><div class="emoji">${e}</div><h3>${t}</h3><p class="small">${d}</p></a>`).join('');
    gsap.fromTo('#homeFlow .node', { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, stagger: 0.12, duration: 0.4, ease: 'back.out(2)' });
    gsap.fromTo('.hero .cones span', { y: 20, rotate: -10 }, { y: 0, rotate: 0, duration: 1.2, stagger: 0.2, ease: 'elastic.out(1, 0.4)' });
  };

  // ---------- EDA ----------
  const colOf = (c) => Store.rows.map((r) => r[c]);
  App.pages.eda = () => {
    const rows = Store.rows, S = colOf('Sales_Revenue');
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    $('#edaKpis').innerHTML = App.kpi('Qatorlar', rows.length) + App.kpi('Ustunlar', 5, 0, '4 feature + 1 target') + App.kpi("O'rtacha tushum, $", mean(S), 0) + App.kpi("O'rtacha harorat, °C", mean(colOf('Temperature')), 1);
    App.runKpis($('#edaKpis'));
    const desc = [
      ['Temperature', 'float', 'Kunlik o\'rtacha harorat, °C', 'Feature'], ['Humidity', 'float', 'Nisbiy namlik, %', 'Feature'],
      ['Is_Weekend', 'int (0/1)', 'Dam olish kuni', 'Feature'], ['Rainfall_Intensity', 'kategoriya', 'None · Light · Moderate · Heavy · Extreme → Rain_Code 0–4', 'Feature'],
      ['Sales_Revenue', 'float', 'Kunlik tushum, $', 'Target'],
    ];
    $('#edaCols').innerHTML = '<tr><th>Ustun</th><th>Tip</th><th>Ma\'nosi</th><th>Rol</th><th class="num">Min</th><th class="num">Max</th><th class="num">O\'rtacha</th></tr>' +
      desc.map(([c, t, d, role]) => { const a = c === 'Rainfall_Intensity' ? colOf('Rain_Code') : colOf(c); let mn = Infinity, mx = -Infinity; a.forEach((v) => { if (v < mn) mn = v; if (v > mx) mx = v; });
        return `<tr><td><b>${c}</b></td><td><code>${t}</code></td><td>${d}</td><td>${role === 'Target' ? '🎯 Target' : 'Feature'}</td><td class="num">${fmt(mn, 1)}</td><td class="num">${fmt(mx, 1)}</td><td class="num">${fmt(mean(a), 2)}</td></tr>`; }).join('');
    const drawHist = () => { const c = $('#edaHistCol').value; const h = hist(colOf(c), 45); plot('edaHist', [{ type: 'bar', x: h.x, y: h.y, marker: { color: C.series[0] }, width: h.w * 0.92, hovertemplate: `${c} ≈ %{x:.1f}<br>%{y} kun<extra></extra>` }], { xaxis: { title: c }, yaxis: { title: 'Kunlar soni' } }); };
    $('#edaHistCol').onchange = drawHist; drawHist();
    const samp = rows.filter((_, i) => i % 6 === 0);
    plot('edaScatter', [0, 1].map((w) => ({ type: 'scattergl', mode: 'markers', name: w ? 'Dam olish kuni' : 'Ish kuni', x: samp.filter((r) => r.Is_Weekend === w).map((r) => r.Temperature), y: samp.filter((r) => r.Is_Weekend === w).map((r) => r.Sales_Revenue), marker: { size: 5, color: C.series[w ? 1 : 0], opacity: 0.55 }, hovertemplate: '%{x:.1f}°C → $%{y:.0f}<extra></extra>' })), { xaxis: { title: 'Temperature, °C' }, yaxis: { title: 'Sales_Revenue, $' } });
    plot('edaBox', Store.RAIN.map((rn) => ({ type: 'box', name: rn, y: rows.filter((r) => r.Rainfall_Intensity === rn).map((r) => r.Sales_Revenue), marker: { color: C.series[0], size: 3 }, line: { width: 1.5 }, boxpoints: false })), { showlegend: false, yaxis: { title: 'Sales_Revenue, $' } });
    const cols = ['Temperature', 'Humidity', 'Is_Weekend', 'Rain_Code', 'Sales_Revenue'];
    const data = cols.map(colOf);
    const z = cols.map((_, i) => cols.map((_, j) => corr(data[i], data[j])));
    plot('edaCorr', [{ type: 'heatmap', z, x: cols, y: cols, zmin: -1, zmax: 1, colorscale: [[0, C.series[7]], [0.5, Charts.css('--surface-2')], [1, C.series[0]]], text: z.map((r) => r.map((v) => v.toFixed(2))), texttemplate: '%{text}', textfont: { color: C.ink }, hovertemplate: '%{y} × %{x}: %{z:.3f}<extra></extra>', xgap: 2, ygap: 2 }], { margin: { l: 100, r: 10, t: 10, b: 90 }, yaxis: { autorange: 'reversed' } });
    $('#edaHead').innerHTML = '<tr>' + ['#', ...Store.COLS, 'Rain_Code'].map((c) => `<th>${c}</th>`).join('') + '</tr>' + rows.slice(0, 12).map((r) => `<tr><td class="muted">${r.id}</td><td class="num">${fmt(r.Temperature, 2)}</td><td class="num">${fmt(r.Humidity, 2)}</td><td class="num">${r.Is_Weekend}</td><td>${r.Rainfall_Intensity}</td><td class="num">${fmt(r.Sales_Revenue, 2)}</td><td class="num">${r.Rain_Code}</td></tr>`).join('');
  };

  // ---------- DATA CLEANING ----------
  const CL = { raw: null, step: -1, playing: false };
  const CODE = {
    load: `# ❌ Xato: pandas 'None' matnini NaN deb o'qiydi\ndf = pd.read_csv("Ice-cream-sales-dataset.csv")\ndf["Rainfall_Intensity"].isna().sum()   # 11414\n\n# ✅ To'g'ri: faqat bo'sh kataklar NaN\ndf = pd.read_csv(path, keep_default_na=False, na_values=[""])`,
    types: `is_mm = df["Rainfall_Intensity"].str.endswith("mm")\nmm = df.loc[is_mm, "Rainfall_Intensity"].str[:-2].astype(float)\ndf.loc[is_mm, "Rainfall_Intensity"] = mm.map(mm_to_category)\n# <2.5 Light · 2.5–10 Moderate · 10–50 Heavy · ≥50 Extreme`,
    dups: `df.duplicated().sum()          # 99\ndf = df.drop_duplicates()`,
    nan: `df.isna().sum()\ndf = df.dropna()   # target'ni to'ldirib bo'lmaydi; features mustaqil`,
    outliers: `df = df[df.Temperature.between(-5, 45)]        # domen chegarasi\nq1, q3 = df.Sales_Revenue.quantile([.25, .75])\nhi = q3 + 3 * (q3 - q1)                        # Tukey far-out\ndf = df[df.Sales_Revenue <= hi]`,
    encode: `order = ["None", "Light", "Moderate", "Heavy", "Extreme"]\ndf["Rain_Code"] = df.Rainfall_Intensity.map({k: i for i, k in enumerate(order)})\ndf["Sales_Level"] = pd.qcut(df.Sales_Revenue, 3, labels=["Low", "Medium", "High"])`,
    validate: `assert df.isna().sum().sum() == 0\nassert df.duplicated().sum() == 0\nassert df.Temperature.between(-5, 45).all()\n...`,
  };
  async function rawData() {
    if (CL.raw) return CL.raw;
    const text = await Store.raw();
    const raw = Store.parseCSV(text);
    const fence = Store.report.steps.find((s) => s.id === 'outliers').sales_fence;
    const key = (r) => Store.COLS.map((c) => r[c]).join('|');
    const seen = new Map(); const dupPairs = [];
    raw.forEach((r, i) => { const k = key(r); if (seen.has(k) && dupPairs.length < 3) dupPairs.push([seen.get(k), i]); else if (!seen.has(k)) seen.set(k, i); });
    CL.raw = {
      rows: raw,
      nanRows: raw.map((r, i) => [r, i]).filter(([r]) => ['Temperature', 'Humidity', 'Sales_Revenue'].some((c) => r[c] === '')).slice(0, 7),
      dupPairs,
      outRows: raw.map((r, i) => [r, i]).filter(([r]) => r.Sales_Revenue !== '' && (+r.Sales_Revenue > fence[1] || (r.Temperature !== '' && (+r.Temperature > 45 || +r.Temperature < -5)))).slice(0, 7),
      mmRows: raw.map((r, i) => [r, i]).filter(([r]) => /mm$/.test(r.Rainfall_Intensity)).slice(0, 6),
      sales: raw.map((r) => +r.Sales_Revenue).filter((v) => !isNaN(v) && v > 0), temp: raw.map((r) => r.Temperature === '' ? NaN : +r.Temperature).filter((v) => !isNaN(v)),
    };
    return CL.raw;
  }
  function rawTable(list, mark) {
    return `<div class="table-wrap" style="max-height:300px"><table><tr><th>Qator</th>${Store.COLS.map((c) => `<th>${c}</th>`).join('')}</tr>` +
      list.map(([r, i]) => `<tr class="rr"><td class="muted">${i + 2}</td>${Store.COLS.map((c) => `<td class="${mark(r, c) ? 'bad' : ''}">${r[c] === '' ? 'NaN' : /^-?\d+\.\d{3,}$/.test(r[c]) ? (+r[c]).toFixed(2) : esc(r[c])}</td>`).join('')}</tr>`).join('') + '</table></div>';
  }
  function stepDetail(i) {
    const st = Store.report.steps[i], R = CL.raw, el = $('#cleanDetail');
    let body = '';
    if (st.id === 'load') body = `<div class="grid g2"><div class="card" style="box-shadow:none"><div class="kpi"><span class="label">pandas odatiy holatda (❌)</span><span class="value" style="color:var(--bad)">${fmt(st.naive_rain_nan)}</span><span class="delta">Rainfall_Intensity'da “NaN”</span></div></div><div class="card" style="box-shadow:none"><div class="kpi"><span class="label">keep_default_na=False (✅)</span><span class="value" style="color:var(--good)">${fmt(st.real_rain_nan)}</span><span class="delta">Haqiqiy NaN</span></div></div></div><div class="chart sm mt" id="clChart"></div>`;
    if (st.id === 'types') body = `<p><b>${fmt(st.fixed)}</b> ta qatorda yomg'ir son ko'rinishida yozilgan:</p><div>${st.examples.map((e) => `<span class="chip">"${esc(e)}"</span>`).join('')} <span class="chip arrow">→</span> ${Object.entries(st.mapped).map(([k, v]) => `<span class="chip">${k}: ${v}</span>`).join('')}</div><div class="mt">${rawTable(R.mmRows, (r, c) => c === 'Rainfall_Intensity')}</div><div class="chart sm mt" id="clChart"></div>`;
    if (st.id === 'dups') body = `<p><b>${fmt(st.removed)}</b> ta dublikat qator topildi. Masalan:</p>${rawTable(R.dupPairs.flat().map((i) => [R.rows[i], i]), () => true)}`;
    if (st.id === 'nan') body = `<p><b>${fmt(st.removed)}</b> ta qatorda kamida bitta bo'sh katak bor edi.</p><div class="chart sm" id="clChart"></div>${rawTable(R.nanRows, (r, c) => r[c] === '')}`;
    if (st.id === 'outliers') body = `<p>Temperature chegaradan tashqari: <b>${st.temp_removed}</b> · Sales_Revenue outlier: <b>${st.sales_removed}</b> (chegara: $${fmt(st.sales_fence[1])}) · Humidity: ${st.humidity_iqr_flagged_kept} ta IQR belgisi, lekin fizik chegarada bo'lgani uchun <b>qoldirildi</b>.</p><div class="grid g2"><div class="chart sm" id="clChart"></div><div class="chart sm" id="clChart2"></div></div>${rawTable(R.outRows, (r, c) => (c === 'Sales_Revenue' && +r[c] > st.sales_fence[1]) || (c === 'Temperature' && (+r[c] > 45 || +r[c] < -5)))}`;
    if (st.id === 'encode') body = `<div class="grid g2"><div><h4>Rain_Code (ordinal encoding)</h4><table>${Object.entries(st.rain_map).map(([k, v]) => `<tr><td>${k}</td><td class="num"><b>${v}</b></td></tr>`).join('')}</table></div><div><h4>Sales_Level (classification target)</h4><table><tr><td><span class="level-pill level-Low">Low</span></td><td>≤ $${fmt(st.level_cuts[0])}</td></tr><tr><td><span class="level-pill level-Medium">Medium</span></td><td>$${fmt(st.level_cuts[0])} – $${fmt(st.level_cuts[1])}</td></tr><tr><td><span class="level-pill level-High">High</span></td><td>&gt; $${fmt(st.level_cuts[1])}</td></tr></table></div></div>`;
    if (st.id === 'validate') body = `<ul class="checklist">${checksHtml(st.checks)}</ul>`;
    el.innerHTML = `<div class="row between"><h3>${i + 1}. ${st.title}</h3><span class="badge">${fmt(st.after.rows)} qator</span></div>${st.detail ? `<p>${st.detail}</p>` : ''}${body}<details class="mt" open><summary>🐍 Python kodi</summary><pre class="mt">${esc(CODE[st.id])}</pre></details>`;
    gsap.from(el.children, { opacity: 0, y: 12, stagger: 0.06, duration: 0.35 });
    gsap.from($$('tr.rr', el), { x: -20, opacity: 0, stagger: 0.05, duration: 0.3, delay: 0.2 });
    if (st.id === 'load') plot('clChart', [{ type: 'bar', x: ['pandas odatiy', 'To\'g\'ri o\'qish'], y: [st.naive_rain_nan, st.real_rain_nan], marker: { color: [C.series[7], C.series[2]] }, text: [fmt(st.naive_rain_nan), '0'], textposition: 'outside', hovertemplate: '%{x}: %{y}<extra></extra>' }], { yaxis: { title: 'NaN soni' } });
    if (st.id === 'types') plot('clChart', [{ type: 'bar', x: Object.keys(st.mapped), y: Object.values(st.mapped), marker: { color: C.series[0] }, hovertemplate: '%{x}: %{y}<extra></extra>' }], { yaxis: { title: 'Aylantirilgan qatorlar' } });
    if (st.id === 'nan') plot('clChart', [{ type: 'bar', x: Object.keys(st.nan_before), y: Object.values(st.nan_before), marker: { color: C.series[1] }, text: Object.values(st.nan_before).map(String), textposition: 'outside', hovertemplate: '%{x}: %{y} NaN<extra></extra>' }], { yaxis: { title: 'NaN soni' } });
    if (st.id === 'outliers') {
      const clean = Store.original.map((r) => r.Sales_Revenue);
      plot('clChart', [{ type: 'box', name: 'Oldin', y: R.sales, marker: { color: C.series[1], size: 3 }, boxpoints: 'outliers' }, { type: 'box', name: 'Keyin', y: clean, marker: { color: C.series[2], size: 3 }, boxpoints: 'outliers' }], { showlegend: false, yaxis: { title: 'Sales_Revenue, $ (log)', type: 'log' } });
      const h = hist(R.temp, 60);
      plot('clChart2', [{ type: 'bar', x: h.x, y: h.y, width: h.w * 0.9, marker: { color: h.x.map((x) => (x > 45 || x < -5 ? C.series[7] : C.series[0])) }, hovertemplate: '%{x:.1f}°C: %{y}<extra></extra>' }], { xaxis: { title: 'Temperature, °C (qizil = chegaradan tashqari)' }, yaxis: { type: 'log', title: 'kunlar (log)' }, shapes: [-5, 45].map((x) => ({ type: 'line', x0: x, x1: x, y0: 0, y1: 1, yref: 'paper', line: { color: C.series[7], dash: 'dot', width: 2 } })) });
    }
  }
  function checksHtml(ch) {
    const L = { no_nan: '0 ta NaN', no_duplicates: '0 ta dublikat', temperature_range: 'Temperature −5…45°C', humidity_range: 'Humidity 20…100%', weekend_binary: 'Is_Weekend ∈ {0, 1}', rain_valid: 'Rainfall faqat 5 kategoriya', sales_positive: 'Sales_Revenue > 0', sales_in_fence: 'Sales_Revenue outliersiz' };
    return Object.entries(ch).map(([k, v]) => `<li><span class="ok">${v ? '✔' : '✘'}</span>${L[k] || k}</li>`).join('');
  }
  function setStep(i, animateCounter = true) {
    const steps = Store.report.steps;
    CL.step = i;
    $$('.tstep').forEach((el, j) => { el.classList.toggle('active', j === i); el.classList.toggle('done', j < i); });
    const rows = i < 0 ? Store.report.raw_rows : steps[i].after.rows;
    if (animateCounter) App.count('#cleanCounter', rows, 0);
    gsap.to('#cleanBar', { width: (rows / Store.report.raw_rows) * 100 + '%', duration: 0.8 });
    $('#cleanCounterSub').textContent = i < 0 ? 'Xom dataset' : `${steps[i].title} dan keyin · −${fmt(Store.report.raw_rows - rows)}`;
    if (i >= 0) stepDetail(i);
  }
  App.pages.clean = async () => {
    const steps = Store.report.steps;
    $('#cleanTimeline').innerHTML = steps.map((s, i) => `<div class="tstep" data-i="${i}"><div class="n">${i + 1}</div><div><div class="t">${s.title}</div><div class="d">${s.removed != null ? '−' + s.removed + ' qator' : s.fixed != null ? s.fixed + ' ta tuzatildi' : s.id === 'outliers' ? '−' + (s.temp_removed + s.sales_removed) + ' qator' : s.id === 'load' ? fmt(s.naive_rain_nan) + ' ta soxta NaN' : s.id === 'validate' ? '8/8 tekshiruv' : 'yangi ustunlar'}</div></div></div>`).join('');
    $('#cleanChecks').innerHTML = checksHtml(steps.at(-1).checks);
    $('#cleanDetail').innerHTML = '<div class="row"><span class="spinner"></span> Xom data yuklanmoqda…</div>';
    $('#cleanCounter').textContent = fmt(Store.report.raw_rows); $('#cleanCounter').dataset.v = Store.report.raw_rows;
    await rawData();
    $('#cleanDetail').innerHTML = `<h3>Xom dataset</h3><p>Chapdagi qadamni tanlang yoki <b>▶ Tozalashni boshlash</b> tugmasini bosing.</p>${rawTable(CL.raw.rows.slice(0, 14).map((r, i) => [r, i]), (r, c) => r[c] === '' || /mm$/.test(r[c]))}`;
    $$('.tstep').forEach((el) => (el.onclick = () => { CL.playing = false; setStep(+el.dataset.i); }));
  };
  $('#cleanPlay').onclick = async () => {
    if (!CL.raw) await rawData();
    CL.playing = true; $('#cleanPlay').disabled = true;
    setStep(-1);
    for (let i = 0; i < Store.report.steps.length && CL.playing; i++) { await new Promise((r) => setTimeout(r, i ? 2600 : 500)); if (CL.playing) setStep(i); }
    $('#cleanPlay').disabled = false;
    if (CL.playing) { App.toast('✅ Dataset 100% toza!'); gsap.fromTo('#cleanChecks li', { x: -20, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.08 }); }
    CL.playing = false;
  };
  $('#cleanReset').onclick = () => { CL.playing = false; setStep(-1); $$('.tstep').forEach((e) => e.classList.remove('done', 'active')); };
  $('#cleanVerifyBtn').onclick = async () => {
    $('#cleanVerify').innerHTML = '<span class="spinner"></span> JS tozalamoqda…';
    const t0 = performance.now();
    const res = Store.cleanRaw(await Store.raw());
    const ms = performance.now() - t0;
    const py = Store.report.steps;
    const pairs = [['Dublikatlar', py.find((s) => s.id === 'dups').removed, res.steps.find((s) => s.id === 'dups').removed], ['NaN qatorlar', py.find((s) => s.id === 'nan').removed, res.steps.find((s) => s.id === 'nan').removed],
      ['Outlier (harorat)', py.find((s) => s.id === 'outliers').temp_removed, res.steps.find((s) => s.id === 'outliers').tRemoved], ['Outlier (tushum)', py.find((s) => s.id === 'outliers').sales_removed, res.steps.find((s) => s.id === 'outliers').sRemoved], ['Yakuniy qatorlar', Store.report.clean_rows, res.rows.length]];
    $('#cleanVerify').innerHTML = `<table><tr><th></th><th class="num">🐍 Python</th><th class="num">🟨 JS</th><th></th></tr>${pairs.map(([n, a, b]) => `<tr><td>${n}</td><td class="num">${fmt(a)}</td><td class="num">${fmt(b)}</td><td>${a === b ? '✅' : '⚠️'}</td></tr>`).join('')}</table><p class="small muted mt">JS tozalash ${fmt(ms)} ms davom etdi.</p>`;
  };

  // ---------- PLAYGROUND ----------
  const P = { page: 0, per: 25, sort: null, dir: 1, sel: new Set(), filtered: [] };
  const COLS = Store.COLS;
  function filterRows() {
    const q = $('#playSearch').value.trim().toLowerCase(), rain = $('#playRain').value, wk = $('#playWeekend').value, ch = $('#playChangedOnly').checked;
    let rows = Store.rows.filter((r) => (!rain || r.Rainfall_Intensity === rain) && (wk === '' || r.Is_Weekend === +wk) && (!ch || COLS.some((c) => Store.changed.has(r.id + ':' + c))) &&
      (!q || COLS.some((c) => String(r[c]).toLowerCase().includes(q)) || String(r.id) === q));
    if (P.sort) rows = [...rows].sort((a, b) => (a[P.sort] > b[P.sort] ? 1 : a[P.sort] < b[P.sort] ? -1 : 0) * P.dir);
    P.filtered = rows;
    return rows;
  }
  function renderTable() {
    const rows = filterRows();
    const pages = Math.max(1, Math.ceil(rows.length / P.per));
    P.page = Math.min(P.page, pages - 1);
    const slice = rows.slice(P.page * P.per, (P.page + 1) * P.per);
    const arrow = (c) => (P.sort === c ? (P.dir > 0 ? ' ▲' : ' ▼') : '');
    $('#playTable').innerHTML = `<tr><th></th><th class="sortable" data-s="id">#${arrow('id')}</th>${COLS.map((c) => `<th class="sortable ${c === 'Rainfall_Intensity' ? '' : 'num'}" data-s="${c}">${c}${arrow(c)}</th>`).join('')}</tr>` +
      slice.map((r) => `<tr data-id="${r.id}" class="${P.sel.has(r.id) ? 'sel' : ''}"><td><input type="checkbox" ${P.sel.has(r.id) ? 'checked' : ''}></td><td class="muted">${r.id}</td>${COLS.map((c) => `<td class="edit ${c === 'Rainfall_Intensity' ? '' : 'num'} ${Store.changed.has(r.id + ':' + c) ? 'changed' : ''}" data-c="${c}">${c === 'Temperature' || c === 'Humidity' || c === 'Sales_Revenue' ? fmt(r[c], 2) : r[c]}</td>`).join('')}</tr>`).join('');
    $('#pgInfo').textContent = `${P.page + 1} / ${pages}`;
    $('#playCount').textContent = `${fmt(rows.length)} ta qator ko'rsatilmoqda`;
    $('#selInfo').textContent = `${P.sel.size} ta tanlangan`;
  }
  function renderPlayStats() {
    const rows = Store.rows, mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
    const k = $('#playKpis');
    if (!k.innerHTML) k.innerHTML = App.kpi('Qatorlar', 0) + App.kpi("O'rtacha tushum, $", 0) + App.kpi("O'zgargan kataklar", 0) + App.kpi("O'rtacha harorat, °C", 0, 1);
    const vals = [rows.length, mean(rows.map((r) => r.Sales_Revenue)), Store.changed.size, mean(rows.map((r) => r.Temperature))];
    $$('.value', k).forEach((el, i) => App.count(el, vals[i], i === 3 ? 1 : 0));
    const changedIds = new Set([...Store.changed.keys()].map((s) => +s.split(':')[0]));
    const base = rows.filter((r, i) => !changedIds.has(r.id) && i % 10 === 0), ch = rows.filter((r) => changedIds.has(r.id)).slice(0, 3000);
    plot('playChart', [
      { type: 'scattergl', mode: 'markers', name: 'Asl', x: base.map((r) => r.Temperature), y: base.map((r) => r.Sales_Revenue), marker: { size: 4, color: C.muted, opacity: 0.35 }, hoverinfo: 'skip' },
      { type: 'scattergl', mode: 'markers', name: "O'zgargan", x: ch.map((r) => r.Temperature), y: ch.map((r) => r.Sales_Revenue), marker: { size: 7, color: C.accent, line: { width: 1.5, color: C.surface } }, text: ch.map((r) => '#' + r.id), hovertemplate: '%{text}: %{x:.1f}°C → $%{y:.0f}<extra></extra>' },
    ], { margin: { l: 44, r: 8, t: 6, b: 40 }, xaxis: { title: '°C' }, yaxis: { title: '$' }, legend: { orientation: 'h', y: -0.3 } });
  }
  App.pages.play = () => {
    if (!$('#playRain').options[1]) Store.RAIN.forEach((r) => $('#playRain').add(new Option(r, r)));
    if (!$('#rndCols').innerHTML) $('#rndCols').innerHTML = COLS.map((c) => `<label class="row" style="gap:4px"><input type="checkbox" value="${c}" checked>${c.replace('_Intensity', '').replace('_Revenue', '')}</label>`).join('');
    if (!$('#addForm').innerHTML) $('#addForm').innerHTML = COLS.map((c) => `<label class="ctl" style="min-width:0">${c}${c === 'Rainfall_Intensity' ? `<select data-c="${c}">${Store.RAIN.map((r) => `<option>${r}</option>`).join('')}</select>` : c === 'Is_Weekend' ? `<select data-c="${c}"><option>0</option><option>1</option></select>` : `<input type="text" data-c="${c}" placeholder="${Store.LIMITS[c].join(' … ')}">`}</label>`).join('');
    renderTable(); renderPlayStats();
  };
  App.pages.play.always = true;
  Store.on((reason) => { if (App.current === 'play') { renderTable(); renderPlayStats(); App.rendered.play = Store.version; } });

  ['playSearch', 'playRain', 'playWeekend', 'playChangedOnly'].forEach((id) => $('#' + id).addEventListener('input', () => { P.page = 0; renderTable(); }));
  $('#pgPrev').onclick = () => { P.page = Math.max(0, P.page - 1); renderTable(); };
  $('#pgNext').onclick = () => { P.page++; renderTable(); };
  $('#playTable').addEventListener('click', (e) => {
    const th = e.target.closest('th.sortable');
    if (th) { const s = th.dataset.s; P.dir = P.sort === s ? -P.dir : 1; P.sort = s; renderTable(); return; }
    if (e.target.matches('input[type=checkbox]')) { const id = +e.target.closest('tr').dataset.id; e.target.checked ? P.sel.add(id) : P.sel.delete(id); e.target.closest('tr').classList.toggle('sel', e.target.checked); $('#selInfo').textContent = `${P.sel.size} ta tanlangan`; }
  });
  $('#playTable').addEventListener('dblclick', (e) => {
    const td = e.target.closest('td.edit'); if (!td || td.querySelector('input,select')) return;
    const id = +td.parentElement.dataset.id, c = td.dataset.c, r = Store.byId(id);
    const opts = c === 'Rainfall_Intensity' ? Store.RAIN : c === 'Is_Weekend' ? ['0', '1'] : null;
    td.innerHTML = opts ? `<select>${opts.map((o) => `<option ${String(r[c]) === o ? 'selected' : ''}>${o}</option>`).join('')}</select>` : `<input type="text" value="${r[c]}">`;
    const inp = td.firstChild; inp.focus(); inp.select && inp.select();
    let done = false;
    const commit = (save) => {
      if (done) return; done = true;
      if (save) { const res = Store.edit(id, c, inp.value); if (!res.ok) { App.toast('⚠️ ' + res.error, true); renderTable(); } else if (!Store.changed.has(id + ':' + c) || true) { renderTable(); App.toast(`✏️ #${id} · ${c} = ${res.value}`); } }
      else renderTable();
    };
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') commit(true); if (ev.key === 'Escape') commit(false); });
    inp.addEventListener('blur', () => commit(true));
    if (opts) inp.addEventListener('change', () => commit(true));
  });
  $('#selPage').onclick = () => { $$('#playTable tr[data-id]').forEach((tr) => P.sel.add(+tr.dataset.id)); renderTable(); };
  $('#selNone').onclick = () => { P.sel.clear(); renderTable(); };
  $('#delSel').onclick = () => { if (!P.sel.size) return App.toast('Avval qatorlarni tanlang'); const n = P.sel.size; animateRemove([...P.sel], () => { Store.deleteRows([...P.sel]); P.sel.clear(); App.toast(`🗑 ${n} ta qator o'chirildi`); }); };
  function animateRemove(ids, then) {
    const trs = ids.map((id) => $(`#playTable tr[data-id="${id}"]`)).filter(Boolean);
    if (!trs.length) return then();
    trs.forEach((tr) => tr.classList.add('removing'));
    gsap.to(trs, { opacity: 0, x: 40, duration: 0.4, stagger: 0.03, onComplete: then });
  }
  function flashChanged() { gsap.fromTo('#playTable td.changed', { backgroundColor: Charts.css('--accent') }, { backgroundColor: 'rgba(0,0,0,0)', duration: 1.2, clearProps: 'backgroundColor' }); }
  App.bindRange('rndN');
  const rndCols = () => $$('#rndCols input:checked').map((i) => i.value);
  async function withBusy(btn, fn) { btn.disabled = true; const t = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span> ' + t; try { await fn(); } catch (e) { App.toast(e.message, true); } btn.disabled = false; btn.innerHTML = t; }
  $('#rndRows').onclick = (e) => withBusy(e.currentTarget, async () => {
    const cols = rndCols(); if (!cols.length) return App.toast('Kamida bitta ustunni tanlang', true);
    const ids = Store.randomPickIds(+$('#rndN').value, P.filtered.length ? P.filtered : null);
    const n = await Store.randomizeRows(ids, cols, $('#rndSales').value);
    $('#playChangedOnly').checked = true; P.page = 0; renderTable(); flashChanged();
    App.toast(`🎲 ${n} ta qator avtomatik o'zgartirildi`);
  });
  $('#rndSel').onclick = (e) => withBusy(e.currentTarget, async () => {
    if (!P.sel.size) return App.toast('Avval jadvaldan qatorlarni tanlang ☑', true);
    const n = await Store.randomizeRows([...P.sel], rndCols(), $('#rndSales').value); renderTable(); flashChanged();
    App.toast(`🎲 ${n} ta tanlangan qator o'zgardi`);
  });
  $('#rndAdd').onclick = (e) => withBusy(e.currentTarget, async () => {
    const n = await Store.randomDays(+$('#rndN').value, $('#rndSales').value);
    P.sort = null; P.page = 0; renderTable(); gsap.from($$('#playTable tr[data-id]').slice(0, Math.min(n, 25)), { x: -30, opacity: 0, stagger: 0.03 });
    App.toast(`🎲 ${n} ta yangi kun qo'shildi`);
  });
  $('#rndDel').onclick = () => { const ids = Store.randomPickIds(+$('#rndN').value, P.filtered.length ? P.filtered : null); animateRemove(ids, () => { Store.deleteRows(ids); App.toast(`🎲 ${ids.length} ta tasodifiy qator o'chirildi`); }); };
  $('#bulkCol').onchange = () => { const c = $('#bulkCol').value; $('#bulkOp').disabled = c === 'Rainfall_Intensity'; $('#bulkVal').value = c === 'Rainfall_Intensity' ? 'Light' : c === 'Is_Weekend' ? '1' : '5'; };
  $('#bulkGo').onclick = () => {
    const c = $('#bulkCol').value, v = $('#bulkVal').value, op = $('#bulkOp').value;
    if (c === 'Rainfall_Intensity' && !Store.RAIN.includes(v)) return App.toast('Qiymat: ' + Store.RAIN.join(', '), true);
    if (c !== 'Rainfall_Intensity' && isNaN(parseFloat(v))) return App.toast('Son kiriting', true);
    const n = Store.bulk(P.filtered.map((r) => r.id), c, op, v);
    renderTable(); flashChanged(); App.toast(`🧮 ${fmt(n)} ta qatorga qo'llandi (chegaralar saqlandi)`);
  };
  $('#addGo').onclick = () => {
    const o = {}; $$('#addForm [data-c]').forEach((i) => (o[i.dataset.c] = i.value));
    const res = Store.addRow(o);
    if (!res.ok) return App.toast('⚠️ ' + res.error, true);
    P.sort = null; P.page = 0; renderTable(); gsap.from('#playTable tr[data-id]', { opacity: 0, x: -30, duration: 0.4 }); App.toast('➕ Yangi qator qo\'shildi');
  };
  $('#undoBtn').onclick = () => Store.undo();
  $('#redoBtn').onclick = () => Store.redo();
  $('#resetBtn').onclick = () => { Store.reset(); P.sel.clear(); App.toast('⟲ Asl toza dataset tiklandi'); };
  document.addEventListener('keydown', (e) => { if (App.current !== 'play' || e.target.matches('input,select')) return; if (e.ctrlKey && e.key === 'z') Store.undo(); if (e.ctrlKey && e.key === 'y') Store.redo(); });
  $('#dlCsv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Store.toCSV()], { type: 'text/csv' })); a.download = 'ice_cream_sales_edited.csv'; a.click(); };
  $('#upCsv').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const res = Store.cleanRaw(await f.text());
    if (!res.rows.length) return App.toast('CSV\'da yaroqli qator topilmadi', true);
    Store.importClean(res.rows); e.target.value = '';
    App.toast(`⬆ ${fmt(res.raw.length)} qatordan ${fmt(res.rows.length)} tasi tozalanib yuklandi`);
  };
  $('#retrainBtn').onclick = () => { location.hash = '#leaderboard'; setTimeout(() => $('#lbRun').click(), 300); };

  // ---------- start ----------
  Store.load().then(go).catch((e) => { App.toast('Dataset yuklanmadi: ' + e.message, true); console.error(e); });
})();

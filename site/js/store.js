/* Dataset ombori: yuklash, tozalash (Python pipeline'ning JS nusxasi), tahrirlash, undo/redo, random funksiyalar. */
(function () {
  'use strict';
  const RAIN = ['None', 'Light', 'Moderate', 'Heavy', 'Extreme'];
  const COLS = ['Temperature', 'Humidity', 'Is_Weekend', 'Rainfall_Intensity', 'Sales_Revenue'];
  const LIMITS = { Temperature: [-5, 45], Humidity: [20, 100], Sales_Revenue: [50, 2300] };

  // ---------- Worker client ----------
  const worker = new Worker('js/worker.js');
  let jobId = 0;
  const pending = {};
  worker.onmessage = (e) => {
    const { id, kind, data } = e.data;
    const p = pending[id];
    if (!p) return;
    if (kind === 'progress') p.onProgress && p.onProgress(data);
    else { delete pending[id]; kind === 'done' ? p.resolve(data) : p.reject(new Error(data.message)); }
  };
  function run(type, payload, onProgress) {
    return new Promise((resolve, reject) => {
      const id = ++jobId;
      pending[id] = { resolve, reject, onProgress };
      worker.postMessage({ id, type, payload });
    });
  }

  // ---------- CSV ----------
  function parseCSV(text) {
    const lines = text.replace(/\r/g, '').trim().split('\n');
    const head = lines[0].split(',').map((s) => s.trim());
    return lines.slice(1).map((l) => { const v = l.split(','); const o = {}; head.forEach((h, i) => (o[h] = v[i] === undefined ? '' : v[i].trim())); return o; });
  }
  const num = (s) => (s === '' || s == null || isNaN(+s) ? null : +s);

  function mmToCat(mm) { return mm <= 0 ? 'None' : mm < 2.5 ? 'Light' : mm < 10 ? 'Moderate' : mm < 50 ? 'Heavy' : 'Extreme'; }
  function quantile(sorted, q) { const pos = (sorted.length - 1) * q, b = Math.floor(pos); return sorted[b] + (sorted[Math.min(b + 1, sorted.length - 1)] - sorted[b]) * (pos - b); }

  /* Python ml/pipeline.py bilan bir xil qadamlar. Har qadamda statistikani qaytaradi. */
  function cleanRaw(text) {
    const raw = parseCSV(text);
    const steps = [];
    const naiveNaN = raw.filter((r) => r.Rainfall_Intensity === '' || r.Rainfall_Intensity === 'None').length;
    let rows = raw.map((r) => ({ Temperature: num(r.Temperature), Humidity: num(r.Humidity), Is_Weekend: num(r.Is_Weekend), Rainfall_Intensity: r.Rainfall_Intensity === '' ? null : r.Rainfall_Intensity, Sales_Revenue: num(r.Sales_Revenue) }));
    steps.push({ id: 'load', rows: rows.length, naiveNaN, realNaN: rows.filter((r) => r.Rainfall_Intensity === null).length });
    let fixed = 0; const examples = [];
    rows.forEach((r) => {
      const v = r.Rainfall_Intensity;
      if (v && /mm$/i.test(v)) { if (examples.length < 6) examples.push(v); r.Rainfall_Intensity = mmToCat(parseFloat(v)); fixed++; }
      else if (v) r.Rainfall_Intensity = v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
    });
    steps.push({ id: 'types', rows: rows.length, fixed, examples });
    const key = (r) => COLS.map((c) => r[c]).join('|');
    const seen = new Set(); const before = rows.length;
    rows = rows.filter((r) => { const k = key(r); if (seen.has(k)) return false; seen.add(k); return true; });
    steps.push({ id: 'dups', rows: rows.length, removed: before - rows.length });
    const nan = Object.fromEntries(COLS.map((c) => [c, rows.filter((r) => r[c] === null).length]));
    const b2 = rows.length;
    rows = rows.filter((r) => COLS.every((c) => r[c] !== null));
    steps.push({ id: 'nan', rows: rows.length, removed: b2 - rows.length, nan });
    const b3 = rows.length;
    rows = rows.filter((r) => r.Temperature >= -5 && r.Temperature <= 45);
    const tRemoved = b3 - rows.length;
    const s = rows.map((r) => r.Sales_Revenue).sort((a, b) => a - b);
    const q1 = quantile(s, 0.25), q3 = quantile(s, 0.75), hi = q3 + 3 * (q3 - q1), lo = q1 - 3 * (q3 - q1);
    const b4 = rows.length;
    rows = rows.filter((r) => r.Sales_Revenue <= hi && r.Sales_Revenue >= lo && r.Humidity >= 20 && r.Humidity <= 100 && (r.Is_Weekend === 0 || r.Is_Weekend === 1) && RAIN.includes(r.Rainfall_Intensity));
    steps.push({ id: 'outliers', rows: rows.length, tRemoved, sRemoved: b4 - rows.length, fence: [lo, hi] });
    rows.forEach((r) => (r.Rain_Code = RAIN.indexOf(r.Rainfall_Intensity)));
    steps.push({ id: 'encode', rows: rows.length });
    return { raw, rows, steps };
  }

  // ---------- State ----------
  const S = {
    RAIN, COLS, LIMITS, run, parseCSV, cleanRaw,
    rows: [], original: [], report: null, rawText: null,
    version: 0, changed: new Map(), undoStack: [], redoStack: [], listeners: [], nextId: 1,
    on(fn) { this.listeners.push(fn); },
    emit(reason) { this.version++; this.listeners.forEach((f) => f(reason)); },
    async load() {
      const [csv, rep] = await Promise.all([fetch('data/clean.csv').then((r) => r.text()), fetch('data/report.json').then((r) => r.json())]);
      this.report = rep;
      LIMITS.Sales_Revenue[1] = Math.floor(rep.steps.find((s) => s.id === 'outliers').sales_fence[1]);
      this.original = parseCSV(csv).map((r, i) => ({ id: i + 1, Temperature: +r.Temperature, Humidity: +r.Humidity, Is_Weekend: +r.Is_Weekend, Rainfall_Intensity: r.Rainfall_Intensity, Rain_Code: +r.Rain_Code, Sales_Revenue: +r.Sales_Revenue }));
      this.nextId = this.original.length + 1;
      this.rows = this.original.map((r) => ({ ...r }));
      this.emit('load');
    },
    async raw() { if (!this.rawText) this.rawText = await fetch('data/raw.csv').then((r) => r.text()); return this.rawText; },
    byId(id) { return this.rows.find((r) => r.id === id); },
    plain() { return this.rows.map((r) => ({ Temperature: r.Temperature, Humidity: r.Humidity, Is_Weekend: r.Is_Weekend, Rain_Code: r.Rain_Code, Sales_Revenue: r.Sales_Revenue })); },

    validate(col, value) {
      if (col === 'Rainfall_Intensity') return RAIN.includes(value) ? { ok: true, value } : { ok: false, error: "Faqat: " + RAIN.join(', ') };
      if (col === 'Is_Weekend') { const v = +value; return v === 0 || v === 1 ? { ok: true, value: v } : { ok: false, error: 'Faqat 0 yoki 1' }; }
      const v = typeof value === 'number' ? value : parseFloat(String(value).replace(',', '.'));
      if (!isFinite(v)) return { ok: false, error: 'Son kiriting' };
      const [lo, hi] = LIMITS[col];
      if (v < lo || v > hi) return { ok: false, error: `${col}: ${lo} … ${hi} oralig'ida bo'lishi kerak` };
      return { ok: true, value: Math.round(v * 100) / 100 };
    },
    snapshot() { return { rows: this.rows.map((r) => ({ ...r })), changed: new Map(this.changed), nextId: this.nextId }; },
    commit(label, mutate) {
      this.undoStack.push({ label, snap: this.snapshot() });
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack = [];
      mutate();
      this.emit(label);
    },
    setCell(r, col, v) {
      r[col] = v;
      if (col === 'Rainfall_Intensity') r.Rain_Code = RAIN.indexOf(v);
      const orig = this.original[r.id - 1];
      const k = r.id + ':' + col;
      if (orig && orig.id === r.id && orig[col] === v) this.changed.delete(k); else this.changed.set(k, true);
    },
    edit(id, col, value) {
      const res = this.validate(col, value);
      if (!res.ok) return res;
      const r = this.byId(id);
      if (!r || r[col] === res.value) return res;
      this.commit('edit', () => this.setCell(r, col, res.value));
      return res;
    },
    addRow(obj) {
      const row = { id: this.nextId };
      for (const c of COLS) { const v = this.validate(c, obj[c]); if (!v.ok) return v; row[c] = v.value; }
      row.Rain_Code = RAIN.indexOf(row.Rainfall_Intensity);
      this.commit('add', () => { this.nextId++; this.rows.unshift(row); COLS.forEach((c) => this.changed.set(row.id + ':' + c, true)); });
      return { ok: true, row };
    },
    deleteRows(ids) { const set = new Set(ids); this.commit('delete', () => { this.rows = this.rows.filter((r) => !set.has(r.id)); }); },
    bulk(ids, col, op, value) {
      const set = new Set(ids); let n = 0; const val = parseFloat(value);
      this.commit('bulk', () => {
        for (const r of this.rows) {
          if (!set.has(r.id)) continue;
          let v;
          if (col === 'Is_Weekend') v = op === 'set' ? val : 1 - r[col];
          else if (col === 'Rainfall_Intensity') v = value;
          else {
            v = op === 'add' ? r[col] + val : op === 'mul' ? r[col] * val : val;
            const [lo, hi] = LIMITS[col]; v = Math.min(hi, Math.max(lo, Math.round(v * 100) / 100));
          }
          const ok = this.validate(col, v); if (ok.ok) { this.setCell(r, col, ok.value); n++; }
        }
      });
      return n;
    },
    undo() { const u = this.undoStack.pop(); if (!u) return; this.redoStack.push({ label: u.label, snap: this.snapshot() }); this.restore(u.snap); this.emit('undo'); },
    redo() { const u = this.redoStack.pop(); if (!u) return; this.undoStack.push({ label: u.label, snap: this.snapshot() }); this.restore(u.snap); this.emit('redo'); },
    restore(s) { this.rows = s.rows; this.changed = s.changed; this.nextId = s.nextId; },
    reset() { this.commit('reset', () => { this.rows = this.original.map((r) => ({ ...r })); this.changed = new Map(); this.nextId = this.original.length + 1; }); },
    isModified() { return this.changed.size > 0 || this.rows.length !== this.original.length; },

    // ---------- Random funksiyalar (faqat real, toza qiymatlar) ----------
    randomWeather(r = Math.random) {
      const season = r();
      const t = season < 0.5 ? 15 + r() * 25 : -5 + r() * 25;
      const rw = r();
      return {
        Temperature: Math.round(t * 100) / 100,
        Humidity: Math.round((30 + r() * 65) * 100) / 100,
        Is_Weekend: r() < 2 / 7 ? 1 : 0,
        Rainfall_Intensity: rw < 0.57 ? 'None' : rw < 0.8 ? 'Light' : rw < 0.91 ? 'Moderate' : rw < 0.98 ? 'Heavy' : 'Extreme',
      };
    },
    async simulateSales(list, salesMode) {
      if (salesMode !== 'model') return list.map(() => Math.round((LIMITS.Sales_Revenue[0] + 200 + Math.random() * 1400) * 100) / 100);
      const X = list.map((w) => [w.Temperature, w.Humidity, w.Is_Weekend, RAIN.indexOf(w.Rainfall_Intensity)]);
      const { sales } = await run('simulate', { rows: this.plain(), X, version: 'orig', seed: Math.floor(Math.random() * 1e9) });
      return sales.map((s) => Math.round(Math.min(LIMITS.Sales_Revenue[1], Math.max(LIMITS.Sales_Revenue[0], s)) * 100) / 100);
    },
    async randomizeRows(ids, cols, salesMode) {
      const targets = ids.map((id) => this.byId(id)).filter(Boolean);
      const weathers = targets.map((r) => { const w = this.randomWeather(); const o = { ...r }; cols.forEach((c) => c !== 'Sales_Revenue' && (o[c] = w[c])); return o; });
      const recompute = cols.includes('Sales_Revenue');
      const sales = recompute ? await this.simulateSales(weathers, salesMode) : null;
      this.commit('random', () => {
        targets.forEach((r, i) => {
          cols.forEach((c) => { if (c !== 'Sales_Revenue') this.setCell(r, c, weathers[i][c]); });
          if (recompute) this.setCell(r, 'Sales_Revenue', sales[i]);
        });
      });
      return targets.length;
    },
    async randomDays(n, salesMode) {
      const ws = Array.from({ length: n }, () => this.randomWeather());
      const sales = await this.simulateSales(ws, salesMode);
      this.commit('random-add', () => {
        ws.forEach((w, i) => {
          const row = { id: this.nextId++, ...w, Rain_Code: RAIN.indexOf(w.Rainfall_Intensity), Sales_Revenue: sales[i] };
          this.rows.unshift(row); COLS.forEach((c) => this.changed.set(row.id + ':' + c, true));
        });
      });
      return n;
    },
    randomPickIds(n, pool) { const ids = (pool || this.rows).map((r) => r.id); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } return ids.slice(0, n); },
    importClean(rows) {
      this.commit('import', () => {
        this.rows = rows.map((r) => ({ id: this.nextId++, ...r }));
        this.rows.forEach((r) => COLS.forEach((c) => this.changed.set(r.id + ':' + c, true)));
      });
    },
    toCSV() {
      const head = [...COLS, 'Rain_Code'].join(',');
      return head + '\n' + this.rows.map((r) => [...COLS, 'Rain_Code'].map((c) => r[c]).join(',')).join('\n');
    },
  };
  window.Store = S;
})();

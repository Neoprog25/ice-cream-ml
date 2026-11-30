/* Fon oqimi: modellarni o'qitadi va jarayonni (progress) sahifaga yuboradi. */
importScripts('ml.js');
const { metrics } = ML;
const LEVELS = ['Low', 'Medium', 'High'];
const FEATS = ['Temperature', 'Humidity', 'Is_Weekend', 'Rain_Code'];
const state = { reg: null, cls: null };

const pick = (a, idx) => idx.map((i) => a[i]);
const now = () => performance.now();

function prepare(rows, o = {}) {
  let X = rows.map((r) => [r.Temperature, r.Humidity, r.Is_Weekend, r.Rain_Code]);
  let y = rows.map((r) => r.Sales_Revenue);
  if (o.sample && o.sample < X.length) {
    const idx = ML.shuffle(ML.range(X.length), ML.rng((o.seed || 42) + 7)).slice(0, o.sample);
    X = pick(X, idx); y = pick(y, idx);
  }
  const sorted = [...y].sort((a, b) => a - b);
  const cuts = [sorted[Math.floor(sorted.length / 3)], sorted[Math.floor(2 * sorted.length / 3)]];
  const yc = y.map((v) => (v <= cuts[0] ? 'Low' : v <= cuts[1] ? 'Medium' : 'High'));
  const s = ML.trainTestSplit(X.length, o.testSize || 0.2, o.seed || 42);
  return { X, y, yc, cuts, tr: s.train, te: s.test };
}

function makeReg(name, p) {
  switch (name) {
    case 'Linear Regression': return new ML.LinearRegression();
    case 'Polynomial Regression': return new ML.PolynomialRegression(p.degree || 3);
    case 'Decision Tree': return new ML.DecisionTree({ maxDepth: p.depth || 8, minLeaf: p.leaf || 1 });
    case 'KNN': return new ML.KNN(p.k || 15, 'reg');
    case 'Random Forest': return new ML.RandomForest({ nTrees: p.trees || 30, maxDepth: p.depth || 10, seed: p.seed || 42 });
  }
}
function makeCls(name, p) {
  switch (name) {
    case 'Decision Tree': return new ML.DecisionTree({ task: 'cls', maxDepth: p.depth || 8, minLeaf: p.leaf || 1 });
    case 'KNN': return new ML.KNN(p.k || 15, 'cls');
    case 'Random Forest': return new ML.RandomForest({ task: 'cls', nTrees: p.trees || 30, maxDepth: p.depth || 10, seed: p.seed || 42 });
  }
}
const REG = ['Linear Regression', 'Polynomial Regression', 'Decision Tree', 'KNN', 'Random Forest'];
const CLS = ['Decision Tree', 'KNN', 'Random Forest'];

function median(a) { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }

const jobs = {
  regression(p, send) {
    const D = prepare(p.rows, p);
    const Xtr = pick(D.X, D.tr), Xte = pick(D.X, D.te), ytr = pick(D.y, D.tr), yte = pick(D.y, D.te);
    const out = { models: {}, n: { train: Xtr.length, test: Xte.length } };
    const models = {};
    const hMed = median(D.X.map((r) => r[1]));
    const grid = ML.range(51).map((i) => -5 + i);
    const gridX = grid.map((t) => [t, hMed, 0, 0]);
    const show = ML.shuffle(ML.range(Xte.length), ML.rng(3)).slice(0, 600);
    for (const name of REG) {
      send('progress', { model: name, status: 'training' });
      const t0 = now();
      const m = makeReg(name, p);
      if (name === 'Random Forest') m.fit(Xtr, ytr, (i, n) => send('progress', { model: name, status: 'training', frac: i / n }));
      else m.fit(Xtr, ytr);
      const fitMs = now() - t0;
      const pred = m.predict(Xte);
      models[name] = m;
      out.models[name] = {
        ...metrics.regression(yte, pred), fitMs,
        sample: show.map((i) => [yte[i], pred[i]]),
        residuals: pred.map((v, i) => yte[i] - v),
        curve: m.predict(gridX),
      };
      send('progress', { model: name, status: 'done', result: { ...out.models[name], sample: null, residuals: null, curve: null } });
    }
    send('progress', { model: 'poly-curve', status: 'training' });
    out.polyCurve = [];
    for (let d = 1; d <= 6; d++) {
      const m = new ML.PolynomialRegression(d).fit(Xtr, ytr);
      out.polyCurve.push({ degree: d, features: m.nFeatures, train: metrics.rmse(ytr, m.predict(Xtr)), test: metrics.rmse(yte, m.predict(Xte)), curve: m.predict(gridX) });
      send('progress', { model: 'poly-curve', status: 'training', frac: d / 6 });
    }
    out.grid = grid; out.hMed = hMed;
    // scatter (temperature vs sales) — Humidity median atrofidagi, weekday, yomg'irsiz kunlar
    out.scatter = D.X.map((r, i) => [r, D.y[i]]).filter(([r]) => r[2] === 0 && r[3] === 0 && Math.abs(r[1] - hMed) < 8).slice(0, 1500).map(([r, s]) => [r[0], s]);
    out.coef = { intercept: models['Linear Regression'].intercept, coef: models['Linear Regression'].coef, features: FEATS };
    state.reg = models;
    state.regData = { Xtr, ytr };
    return out;
  },

  classification(p, send) {
    const D = prepare(p.rows, p);
    const Xtr = pick(D.X, D.tr), Xte = pick(D.X, D.te), ytr = pick(D.yc, D.tr), yte = pick(D.yc, D.te);
    const out = { models: {}, cuts: D.cuts, levels: LEVELS, n: { train: Xtr.length, test: Xte.length } };
    const models = {};
    for (const name of CLS) {
      send('progress', { model: name, status: 'training' });
      const t0 = now();
      const m = makeCls(name, p);
      if (name === 'Random Forest') m.fit(Xtr, ytr, (i, n) => send('progress', { model: name, status: 'training', frac: i / n }));
      else m.fit(Xtr, ytr, LEVELS);
      const fitMs = now() - t0;
      const res = metrics.classification(yte, m.predict(Xte), LEVELS);
      res.fitMs = fitMs;
      models[name] = m;
      out.models[name] = res;
      send('progress', { model: name, status: 'done', result: res });
    }
    out.importance = { 'Decision Tree': models['Decision Tree'].importance, 'Random Forest': models['Random Forest'].importance, features: FEATS };
    out.tree = models['Decision Tree'].export(3);
    out.treeDepth = models['Decision Tree'].depth();
    // KNN: k = 1..40 egri chizig'i (bir marta 40 ta qo'shni topib, hamma k uchun baholaymiz)
    send('progress', { model: 'k-curve', status: 'training' });
    const knn = new ML.KNN(40, 'cls').fit(Xtr, ytr);
    const sub = Xte.slice(0, 1500), subY = yte.slice(0, 1500);
    const neigh = knn.scaler.transform(sub).map((x) => Array.from(ML.kNearest(knn.X, x, 40).idx).map((i) => ytr[i]));
    out.kCurve = ML.range(40).map((i) => {
      const k = i + 1;
      const pred = neigh.map((nb) => { const c = {}; let b = nb[0]; nb.slice(0, k).forEach((v) => { c[v] = (c[v] || 0) + 1; if (c[v] > c[b]) b = v; }); return b; });
      return { k, acc: pred.filter((v, j) => v === subY[j]).length / pred.length };
    });
    state.cls = models;
    return out;
  },

  cv(p, send) {
    const D = prepare(p.rows, { sample: p.sample, seed: p.seed });
    const task = p.task;
    const labels = task === 'cls' ? D.yc : D.y;
    const folds = task === 'cls' ? ML.stratifiedKFold(labels, p.k, p.seed) : ML.kFold(labels.length, p.k, p.seed);
    send('progress', { status: 'folds', sizes: folds.map((f) => f.length) });
    const scores = [];
    for (let f = 0; f < folds.length; f++) {
      send('progress', { status: 'fold-start', fold: f });
      const testSet = new Set(folds[f]);
      const trI = ML.range(labels.length).filter((i) => !testSet.has(i));
      const m = task === 'cls' ? makeCls(p.model, p.params) : makeReg(p.model, p.params);
      const t0 = now();
      m.fit(pick(D.X, trI), pick(labels, trI), task === 'cls' ? LEVELS : undefined);
      const pred = m.predict(pick(D.X, folds[f]));
      const truth = pick(labels, folds[f]);
      const score = task === 'cls' ? metrics.classification(truth, pred, LEVELS).Accuracy : metrics.rmse(truth, pred);
      scores.push(score);
      send('progress', { status: 'fold-done', fold: f, score, ms: now() - t0, train: trI.length, test: folds[f].length });
    }
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const std = Math.sqrt(scores.reduce((s, v) => s + (v - mean) ** 2, 0) / scores.length);
    return { scores, mean, std, metric: task === 'cls' ? 'Accuracy' : 'RMSE' };
  },

  search(p, send) {
    const D = prepare(p.rows, { sample: p.sample, seed: p.seed });
    const s = ML.trainTestSplit(D.X.length, 0.2, p.seed);
    const X = pick(D.X, s.train), y = pick(D.yc, s.train), Xte = pick(D.X, s.test), yte = pick(D.yc, s.test);
    const folds = ML.stratifiedKFold(y, p.folds, p.seed);
    const evalParams = (prm) => {
      let tot = 0;
      for (const f of folds) {
        const ts = new Set(f), trI = ML.range(y.length).filter((i) => !ts.has(i));
        const m = new ML.DecisionTree({ task: 'cls', maxDepth: prm.max_depth, minLeaf: prm.min_samples_leaf }).fit(pick(X, trI), pick(y, trI), LEVELS);
        tot += metrics.classification(pick(y, f), m.predict(pick(X, f)), LEVELS).Accuracy;
      }
      return tot / folds.length;
    };
    const run = (kind, list) => {
      const t0 = now(); let best = null; const table = [];
      list.forEach((prm, i) => {
        const score = evalParams(prm);
        table.push({ ...prm, score });
        if (!best || score > best.score) best = { ...prm, score };
        send('progress', { kind, i, total: list.length, params: prm, score, best, ms: now() - t0 });
      });
      const m = new ML.DecisionTree({ task: 'cls', maxDepth: best.max_depth, minLeaf: best.min_samples_leaf }).fit(X, y, LEVELS);
      return { best, table, seconds: (now() - t0) / 1000, fits: list.length * folds.length, test: metrics.classification(yte, m.predict(Xte), LEVELS).Accuracy };
    };
    const gridList = [];
    for (const d of p.depths) for (const l of p.leaves) gridList.push({ max_depth: d, min_samples_leaf: l });
    const r = ML.rng(p.seed + 99), seen = new Set(), randList = [];
    while (randList.length < Math.min(p.nIter, p.depths.length * p.leaves.length)) {
      const prm = { max_depth: p.depths[Math.floor(r() * p.depths.length)], min_samples_leaf: p.leaves[Math.floor(r() * p.leaves.length)] };
      const key = prm.max_depth + '_' + prm.min_samples_leaf;
      if (!seen.has(key)) { seen.add(key); randList.push(prm); }
    }
    const order = p.only ? [p.only] : ['grid', 'random'];
    const out = {};
    for (const k of order) out[k] = run(k, k === 'grid' ? gridList : randList);
    return out;
  },

  ensure(p, send) { // bashorat uchun modellar tayyor bo'lsin
    if (!state.reg) jobs.regression({ ...p, trees: 20 }, () => {});
    if (!state.cls) jobs.classification({ ...p, trees: 20 }, () => {});
    return { ok: true };
  },

  predict(p) {
    const x = [p.x];
    const reg = {}, cls = {};
    if (state.reg) for (const [k, m] of Object.entries(state.reg)) reg[k] = m.predict(x)[0];
    if (state.cls) for (const [k, m] of Object.entries(state.cls)) cls[k] = m.predict(x)[0];
    let neighbors = null, path = null;
    if (state.reg && state.reg.KNN) { const nb = state.reg.KNN.neighbors(p.x, 5); neighbors = Array.from(nb.idx).map((i) => ({ x: state.regData.Xtr[i], y: state.regData.ytr[i] })); }
    if (state.cls && state.cls['Decision Tree']) path = state.cls['Decision Tree'].path(p.x).steps.slice(0, 6);
    return { reg, cls, neighbors, path };
  },

  // Random qator uchun real tushumni hisoblash: Polynomial (deg 3) + residual shovqini
  simulate(p) {
    if (!state.sim || state.simVersion !== p.version) {
      const D = prepare(p.rows, {});
      const m = new ML.PolynomialRegression(3).fit(D.X, D.y);
      const res = m.predict(D.X).map((v, i) => D.y[i] - v);
      state.sim = { m, std: Math.sqrt(res.reduce((s, v) => s + v * v, 0) / res.length) };
      state.simVersion = p.version;
    }
    const r = ML.rng(p.seed || Date.now());
    const gauss = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
    return { sales: state.sim.m.predict(p.X).map((v) => Math.max(50, v + gauss() * state.sim.std)), std: state.sim.std };
  },
};

self.onmessage = (e) => {
  const { id, type, payload } = e.data;
  const send = (kind, data) => self.postMessage({ id, kind, data });
  try {
    const result = jobs[type](payload, send);
    send('done', result);
  } catch (err) {
    send('error', { message: err.message, stack: err.stack });
  }
};

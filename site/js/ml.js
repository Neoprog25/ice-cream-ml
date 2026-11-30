/* Ice Cream ML — brauzer ichidagi ML dvigateli (scikit-learn algoritmlarining JS talqini).
   Window va Web Worker ikkalasida ishlaydi: self.ML */
(function (root) {
  'use strict';

  // ---------- RNG (seed bilan takrorlanadigan) ----------
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  function trainTestSplit(n, testSize, seed) {
    const idx = shuffle(range(n), rng(seed));
    const nTest = Math.round(n * testSize);
    return { test: idx.slice(0, nTest), train: idx.slice(nTest) };
  }

  function kFold(n, k, seed) {
    const idx = shuffle(range(n), rng(seed));
    const folds = range(k).map(() => []);
    idx.forEach((v, i) => folds[i % k].push(v));
    return folds;
  }
  function stratifiedKFold(labels, k, seed) {
    const r = rng(seed);
    const byClass = {};
    labels.forEach((c, i) => (byClass[c] = byClass[c] || []).push(i));
    const folds = range(k).map(() => []);
    let p = 0;
    Object.keys(byClass).sort().forEach((c) => {
      shuffle(byClass[c], r).forEach((i) => { folds[p % k].push(i); p++; });
    });
    return folds;
  }

  // ---------- Scaler ----------
  class StandardScaler {
    fit(X) {
      const d = X[0].length, n = X.length;
      this.mean = new Array(d).fill(0); this.std = new Array(d).fill(0);
      for (const r of X) for (let j = 0; j < d; j++) this.mean[j] += r[j] / n;
      for (const r of X) for (let j = 0; j < d; j++) this.std[j] += (r[j] - this.mean[j]) ** 2 / n;
      this.std = this.std.map((s) => Math.sqrt(s) || 1);
      return this;
    }
    transform(X) { return X.map((r) => r.map((v, j) => (v - this.mean[j]) / this.std[j])); }
  }

  // ---------- Linear algebra ----------
  function solve(A, b) { // Gauss, qisman pivot bilan
    const n = b.length;
    const M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      const piv = M[c][c] || 1e-12;
      for (let r = c + 1; r < n; r++) {
        const f = M[r][c] / piv;
        if (f === 0) continue;
        for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = M[r][n];
      for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
      x[r] = s / (M[r][r] || 1e-12);
    }
    return x;
  }

  class LinearRegression {
    fit(X, y) {
      const n = X.length, d = X[0].length + 1;
      const A = range(d).map(() => new Float64Array(d)), b = new Float64Array(d);
      const row = new Float64Array(d);
      for (let i = 0; i < n; i++) {
        row[0] = 1; for (let j = 1; j < d; j++) row[j] = X[i][j - 1];
        for (let p = 0; p < d; p++) {
          const rp = row[p]; b[p] += rp * y[i];
          const Ap = A[p];
          for (let q = p; q < d; q++) Ap[q] += rp * row[q];
        }
      }
      for (let p = 0; p < d; p++) for (let q = 0; q < p; q++) A[p][q] = A[q][p];
      for (let p = 1; p < d; p++) A[p][p] += 1e-6 * n; // juda kichik ridge (kollinearlik uchun)
      const w = solve(A.map((r) => Array.from(r)), Array.from(b));
      this.intercept = w[0]; this.coef = w.slice(1);
      return this;
    }
    predict(X) { return X.map((r) => r.reduce((s, v, j) => s + v * this.coef[j], this.intercept)); }
  }

  function polyPowers(d, degree) {
    const out = [];
    (function rec(start, cur, left) {
      if (cur.length && cur.length <= degree) out.push(cur.slice());
      if (!left) return;
      for (let j = start; j < d; j++) { cur.push(j); rec(j, cur, left - 1); cur.pop(); }
    })(0, [], degree);
    return out;
  }
  class PolynomialRegression {
    constructor(degree = 3) { this.degree = degree; }
    expand(X) { return X.map((r) => this.powers.map((p) => p.reduce((s, j) => s * r[j], 1))); }
    fit(X, y) {
      this.powers = polyPowers(X[0].length, this.degree);
      const P = this.expand(X);
      this.scaler = new StandardScaler().fit(P);
      this.lr = new LinearRegression().fit(this.scaler.transform(P), y);
      this.nFeatures = this.powers.length;
      return this;
    }
    predict(X) { return this.lr.predict(this.scaler.transform(this.expand(X))); }
  }

  // ---------- KNN ----------
  function kNearest(Xtr, x, k) { // [{i,d}] eng yaqin k ta
    const di = new Float64Array(k).fill(Infinity), ii = new Int32Array(k).fill(-1);
    const dims = x.length;
    for (let i = 0; i < Xtr.length; i++) {
      const r = Xtr[i]; let d = 0;
      for (let j = 0; j < dims; j++) { const t = r[j] - x[j]; d += t * t; }
      if (d < di[k - 1]) {
        let p = k - 1;
        while (p > 0 && di[p - 1] > d) { di[p] = di[p - 1]; ii[p] = ii[p - 1]; p--; }
        di[p] = d; ii[p] = i;
      }
    }
    return { idx: ii, dist: di };
  }
  class KNN {
    constructor(k = 15, task = 'reg') { this.k = k; this.task = task; }
    fit(X, y) { this.scaler = new StandardScaler().fit(X); this.X = this.scaler.transform(X); this.y = y; return this; }
    neighbors(x, k = this.k) { return kNearest(this.X, this.scaler.transform([x])[0], Math.min(k, this.X.length)); }
    predict(X) {
      return this.scaler.transform(X).map((x) => {
        const { idx } = kNearest(this.X, x, Math.min(this.k, this.X.length));
        return aggregate(Array.from(idx).map((i) => this.y[i]), this.task);
      });
    }
  }
  function aggregate(vals, task) {
    if (task === 'reg') return vals.reduce((a, b) => a + b, 0) / vals.length;
    const c = {}; let best = null;
    for (const v of vals) { c[v] = (c[v] || 0) + 1; if (best === null || c[v] > c[best]) best = v; }
    return best;
  }

  // ---------- Decision Tree (CART) ----------
  class DecisionTree {
    constructor(o = {}) {
      this.task = o.task || 'reg';
      this.maxDepth = o.maxDepth == null ? 30 : o.maxDepth;
      this.minLeaf = o.minLeaf || 1;
      this.maxFeatures = o.maxFeatures || null; // RF uchun
      this.seed = o.seed || 1;
    }
    fit(X, y, classes) {
      const n = X.length, d = X[0].length;
      this.d = d; this.r = rng(this.seed);
      this.cols = range(d).map((j) => Float64Array.from(X, (r) => r[j]));
      if (this.task === 'cls') {
        this.classes = classes || [...new Set(y)].sort();
        const map = Object.fromEntries(this.classes.map((c, i) => [c, i]));
        this.y = Int32Array.from(y, (v) => map[v]);
      } else this.y = Float64Array.from(y);
      this.importance = new Float64Array(d);
      this.nNodes = 0;
      this.root = this.grow(Int32Array.from(range(n)), 0);
      const tot = this.importance.reduce((a, b) => a + b, 0) || 1;
      this.importance = Array.from(this.importance, (v) => v / tot);
      delete this.cols; delete this.y;
      return this;
    }
    leafValue(idx) {
      if (this.task === 'reg') { let s = 0; for (const i of idx) s += this.y[i]; return s / idx.length; }
      const c = new Array(this.classes.length).fill(0);
      for (const i of idx) c[this.y[i]]++;
      return c;
    }
    impurity(idx) {
      const m = idx.length;
      if (this.task === 'reg') {
        let s = 0, q = 0; for (const i of idx) { s += this.y[i]; q += this.y[i] ** 2; }
        return q / m - (s / m) ** 2;
      }
      const c = this.leafValue(idx); return 1 - c.reduce((a, v) => a + (v / m) ** 2, 0);
    }
    grow(idx, depth) {
      this.nNodes++;
      const m = idx.length;
      const node = { n: m, value: this.leafValue(idx), imp: this.impurity(idx), depth };
      if (depth >= this.maxDepth || m < 2 * this.minLeaf || node.imp < 1e-12) return node;
      let feats = range(this.d);
      if (this.maxFeatures && this.maxFeatures < this.d) feats = shuffle(feats, this.r).slice(0, this.maxFeatures);
      const best = { gain: 1e-12, f: -1, t: 0, pos: 0, order: null };
      const K = this.task === 'cls' ? this.classes.length : 0;
      for (const f of feats) {
        const col = this.cols[f];
        const order = Array.from(idx).sort((a, b) => col[a] - col[b]);
        if (col[order[0]] === col[order[m - 1]]) continue;
        if (this.task === 'reg') {
          let tS = 0, tQ = 0; for (const i of order) { tS += this.y[i]; tQ += this.y[i] ** 2; }
          let lS = 0, lQ = 0;
          const parent = tQ - tS * tS / m;
          for (let p = 0; p < m - 1; p++) {
            const v = this.y[order[p]]; lS += v; lQ += v * v;
            const nl = p + 1, nr = m - nl;
            if (nl < this.minLeaf || nr < this.minLeaf) continue;
            if (col[order[p]] === col[order[p + 1]]) continue;
            const sse = (lQ - lS * lS / nl) + ((tQ - lQ) - (tS - lS) ** 2 / nr);
            const gain = (parent - sse) / m;
            if (gain > best.gain) Object.assign(best, { gain, f, t: (col[order[p]] + col[order[p + 1]]) / 2, pos: nl, order });
          }
        } else {
          const tot = new Array(K).fill(0); for (const i of order) tot[this.y[i]]++;
          const left = new Array(K).fill(0);
          const pg = 1 - tot.reduce((a, v) => a + (v / m) ** 2, 0);
          for (let p = 0; p < m - 1; p++) {
            left[this.y[order[p]]]++;
            const nl = p + 1, nr = m - nl;
            if (nl < this.minLeaf || nr < this.minLeaf) continue;
            if (col[order[p]] === col[order[p + 1]]) continue;
            let gl = 1, gr = 1;
            for (let c = 0; c < K; c++) { gl -= (left[c] / nl) ** 2; gr -= ((tot[c] - left[c]) / nr) ** 2; }
            const gain = pg - (nl * gl + nr * gr) / m;
            if (gain > best.gain) Object.assign(best, { gain, f, t: (col[order[p]] + col[order[p + 1]]) / 2, pos: nl, order });
          }
        }
      }
      if (best.f < 0) return node;
      this.importance[best.f] += best.gain * m;
      node.f = best.f; node.t = best.t;
      node.left = this.grow(Int32Array.from(best.order.slice(0, best.pos)), depth + 1);
      node.right = this.grow(Int32Array.from(best.order.slice(best.pos)), depth + 1);
      return node;
    }
    leaf(x) { let nd = this.root; while (nd.left) nd = x[nd.f] <= nd.t ? nd.left : nd.right; return nd; }
    predictRaw(x) { return this.leaf(x).value; }
    predict(X) {
      return X.map((x) => {
        const v = this.predictRaw(x);
        if (this.task === 'reg') return v;
        let b = 0; v.forEach((c, i) => { if (c > v[b]) b = i; }); return this.classes[b];
      });
    }
    path(x) { const p = []; let nd = this.root; while (nd.left) { const goLeft = x[nd.f] <= nd.t; p.push({ f: nd.f, t: nd.t, left: goLeft }); nd = goLeft ? nd.left : nd.right; } return { steps: p, leaf: nd }; }
    depth() { const r = (n) => (n.left ? 1 + Math.max(r(n.left), r(n.right)) : 0); return r(this.root); }
    export(maxDepth = 3) { // vizualizatsiya uchun qisqa nusxa
      const r = (n, d) => ({ n: n.n, f: n.f, t: n.t, value: n.value, leaf: !n.left || d >= maxDepth, truncated: !!n.left && d >= maxDepth,
        children: n.left && d < maxDepth ? [r(n.left, d + 1), r(n.right, d + 1)] : null });
      return r(this.root, 0);
    }
  }

  class RandomForest {
    constructor(o = {}) { Object.assign(this, { task: 'reg', nTrees: 30, maxDepth: 10, minLeaf: 1, seed: 42 }, o); }
    fit(X, y, onTree) {
      const r = rng(this.seed), n = X.length, d = X[0].length;
      this.classes = this.task === 'cls' ? [...new Set(y)].sort() : null;
      const mf = this.task === 'cls' ? Math.max(1, Math.round(Math.sqrt(d))) : d;
      this.trees = [];
      for (let t = 0; t < this.nTrees; t++) {
        const bi = Array.from({ length: n }, () => Math.floor(r() * n));
        const tree = new DecisionTree({ task: this.task, maxDepth: this.maxDepth, minLeaf: this.minLeaf, maxFeatures: mf, seed: Math.floor(r() * 1e9) })
          .fit(bi.map((i) => X[i]), bi.map((i) => y[i]), this.classes);
        this.trees.push(tree);
        if (onTree) onTree(t + 1, this.nTrees);
      }
      this.importance = range(d).map((j) => this.trees.reduce((s, tr) => s + tr.importance[j], 0) / this.trees.length);
      return this;
    }
    predict(X) {
      return X.map((x) => {
        if (this.task === 'reg') return this.trees.reduce((s, t) => s + t.predictRaw(x), 0) / this.trees.length;
        const votes = new Array(this.classes.length).fill(0);
        for (const t of this.trees) { const v = t.predictRaw(x); const s = v.reduce((a, b) => a + b, 0); v.forEach((c, i) => (votes[i] += c / s)); }
        let b = 0; votes.forEach((c, i) => { if (c > votes[b]) b = i; }); return this.classes[b];
      });
    }
  }

  // ---------- Metrics ----------
  const metrics = {
    mae: (t, p) => t.reduce((s, v, i) => s + Math.abs(v - p[i]), 0) / t.length,
    mse: (t, p) => t.reduce((s, v, i) => s + (v - p[i]) ** 2, 0) / t.length,
    rmse: (t, p) => Math.sqrt(metrics.mse(t, p)),
    r2: (t, p) => { const m = t.reduce((a, b) => a + b, 0) / t.length; const ss = t.reduce((s, v) => s + (v - m) ** 2, 0); return 1 - metrics.mse(t, p) * t.length / ss; },
    regression(t, p) { return { MAE: this.mae(t, p), MSE: this.mse(t, p), RMSE: this.rmse(t, p), R2: this.r2(t, p) }; },
    confusion(t, p, labels) {
      const m = labels.map(() => labels.map(() => 0)), ix = Object.fromEntries(labels.map((l, i) => [l, i]));
      t.forEach((v, i) => m[ix[v]][ix[p[i]]]++); return m;
    },
    classification(t, p, labels) {
      const cm = this.confusion(t, p, labels), K = labels.length;
      const per = labels.map((l, i) => {
        const tp = cm[i][i], fp = range(K).reduce((s, r) => s + (r !== i ? cm[r][i] : 0), 0), fn = cm[i].reduce((a, b) => a + b, 0) - tp;
        const precision = tp + fp ? tp / (tp + fp) : 0, recall = tp + fn ? tp / (tp + fn) : 0;
        return { label: l, tp, fp, fn, precision, recall, f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0 };
      });
      const avg = (k) => per.reduce((s, c) => s + c[k], 0) / K;
      return { Accuracy: range(K).reduce((s, i) => s + cm[i][i], 0) / t.length, Precision: avg('precision'), Recall: avg('recall'), F1: avg('f1'), confusion: cm, perClass: per };
    },
  };

  root.ML = { rng, shuffle, range, trainTestSplit, kFold, stratifiedKFold, StandardScaler, LinearRegression, PolynomialRegression, KNN, kNearest, DecisionTree, RandomForest, metrics, solve };
})(typeof self !== 'undefined' ? self : globalThis);

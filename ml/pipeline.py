"""
Ice Cream Sales — Data Cleaning + ML pipeline (scikit-learn).

Ishga tushirish:  python ml/pipeline.py
Natija:
  site/data/raw.csv        — asl (xom) dataset (saytdagi tozalash animatsiyasi uchun)
  site/data/clean.csv      — 100% toza dataset
  site/data/report.json    — tozalash qadamlari, sklearn natijalari (sayt shu bilan JS natijalarini solishtiradi)
"""
import json
import shutil
import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, mean_absolute_error,
                             mean_squared_error, precision_score, r2_score, recall_score)
from sklearn.model_selection import (GridSearchCV, KFold, RandomizedSearchCV, StratifiedKFold,
                                     cross_val_score, train_test_split)
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data_raw" / "Ice-cream-sales-dataset.csv"
if not RAW.exists():  # repo'da xom CSV site/data/raw.csv sifatida saqlangan
    RAW = ROOT / "site" / "data" / "raw.csv"
OUT = ROOT / "site" / "data"
OUT.mkdir(parents=True, exist_ok=True)

SEED = 42
RAIN_ORDER = ["None", "Light", "Moderate", "Heavy", "Extreme"]
FEATURES = ["Temperature", "Humidity", "Is_Weekend", "Rain_Code"]
TARGET = "Sales_Revenue"
LEVELS = ["Low", "Medium", "High"]


def mm_to_category(mm: float) -> str:
    """Yomg'ir intensivligi (mm/soat) -> kategoriya (meteorologik shkala)."""
    if mm <= 0:
        return "None"
    if mm < 2.5:
        return "Light"
    if mm < 10:
        return "Moderate"
    if mm < 50:
        return "Heavy"
    return "Extreme"


def snapshot(df: pd.DataFrame) -> dict:
    return {
        "rows": int(len(df)),
        "nan": {c: int(df[c].isna().sum()) for c in df.columns},
        "duplicates": int(df.duplicated().sum()),
    }


# ---------------------------------------------------------------- 1. CLEANING
steps = []

naive = pd.read_csv(RAW)  # pandas default: "None" -> NaN (tuzoq!)
df = pd.read_csv(RAW, keep_default_na=False, na_values=[""])
raw_rows = len(df)
steps.append({
    "id": "load", "title": "Yuklash va 'None' tuzog'i",
    "detail": "pandas odatiy holatda 'None' matnini NaN deb o'qiydi. Aslida bu 'yomg'ir yo'q' degani. "
              "keep_default_na=False bilan o'qib, uni kategoriya sifatida saqlaymiz.",
    "naive_rain_nan": int(naive["Rainfall_Intensity"].isna().sum()),
    "real_rain_nan": int(df["Rainfall_Intensity"].isna().sum()),
    "after": snapshot(df),
})

# 2. mixed types in Rainfall
is_mm = df["Rainfall_Intensity"].astype(str).str.endswith("mm")
mm_vals = df.loc[is_mm, "Rainfall_Intensity"].str[:-2].astype(float)
examples = df.loc[is_mm, "Rainfall_Intensity"].head(6).tolist()
df.loc[is_mm, "Rainfall_Intensity"] = mm_vals.map(mm_to_category)
steps.append({
    "id": "types", "title": "Aralash tiplarni tuzatish",
    "detail": "Rainfall_Intensity ustunida '25.5mm' kabi sonli yozuvlar bor. Ularni meteorologik shkala bo'yicha "
              "kategoriyaga aylantiramiz: <2.5 Light, 2.5–10 Moderate, 10–50 Heavy, ≥50 Extreme.",
    "fixed": int(is_mm.sum()), "examples": examples,
    "mapped": df.loc[is_mm, "Rainfall_Intensity"].value_counts().to_dict(),
    "after": snapshot(df),
})

# 3. duplicates
dups = int(df.duplicated().sum())
df = df.drop_duplicates().reset_index(drop=True)
steps.append({
    "id": "dups", "title": "Dublikatlarni o'chirish",
    "detail": "Bir xil qatorlar modelni bitta kunga ortiqcha 'ishontiradi'. drop_duplicates() bilan o'chiramiz.",
    "removed": dups, "after": snapshot(df),
})

# 4. missing values
nan_before = {c: int(df[c].isna().sum()) for c in df.columns}
rows_before = len(df)
df = df.dropna().reset_index(drop=True)
steps.append({
    "id": "nan", "title": "Bo'sh qiymatlar (NaN)",
    "detail": "Target (Sales_Revenue) bo'sh bo'lsa, uni to'ldirib bo'lmaydi — o'chiramiz. Temperature va Humidity "
              "boshqa ustunlar bilan bog'liq emas, median bilan to'ldirish soxta qiymat yaratadi. NaN qatorlar ~5%, "
              "shuning uchun ularni o'chirish eng toza yo'l.",
    "nan_before": nan_before, "removed": rows_before - len(df),
    "after": snapshot(df),
})

# 5. outliers
t_bad = (df["Temperature"] < -5) | (df["Temperature"] > 45)
t_removed = int(t_bad.sum())
df = df[~t_bad].reset_index(drop=True)
q1, q3 = df[TARGET].quantile([0.25, 0.75])
iqr = q3 - q1
hi = q3 + 3 * iqr
lo = q1 - 3 * iqr
s_bad = (df[TARGET] > hi) | (df[TARGET] < lo)
s_removed = int(s_bad.sum())
outlier_examples = df.loc[s_bad, TARGET].round(1).head(8).tolist()
df = df[~s_bad].reset_index(drop=True)
hq1, hq3 = df["Humidity"].quantile([0.25, 0.75])
h_iqr_flag = int(((df["Humidity"] < hq1 - 1.5 * (hq3 - hq1)) | (df["Humidity"] > hq3 + 1.5 * (hq3 - hq1))).sum())
steps.append({
    "id": "outliers", "title": "Outlierlar",
    "detail": "Temperature: dataset tavsifi bo'yicha qiymat −5…45°C oralig'ida bo'lishi kerak, tashqaridagilar sensor xatosi. "
              "Sales_Revenue: Tukey 'far-out' qoidasi (Q3 + 3·IQR). Humidity'da IQR ba'zi qiymatlarni belgilaydi, lekin "
              "ular 20–100% fizik chegarada, ya'ni haqiqiy qiymatlar, shuning uchun qoldiramiz.",
    "temp_removed": t_removed, "sales_removed": s_removed, "sales_fence": [round(lo, 2), round(hi, 2)],
    "sales_examples": outlier_examples, "humidity_iqr_flagged_kept": h_iqr_flag,
    "after": snapshot(df),
})

# 6. encoding + final dtypes
df["Rainfall_Intensity"] = df["Rainfall_Intensity"].astype(str).str.strip().str.capitalize()
assert set(df["Rainfall_Intensity"]) <= set(RAIN_ORDER), set(df["Rainfall_Intensity"])
df["Rain_Code"] = df["Rainfall_Intensity"].map({k: i for i, k in enumerate(RAIN_ORDER)}).astype(int)
df["Is_Weekend"] = df["Is_Weekend"].astype(int)
for c in ["Temperature", "Humidity", TARGET]:
    df[c] = df[c].astype(float).round(4)
df = df.drop_duplicates().reset_index(drop=True)
tert = df[TARGET].quantile([1 / 3, 2 / 3]).round(2).tolist()
df["Sales_Level"] = pd.cut(df[TARGET], [-np.inf, tert[0], tert[1], np.inf], labels=LEVELS).astype(str)
steps.append({
    "id": "encode", "title": "Encoding va yangi ustunlar",
    "detail": "Rainfall_Intensity tartibli kategoriya: None=0, Light=1, Moderate=2, Heavy=3, Extreme=4 (Rain_Code). "
              "Klassifikatsiya uchun Sales_Level yaratamiz: tushum tertillar bo'yicha Low / Medium / High.",
    "rain_map": {k: i for i, k in enumerate(RAIN_ORDER)}, "level_cuts": tert,
    "after": snapshot(df),
})

# 7. validation — 100% clean
checks = {
    "no_nan": bool(df.isna().sum().sum() == 0),
    "no_duplicates": bool(df.duplicated().sum() == 0),
    "temperature_range": bool(df["Temperature"].between(-5, 45).all()),
    "humidity_range": bool(df["Humidity"].between(20, 100).all()),
    "weekend_binary": bool(df["Is_Weekend"].isin([0, 1]).all()),
    "rain_valid": bool(df["Rainfall_Intensity"].isin(RAIN_ORDER).all()),
    "sales_positive": bool((df[TARGET] > 0).all()),
    "sales_in_fence": bool(df[TARGET].between(lo, hi).all()),
}
assert all(checks.values()), checks
steps.append({"id": "validate", "title": "Yakuniy tekshiruv", "checks": checks, "after": snapshot(df)})

if RAW.resolve() != (OUT / "raw.csv").resolve():
    shutil.copy(RAW, OUT / "raw.csv")
df.to_csv(OUT / "clean.csv", index=False, lineterminator="\n")
print(f"Clean: {raw_rows} -> {len(df)} rows; checks OK")

# ---------------------------------------------------------------- 2. MODELS
X = df[FEATURES].to_numpy(dtype=float)
y = df[TARGET].to_numpy(dtype=float)
yc = df["Sales_Level"].to_numpy(dtype=object)
Xtr, Xte, ytr, yte, yctr, ycte = train_test_split(X, y, yc, test_size=0.2, random_state=SEED)


def reg_metrics(t, p):
    mse = mean_squared_error(t, p)
    return {"MAE": mean_absolute_error(t, p), "MSE": mse, "RMSE": float(np.sqrt(mse)), "R2": r2_score(t, p)}


def timed(fn):
    t0 = time.perf_counter()
    out = fn()
    return out, round(time.perf_counter() - t0, 3)


reg_models = {
    "Linear Regression": LinearRegression(),
    "Polynomial Regression (deg 3)": make_pipeline(PolynomialFeatures(3), StandardScaler(), LinearRegression()),
    "Decision Tree": DecisionTreeRegressor(max_depth=8, random_state=SEED),
    "KNN": make_pipeline(StandardScaler(), KNeighborsRegressor(n_neighbors=15)),
    "Random Forest": RandomForestRegressor(n_estimators=100, max_depth=10, random_state=SEED, n_jobs=-1),
}
regression = {}
for name, m in reg_models.items():
    _, sec = timed(lambda: m.fit(Xtr, ytr))
    regression[name] = {**reg_metrics(yte, m.predict(Xte)), "fit_seconds": sec}
    print("REG", name, {k: round(v, 3) for k, v in regression[name].items()})

poly_curve = []
for d in range(1, 7):
    m = make_pipeline(PolynomialFeatures(d), StandardScaler(), LinearRegression()).fit(Xtr, ytr)
    poly_curve.append({"degree": d, "train_RMSE": float(np.sqrt(mean_squared_error(ytr, m.predict(Xtr)))),
                       "test_RMSE": float(np.sqrt(mean_squared_error(yte, m.predict(Xte))))})

cls_models = {
    "Decision Tree": DecisionTreeClassifier(max_depth=8, random_state=SEED),
    "KNN": make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=15)),
    "Random Forest": RandomForestClassifier(n_estimators=100, max_depth=10, random_state=SEED, n_jobs=-1),
}
classification = {}
for name, m in cls_models.items():
    m.fit(Xtr, yctr)
    p = m.predict(Xte)
    classification[name] = {
        "Accuracy": accuracy_score(ycte, p),
        "Precision": precision_score(ycte, p, average="macro"),
        "Recall": recall_score(ycte, p, average="macro"),
        "F1": f1_score(ycte, p, average="macro"),
        "confusion": confusion_matrix(ycte, p, labels=LEVELS).tolist(),
    }
    print("CLS", name, {k: round(v, 3) for k, v in classification[name].items() if k != "confusion"})
importance = dict(zip(FEATURES, cls_models["Random Forest"].feature_importances_.round(4).tolist()))

cv = {}
kf = StratifiedKFold(5, shuffle=True, random_state=SEED)
for name, m in cls_models.items():
    sc = cross_val_score(m, X, yc, cv=kf, scoring="accuracy", n_jobs=-1)
    cv[name] = {"folds": sc.tolist(), "mean": float(sc.mean()), "std": float(sc.std())}
cvr = cross_val_score(reg_models["Polynomial Regression (deg 3)"], X, y, cv=KFold(5, shuffle=True, random_state=SEED),
                      scoring="neg_root_mean_squared_error")
cv["Polynomial Regression (deg 3) RMSE"] = {"folds": (-cvr).tolist(), "mean": float(-cvr.mean()), "std": float(cvr.std())}

grid = GridSearchCV(DecisionTreeClassifier(random_state=SEED),
                    {"max_depth": [2, 4, 6, 8, 10, 12], "min_samples_leaf": [1, 5, 10, 20, 50]},
                    cv=5, scoring="accuracy", n_jobs=-1)
(_, gsec) = timed(lambda: grid.fit(Xtr, yctr))
rand = RandomizedSearchCV(DecisionTreeClassifier(random_state=SEED),
                          {"max_depth": list(range(2, 13)), "min_samples_leaf": list(range(1, 51))},
                          n_iter=10, cv=5, scoring="accuracy", random_state=SEED, n_jobs=-1)
(_, rsec) = timed(lambda: rand.fit(Xtr, yctr))
search = {
    "grid": {"best_params": grid.best_params_, "best_cv": grid.best_score_, "test": grid.score(Xte, ycte),
             "fits": len(grid.cv_results_["params"]) * 5, "seconds": gsec,
             "table": [{**p, "score": s} for p, s in zip(grid.cv_results_["params"], grid.cv_results_["mean_test_score"])]},
    "random": {"best_params": rand.best_params_, "best_cv": rand.best_score_, "test": rand.score(Xte, ycte),
               "fits": 10 * 5, "seconds": rsec,
               "table": [{**p, "score": s} for p, s in zip(rand.cv_results_["params"], rand.cv_results_["mean_test_score"])]},
}
print("GRID", grid.best_params_, round(grid.best_score_, 4), "RANDOM", rand.best_params_, round(rand.best_score_, 4))


def clean_json(o):
    if isinstance(o, dict):
        return {str(k): clean_json(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean_json(v) for v in o]
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.floating, float)):
        return round(float(o), 4)
    return o


report = {
    "source": "kaggle.com/datasets/faraabbasi/ice-cream-sales-dataset (MIT)",
    "raw_rows": raw_rows, "clean_rows": len(df), "features": FEATURES, "target": TARGET,
    "levels": LEVELS, "rain_order": RAIN_ORDER, "split": {"test_size": 0.2, "random_state": SEED,
                                                          "train": len(Xtr), "test": len(Xte)},
    "steps": steps, "sklearn": {"regression": regression, "poly_curve": poly_curve, "classification": classification,
                                "importance": importance, "cv": cv, "search": search},
}
(OUT / "report.json").write_text(json.dumps(clean_json(report), ensure_ascii=False, indent=1), encoding="utf-8")
print("report.json written")

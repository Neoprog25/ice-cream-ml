# 🍦 Ice Cream ML Lab

Machine Learning uy vazifasi. Kaggle'dagi [Ice Cream Sales](https://www.kaggle.com/datasets/faraabbasi/ice-cream-sales-dataset) dataseti (MIT litsenziyasi) asosida qilingan interaktiv sayt va 3D o'yin.

## Saytda nima bor

| Bo'lim | Mazmuni |
|---|---|
| 📊 Dataset (EDA) | Ustunlar, histogrammalar, scatter, box plot, korrelyatsiya matritsasi |
| 🧹 Data Cleaning | 7 qadam animatsiya bilan: `None` tuzog'i, aralash tiplar (`25.5mm`), dublikatlar, NaN, outlierlar, encoding, yakuniy tekshiruv |
| ✏️ Dataset muharriri | Katakni qo'lda tahrirlash, qator qo'shish/o'chirish, filtr, saralash, undo/redo, ommaviy o'zgartirish, 🎲 random tugmalari, CSV yuklab olish/yuklash |
| 📈 Regression | Linear, Polynomial, Decision Tree, KNN, Random Forest · MAE, MSE, RMSE, R² |
| 🎯 Classification | Decision Tree, KNN, Random Forest · Confusion Matrix, Accuracy, Precision, Recall, F1 |
| 🔁 Cross-Validation | K-Fold animatsiyasi |
| 🎛 Grid / Random Search | GridSearchCV va RandomizedSearchCV taqqoslash |
| 🏆 Natijalar | Reyting va xulosa |
| 🔮 Bashorat | Ob-havo bo'yicha tushum bashorati |
| 🎮 3D o'yin | Muzqaymoq do'koni: 5 missiya (Three.js) |

## Data Cleaning natijasi

`20 100` xom qator → `18 973` toza qator: 99 dublikat, 956 NaN qator, 19 harorat outlieri, 53 tushum outlieri olib tashlandi, 1 005 ta `"mm"` yozuv kategoriyaga aylantirildi. Yakuniy 8 ta tekshiruv: 0 NaN, 0 dublikat, hamma qiymat chegarada.

## Tuzilma

```
ml/pipeline.py      Python: tozalash + scikit-learn modellar → site/data/
site/index.html     Sayt
site/game.html      3D o'yin
site/js/ml.js       Brauzer ichidagi ML algoritmlar (sklearn'ning JS talqini)
site/js/worker.js   Modellarni fonda o'qitadi (Web Worker)
site/data/          raw.csv, clean.csv, report.json
```

## Lokal ishga tushirish

```
pip install pandas scikit-learn
python ml/pipeline.py
python -m http.server 8000 --directory site
```

Keyin brauzerda `http://localhost:8000` manzilini oching.

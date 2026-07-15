# 📦 Dataset Setup Guide — AIoT Accident Detection

## Required Structure

```
backend/python/dataset/
├── train/
│   ├── accident/    ← 200–500 accident images
│   └── normal/      ← 200–500 normal road images
└── val/
    ├── accident/    ← 50–100 accident images
    └── normal/      ← 50–100 normal road images
```

---

## Option 1 — Kaggle Dataset (Recommended)

1. Go to: https://www.kaggle.com/datasets/ckay16/accident-detection-from-cctv-footage
2. Download and extract the zip
3. The dataset already has `accident/` and `non-accident/` folders
4. Copy images:
   - `accident/` images → split 80% into `train/accident/`, 20% into `val/accident/`
   - `non-accident/` images → split 80% into `train/normal/`, 20% into `val/normal/`

**Quick split script:**
```python
import os, shutil, random
from pathlib import Path

def split_dataset(src_folder, train_dst, val_dst, val_ratio=0.2):
    images = list(Path(src_folder).glob("*.jpg")) + list(Path(src_folder).glob("*.png"))
    random.shuffle(images)
    split = int(len(images) * (1 - val_ratio))
    
    os.makedirs(train_dst, exist_ok=True)
    os.makedirs(val_dst, exist_ok=True)
    
    for img in images[:split]:
        shutil.copy(img, train_dst)
    for img in images[split:]:
        shutil.copy(img, val_dst)
    
    print(f"Train: {split}, Val: {len(images)-split}")

split_dataset("kaggle/accident",     "dataset/train/accident", "dataset/val/accident")
split_dataset("kaggle/non-accident", "dataset/train/normal",   "dataset/val/normal")
```

---

## Option 2 — Manual Collection

### Accident Images (train/accident/ and val/accident/)
- Download crash/accident video clips from YouTube
- Take screenshots every 2–3 seconds during crash moments
- Sources: dashcam footage, CCTV compilations, news clips
- **Target: 200+ images minimum**

### Normal Road Images (train/normal/ and val/normal/)
These are the MOST IMPORTANT to get right — they fix your false positive problem!

- Take photos with your own phone of:
  - Empty roads, streets, highways
  - Normal traffic (cars driving normally)
  - Parking lots, intersections
  - Various weather conditions (sunny, cloudy, rainy)
  - Day AND night shots
- Download from Google Images: "normal road", "traffic", "highway", "street"
- **Target: Equal to accident count**

---

## ⚠️ IMPORTANT: Balance Your Dataset

The #1 cause of "detects everything as accident" is **imbalanced data**.

| ❌ Bad (causes false positives) | ✅ Good |
|---|---|
| 500 accident images | 300 accident images |
| 50 normal images | 300 normal images |

If you have more accident images, either:
- Add more normal images, OR
- Delete some accident images to match counts

---

## Minimum Viable Dataset

If you're in a hurry, this is enough to get started:

```
train/accident/  → 150 images
train/normal/    → 150 images
val/accident/    → 40 images  
val/normal/      → 40 images
```

---

## After Setup, Run:

```bash
cd backend/python
python train.py
```

Training takes ~10–20 minutes on CPU, ~5 min on GPU.

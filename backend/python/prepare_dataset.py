#!/usr/bin/env python3
"""
prepare_dataset.py — Extract and organize the Kaggle accident dataset
Run from backend/python/:  python prepare_dataset.py
"""

import os
import shutil
import random
import zipfile
from pathlib import Path

random.seed(42)

BASE_DIR    = Path(__file__).parent
ZIP_PATH    = BASE_DIR / "accident-detection-from-cctv-footage.zip"
EXTRACT_DIR = BASE_DIR / "_extracted"
DATASET_DIR = BASE_DIR / "dataset"

VAL_RATIO = 0.2


def find_images(folder: Path):
    exts = ["*.jpg", "*.jpeg", "*.png", "*.JPG", "*.JPEG", "*.PNG"]
    imgs = []
    for ext in exts:
        imgs.extend(folder.rglob(ext))
    return imgs


def copy_split(images, train_dst: Path, val_dst: Path):
    random.shuffle(images)
    split      = int(len(images) * (1 - VAL_RATIO))
    train_imgs = images[:split]
    val_imgs   = images[split:]

    train_dst.mkdir(parents=True, exist_ok=True)
    val_dst.mkdir(parents=True, exist_ok=True)

    for i, img in enumerate(train_imgs):
        shutil.copy(img, train_dst / f"{i:05d}{img.suffix.lower()}")
    for i, img in enumerate(val_imgs):
        shutil.copy(img, val_dst / f"{i:05d}{img.suffix.lower()}")

    return len(train_imgs), len(val_imgs)


def main():
    print("=" * 60)
    print("AIoT Dataset Preparation")
    print("=" * 60)

    # ── Find zip ──────────────────────────────────────────────────────────
    zip_to_use = None
    if ZIP_PATH.exists():
        zip_to_use = ZIP_PATH
    else:
        zips = list(BASE_DIR.glob("*.zip"))
        if zips:
            zip_to_use = zips[0]

    if not zip_to_use:
        print(f"\n❌  No zip found in {BASE_DIR}")
        print("    Download from: https://www.kaggle.com/datasets/ckay16/accident-detection-from-cctv-footage")
        return

    print(f"✅  Found: {zip_to_use.name}")

    # ── Extract ───────────────────────────────────────────────────────────
    if EXTRACT_DIR.exists():
        print("ℹ️   Already extracted, skipping ...")
    else:
        print(f"\n📦  Extracting {zip_to_use.name} ...")
        with zipfile.ZipFile(zip_to_use, "r") as z:
            z.extractall(EXTRACT_DIR)
        print(f"✅  Extracted to {EXTRACT_DIR}")

    # ── Find ALL folders with images and print them ───────────────────────
    print("\n🔍  All folders with images inside zip:")
    all_dirs = [d for d in EXTRACT_DIR.rglob("*") if d.is_dir()]
    for d in sorted(all_dirs):
        imgs = find_images(d)
        # Only show leaf folders (those that directly contain images)
        direct_imgs = [f for f in d.iterdir() if f.suffix.lower() in
                       [".jpg", ".jpeg", ".png"]]
        if direct_imgs:
            print(f"    [{len(direct_imgs):4d} images]  {d.relative_to(EXTRACT_DIR)}")

    # ── Match folders using flexible name logic ───────────────────────────
    # Key fix: "Non Accident" contains "non" → treat as NORMAL
    # We check "non" FIRST so it wins over "accident"
    accident_imgs = []
    normal_imgs   = []

    for folder in all_dirs:
        name = folder.name.lower().strip()

        # Only process leaf folders (directly contain images)
        direct_imgs = [f for f in folder.iterdir()
                       if f.is_file() and f.suffix.lower() in [".jpg", ".jpeg", ".png"]]
        if not direct_imgs:
            continue

        # "Non Accident", "non-accident", "non_accident" → NORMAL
        if "non" in name:
            print(f"  → NORMAL:   '{folder.name}' ({len(direct_imgs)} images)")
            normal_imgs.extend(direct_imgs)

        # "Accident", "accident" (without "non") → ACCIDENT
        elif "accident" in name or "crash" in name or "collision" in name:
            print(f"  → ACCIDENT: '{folder.name}' ({len(direct_imgs)} images)")
            accident_imgs.extend(direct_imgs)

    # Deduplicate
    accident_imgs = list(set(accident_imgs))
    normal_imgs   = list(set(normal_imgs))

    print(f"\n  Total accident images: {len(accident_imgs)}")
    print(f"  Total normal images:   {len(normal_imgs)}")

    if not accident_imgs:
        print("\n❌  No accident images found. Folder names in your zip:")
        for d in all_dirs:
            print(f"    {d.relative_to(EXTRACT_DIR)}")
        return

    if not normal_imgs:
        print("\n❌  No normal images found. Folder names in your zip:")
        for d in all_dirs:
            print(f"    {d.relative_to(EXTRACT_DIR)}")
        return

    # ── Balance ───────────────────────────────────────────────────────────
    min_count = min(len(accident_imgs), len(normal_imgs))
    print(f"\n⚖️   Balancing to {min_count} images per class ...")
    accident_imgs = random.sample(accident_imgs, min_count)
    normal_imgs   = random.sample(normal_imgs,   min_count)

    # ── Copy into dataset/ ────────────────────────────────────────────────
    print(f"\n📁  Building dataset/ structure ...")
    if DATASET_DIR.exists():
        print("    Removing old dataset/ ...")
        shutil.rmtree(DATASET_DIR)

    a_train, a_val = copy_split(
        accident_imgs,
        DATASET_DIR / "train" / "accident",
        DATASET_DIR / "val"   / "accident",
    )
    n_train, n_val = copy_split(
        normal_imgs,
        DATASET_DIR / "train" / "normal",
        DATASET_DIR / "val"   / "normal",
    )

    print(f"""
✅  Dataset ready!

   dataset/
   ├── train/
   │   ├── accident/  {a_train} images
   │   └── normal/    {n_train} images
   └── val/
       ├── accident/  {a_val} images
       └── normal/    {n_val} images

   Total: {a_train + n_train + a_val + n_val} images

Now run:
   python train.py
""")


if __name__ == "__main__":
    main()
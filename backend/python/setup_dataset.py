#!/usr/bin/env python3
"""
setup_dataset.py — One-click dataset downloader
================================================
Run this ONCE to download and set up the Kaggle dataset.

Usage:
  python setup_dataset.py

It will:
  1. Install kaggle if missing
  2. Guide you to get your API key
  3. Download the dataset
  4. Unzip into dataset_raw/
"""

import os
import sys
import subprocess
import zipfile
import json
from pathlib import Path

BASE_DIR   = Path(__file__).parent
KAGGLE_DIR = Path.home() / ".kaggle"
KAGGLE_JSON = KAGGLE_DIR / "kaggle.json"
ZIP_FILE   = BASE_DIR / "accident-detection-from-cctv-footage.zip"
RAW_DIR    = BASE_DIR / "dataset_raw"

DATASET_SLUG = "ckay16/accident-detection-from-cctv-footage"

def run(cmd, **kwargs):
    return subprocess.run(cmd, shell=True, check=True, **kwargs)

def install_kaggle():
    print("[1/4] Installing kaggle CLI...")
    run(f"{sys.executable} -m pip install kaggle --quiet")
    print("      ✅ kaggle installed")

def setup_api_key():
    if KAGGLE_JSON.exists():
        print(f"[2/4] kaggle.json found at {KAGGLE_JSON} ✅")
        return

    print("\n[2/4] kaggle.json NOT found. Let's set it up.")
    print("""
  Steps to get your Kaggle API key:
  ──────────────────────────────────
  1. Go to: https://www.kaggle.com/settings
  2. Scroll to "API" section
  3. Click "Create New Token"
  4. This downloads kaggle.json to your Downloads folder

  Now paste the contents here.
  It looks like: {"username":"yourname","key":"xxxxxxxxxxxxxx"}
""")

    api_json = input("  Paste your kaggle.json contents here: ").strip()

    try:
        data = json.loads(api_json)
        assert "username" in data and "key" in data
    except Exception:
        print("  ❌ Invalid JSON. Please paste the exact contents of kaggle.json")
        sys.exit(1)

    KAGGLE_DIR.mkdir(exist_ok=True)
    KAGGLE_JSON.write_text(json.dumps(data))
    os.chmod(KAGGLE_JSON, 0o600)
    print(f"  ✅ kaggle.json saved to {KAGGLE_JSON}")

def download_dataset():
    if ZIP_FILE.exists():
        print(f"[3/4] ZIP already downloaded: {ZIP_FILE} ✅")
        return

    print(f"\n[3/4] Downloading dataset from Kaggle...")
    print(f"      {DATASET_SLUG}")
    run(f"kaggle datasets download -d {DATASET_SLUG} -p {BASE_DIR}")
    print("      ✅ Download complete")

def unzip_dataset():
    if RAW_DIR.exists() and any(RAW_DIR.iterdir()):
        print(f"[4/4] dataset_raw/ already exists ✅")
        return

    print(f"\n[4/4] Unzipping dataset...")
    RAW_DIR.mkdir(exist_ok=True)

    with zipfile.ZipFile(ZIP_FILE, 'r') as zf:
        zf.extractall(RAW_DIR)

    print(f"      ✅ Extracted to {RAW_DIR}")

    # Show what we got
    print("\n  Contents of dataset_raw/:")
    for p in sorted(RAW_DIR.iterdir()):
        count = len(list(p.glob("*"))) if p.is_dir() else ""
        print(f"    {p.name}/  ({count} files)")

def main():
    print("=" * 55)
    print("  AIoT Dataset Setup — Kaggle Downloader")
    print("=" * 55)

    install_kaggle()
    setup_api_key()
    download_dataset()
    unzip_dataset()

    print(f"""
✅  Dataset ready!

Next steps:
  python train.py       ← train YOLOv8 model (~2-3 hrs CPU)
  uvicorn app:app --reload --port 8000  ← start API after training
""")

if __name__ == "__main__":
    main()

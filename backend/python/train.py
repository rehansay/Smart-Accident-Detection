#!/usr/bin/env python3
"""
train.py — AIoT Accident Detection (Optimized for small datasets)
=================================================================
Tuned for ~369 images per class using:
- Heavy augmentation (makes 369 feel like 3000+)
- MobileNetV2 transfer learning
- Class weights for imbalance
- Lower thresholds for real-world webcam detection
"""

import os
import sys
import numpy as np
from pathlib import Path

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

import tensorflow as tf
from tensorflow.keras import layers, models, callbacks
from tensorflow.keras.applications import MobileNetV2
from tensorflow.keras.preprocessing.image import ImageDataGenerator

# ── Config ────────────────────────────────────────────────────────────────
BASE_DIR    = Path(__file__).parent
DATASET_DIR = BASE_DIR / "dataset"
TRAIN_DIR   = DATASET_DIR / "train"
VAL_DIR     = DATASET_DIR / "val"
MODEL_PATH  = BASE_DIR / "model.h5"

IMG_SIZE   = 224
BATCH_SIZE = 16
SEED       = 42

# ── Phase epochs (reduced for small dataset to avoid overfitting) ─────────
PHASE1_EPOCHS = 15   # head only
PHASE2_EPOCHS = 20   # fine-tune


# ═══════════════════════════════════════════════════════════════════════════
# VALIDATION
# ═══════════════════════════════════════════════════════════════════════════

def validate_dataset():
    counts = {}
    errors = []

    for split, split_dir in [("train", TRAIN_DIR), ("val", VAL_DIR)]:
        counts[split] = {}
        for cls in ["accident", "normal"]:
            cls_dir = split_dir / cls
            if not cls_dir.exists():
                errors.append(f"Missing folder: {cls_dir}")
                counts[split][cls] = 0
            else:
                n = len(list(cls_dir.glob("*.jpg")) +
                        list(cls_dir.glob("*.jpeg")) +
                        list(cls_dir.glob("*.png")))
                counts[split][cls] = n
                status = "✅" if n > 0 else "❌"
                print(f"  {status}  {split}/{cls}: {n} images")

    if errors:
        for e in errors:
            print(f"\n❌  {e}")
        sys.exit(1)

    # Warn on imbalance
    for split in ["train", "val"]:
        a = counts[split]["accident"]
        n = counts[split]["normal"]
        if a == 0 or n == 0:
            print(f"\n❌  {split} set has empty class — cannot train!")
            sys.exit(1)
        ratio = max(a, n) / min(a, n)
        if ratio > 2:
            print(f"\n⚠️   {split} imbalanced: accident={a}, normal={n} (ratio {ratio:.1f}x)")

    return counts


# ═══════════════════════════════════════════════════════════════════════════
# DATA GENERATORS — aggressive augmentation for small dataset
# ═══════════════════════════════════════════════════════════════════════════

def build_generators():
    # Very aggressive augmentation — key to making 369 images work well
    train_datagen = ImageDataGenerator(
        rescale=1.0 / 255,
        rotation_range=20,
        width_shift_range=0.15,
        height_shift_range=0.15,
        shear_range=0.1,
        zoom_range=0.2,
        horizontal_flip=True,
        vertical_flip=False,
        brightness_range=[0.5, 1.5],    # simulate day/night/overcast
        channel_shift_range=30.0,       # simulate different camera colours
        fill_mode="nearest",
    )

    val_datagen = ImageDataGenerator(rescale=1.0 / 255)

    train_gen = train_datagen.flow_from_directory(
        str(TRAIN_DIR),
        target_size=(IMG_SIZE, IMG_SIZE),
        batch_size=BATCH_SIZE,
        class_mode="binary",
        classes=["normal", "accident"],  # 0=normal, 1=accident
        seed=SEED,
        shuffle=True,
    )

    val_gen = val_datagen.flow_from_directory(
        str(VAL_DIR),
        target_size=(IMG_SIZE, IMG_SIZE),
        batch_size=BATCH_SIZE,
        class_mode="binary",
        classes=["normal", "accident"],
        seed=SEED,
        shuffle=False,
    )

    print(f"\n  Class map : {train_gen.class_indices}  (1 = accident)")
    print(f"  Train     : {train_gen.samples} images")
    print(f"  Val       : {val_gen.samples} images\n")

    return train_gen, val_gen


# ═══════════════════════════════════════════════════════════════════════════
# CLASS WEIGHTS — compensate for any imbalance
# ═══════════════════════════════════════════════════════════════════════════

def compute_class_weights(train_gen):
    labels = train_gen.classes
    n_total   = len(labels)
    n_normal  = np.sum(labels == 0)
    n_accident = np.sum(labels == 1)

    # Sklearn formula: total / (n_classes * n_per_class)
    w_normal   = n_total / (2 * n_normal)   if n_normal   > 0 else 1.0
    w_accident = n_total / (2 * n_accident) if n_accident > 0 else 1.0

    # Boost accident class weight by 1.5x so model is accident-sensitive
    w_accident *= 1.5

    print(f"  Class weights → normal: {w_normal:.2f}  accident: {w_accident:.2f}")
    return {0: w_normal, 1: w_accident}


# ═══════════════════════════════════════════════════════════════════════════
# MODEL
# ═══════════════════════════════════════════════════════════════════════════

def build_model():
    base = MobileNetV2(
        input_shape=(IMG_SIZE, IMG_SIZE, 3),
        include_top=False,
        weights="imagenet",
        pooling="avg",
    )
    base.trainable = False

    model = models.Sequential([
        base,
        layers.Dense(256, activation="relu"),
        layers.BatchNormalization(),
        layers.Dropout(0.4),
        layers.Dense(64, activation="relu"),
        layers.BatchNormalization(),
        layers.Dropout(0.3),
        layers.Dense(1, activation="sigmoid"),
    ], name="accident_detector")

    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-3),
        loss="binary_crossentropy",
        metrics=["accuracy", tf.keras.metrics.AUC(name="auc")],
    )

    total_params = model.count_params()
    print(f"  Model params: {total_params:,}")
    return model, base


# ═══════════════════════════════════════════════════════════════════════════
# CALLBACKS
# ═══════════════════════════════════════════════════════════════════════════

def make_callbacks():
    return [
        callbacks.ModelCheckpoint(
            str(MODEL_PATH),
            monitor="val_auc",          # AUC is better metric than accuracy for detection
            save_best_only=True,
            mode="max",
            verbose=1,
        ),
        callbacks.EarlyStopping(
            monitor="val_auc",
            patience=6,
            restore_best_weights=True,
            mode="max",
            verbose=1,
        ),
        callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=0.4,
            patience=3,
            min_lr=1e-7,
            verbose=1,
        ),
    ]


# ═══════════════════════════════════════════════════════════════════════════
# TRAINING — two phases
# ═══════════════════════════════════════════════════════════════════════════

def train(model, base, train_gen, val_gen, class_weights):

    cb = make_callbacks()

    # ── Phase 1: Train head only ──────────────────────────────────────────
    print("\n" + "="*60)
    print("PHASE 1 — Training head only (MobileNetV2 frozen)")
    print("="*60)

    model.fit(
        train_gen,
        epochs=PHASE1_EPOCHS,
        validation_data=val_gen,
        class_weight=class_weights,
        callbacks=cb,
        verbose=1,
    )

    # ── Phase 2: Unfreeze top 40 layers and fine-tune ─────────────────────
    print("\n" + "="*60)
    print("PHASE 2 — Fine-tuning top 40 layers of MobileNetV2")
    print("="*60)

    base.trainable = True
    for layer in base.layers[:-40]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(5e-5),   # very low LR for fine-tune
        loss="binary_crossentropy",
        metrics=["accuracy", tf.keras.metrics.AUC(name="auc")],
    )

    model.fit(
        train_gen,
        epochs=PHASE2_EPOCHS,
        validation_data=val_gen,
        class_weight=class_weights,
        callbacks=cb,
        verbose=1,
    )


# ═══════════════════════════════════════════════════════════════════════════
# EVALUATE + find best threshold
# ═══════════════════════════════════════════════════════════════════════════

def evaluate(model, val_gen):
    print("\n" + "="*60)
    print("FINAL EVALUATION")
    print("="*60)

    results = model.evaluate(val_gen, verbose=0)
    print(f"  Val Loss     : {results[0]:.4f}")
    print(f"  Val Accuracy : {results[1]*100:.1f}%")
    print(f"  Val AUC      : {results[2]:.4f}")

    # Get raw predictions
    val_gen.reset()
    preds = model.predict(val_gen, verbose=0).flatten()
    true  = val_gen.classes

    # Find best threshold by F1 score
    print("\n  Threshold search (to update app.py):")
    best_f1, best_thresh = 0, 0.5
    for t in np.arange(0.3, 0.8, 0.05):
        pred_labels = (preds >= t).astype(int)
        tp = np.sum((pred_labels == 1) & (true == 1))
        fp = np.sum((pred_labels == 1) & (true == 0))
        fn = np.sum((pred_labels == 0) & (true == 1))
        prec = tp / (tp + fp + 1e-8)
        rec  = tp / (tp + fn + 1e-8)
        f1   = 2 * prec * rec / (prec + rec + 1e-8)
        print(f"    threshold={t:.2f}  precision={prec:.2f}  recall={rec:.2f}  f1={f1:.2f}")
        if f1 > best_f1:
            best_f1, best_thresh = f1, t

    print(f"\n  ✅  Best threshold: {best_thresh:.2f}  (F1={best_f1:.2f})")
    print(f"\n  👉  Update app.py:")
    print(f"      THRESHOLD_LOW    = {max(best_thresh - 0.15, 0.25):.2f}")
    print(f"      THRESHOLD_MEDIUM = {best_thresh:.2f}")
    print(f"      THRESHOLD_HIGH   = {min(best_thresh + 0.15, 0.90):.2f}")

    # Confusion matrix at best threshold
    try:
        from sklearn.metrics import confusion_matrix, classification_report
        pred_labels = (preds >= best_thresh).astype(int)
        cm = confusion_matrix(true, pred_labels)
        tn, fp, fn, tp = cm.ravel()
        print(f"\n  Confusion Matrix (threshold={best_thresh:.2f}):")
        print(f"                  Pred Normal  Pred Accident")
        print(f"  True Normal     {tn:>11}  {fp:>13}")
        print(f"  True Accident   {fn:>11}  {tp:>13}")
        print(f"\n  Miss rate (fn): {fn/(fn+tp)*100:.1f}%  ← should be low")
        print(f"  False alarm   : {fp/(fp+tn)*100:.1f}%")
        print("\n" + classification_report(true, pred_labels, target_names=["normal", "accident"]))
    except ImportError:
        print("  (install scikit-learn for confusion matrix)")

    return best_thresh


# ═══════════════════════════════════════════════════════════════════════════
# MAIN
# ═══════════════════════════════════════════════════════════════════════════

def main():
    print("="*60)
    print("AIoT Accident Detection — Training Script")
    print("="*60)
    print(f"\nTensorFlow : {tf.__version__}")
    print(f"GPU        : {bool(tf.config.list_physical_devices('GPU'))}")

    print("\n📁  Validating dataset …")
    validate_dataset()

    print("\n🔄  Building generators …")
    train_gen, val_gen = build_generators()

    print("\n⚖️   Computing class weights …")
    class_weights = compute_class_weights(train_gen)

    print("\n🧠  Building model …")
    model, base = build_model()

    print("\n🚀  Training …")
    train(model, base, train_gen, val_gen, class_weights)

    print("\n📊  Evaluating best model …")
    best_model = tf.keras.models.load_model(str(MODEL_PATH))
    best_thresh = evaluate(best_model, val_gen)

    print(f"\n✅  model.h5 saved → {MODEL_PATH}")
    print(f"✅  Recommended detection threshold: {best_thresh:.2f}")
    print("\nNext: uvicorn app:app --reload --port 8000\n")


if __name__ == "__main__":
    main()
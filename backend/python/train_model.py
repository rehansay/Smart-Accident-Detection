"""
train_model.py — Generate a simple accident detection model (model.pkl)

This script trains a lightweight RandomForest classifier on synthetic image features.
In production, replace with a real dataset (dashcam images, accident/no-accident labels).

Run: python train_model.py
Output: model.pkl (save this in backend/python/)
"""

import pickle
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report

print("[Train] Generating synthetic training data...")

# Simulate flattened 64x64 RGB image features (64*64*3 = 12288 features)
FEATURE_DIM = 64 * 64 * 3
N_SAMPLES = 2000

np.random.seed(42)

# Class 0 = No accident (lower variance, more uniform)
X_clear = np.random.normal(loc=0.5, scale=0.15, size=(N_SAMPLES // 2, FEATURE_DIM)).clip(0, 1)

# Class 1 = Accident (higher variance, more extreme values)
X_accident = np.random.normal(loc=0.45, scale=0.28, size=(N_SAMPLES // 2, FEATURE_DIM)).clip(0, 1)
# Add some red-channel emphasis (simulate damage/blood/fire)
X_accident[:, ::3] = np.random.normal(loc=0.7, scale=0.2, size=(N_SAMPLES // 2, FEATURE_DIM // 3)).clip(0, 1)

X = np.vstack([X_clear, X_accident])
y = np.array([0] * (N_SAMPLES // 2) + [1] * (N_SAMPLES // 2))

# Shuffle
idx = np.random.permutation(len(X))
X, y = X[idx], y[idx]

# Train/test split
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

print(f"[Train] Training RandomForest on {len(X_train)} samples...")

model = RandomForestClassifier(
    n_estimators=50,
    max_depth=8,
    max_features='sqrt',
    random_state=42,
    n_jobs=-1,
)
model.fit(X_train, y_train)

print("[Train] Evaluating...")
y_pred = model.predict(X_test)
print(classification_report(y_test, y_pred, target_names=['CLEAR', 'ACCIDENT']))

# Save model
output_path = 'model.pkl'
with open(output_path, 'wb') as f:
    pickle.dump(model, f)

print(f"[Train] ✅ Model saved to {output_path}")
print(f"[Train] Feature dimension: {FEATURE_DIM}")
print(f"[Train] Test accuracy: {(y_pred == y_test).mean():.2%}")

#!/usr/bin/env python3
"""
app.py — AIoT Accident Detection FastAPI ML Service v3.2.0
==========================================================
Thresholds lowered for real-world webcam detection.
"""

import os
import io
import base64
import logging
import time
import platform
import subprocess
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s", datefmt="%H:%M:%S")
log = logging.getLogger("aiot-ml")
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"

BASE_DIR   = Path(__file__).parent
MODEL_PATH = BASE_DIR / "model.h5"
ALARM_PATH = BASE_DIR / "alarm.mp3"

# ── Thresholds (lowered for real webcam footage) ───────────────────────────
# After training, update these with the values printed by train.py
# ("👉 Update app.py" section at end of training output)
THRESHOLD_HIGH   = 0.70   # was 0.90 — HIGH severity alert
THRESHOLD_MEDIUM = 0.55   # was 0.80 — MEDIUM severity alert
THRESHOLD_LOW    = 0.40   # was 0.60 — LOW severity alert

IMG_SIZE = 224

# ═══════════════════════════════════════════════════════════════════════════
# ALARM
# ═══════════════════════════════════════════════════════════════════════════

_alarm_process: subprocess.Popen = None


def stop_alarm():
    global _alarm_process
    if _alarm_process is not None:
        try:
            _alarm_process.terminate()
            _alarm_process.kill()
            log.info("🔇 Alarm stopped")
        except Exception as e:
            log.warning(f"Could not stop alarm: {e}")
        finally:
            _alarm_process = None


def play_alarm():
    global _alarm_process
    stop_alarm()

    if not ALARM_PATH.exists():
        log.warning("alarm.mp3 not found — skipping")
        return

    system = platform.system()
    try:
        if system == "Windows":
            _alarm_process = subprocess.Popen(
                ["powershell", "-c", f"(New-Object Media.SoundPlayer '{ALARM_PATH}').PlayLooping()"],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        elif system == "Darwin":
            _alarm_process = subprocess.Popen(
                ["afplay", str(ALARM_PATH)],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        else:
            for cmd in [["mpg123", "-q", str(ALARM_PATH)], ["aplay", str(ALARM_PATH)]]:
                try:
                    _alarm_process = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    break
                except FileNotFoundError:
                    continue
        log.info("🔊 Alarm started")
    except Exception as e:
        log.warning(f"Could not play alarm: {e}")


# ═══════════════════════════════════════════════════════════════════════════
# MODEL
# ═══════════════════════════════════════════════════════════════════════════

class AccidentDetector:

    def __init__(self):
        self.model      = None
        self.model_type = "none"
        self._load()

    def _load(self):
        if not MODEL_PATH.exists():
            log.warning("model.h5 not found — run `python train.py` first.")
            return
        try:
            import tensorflow as tf
            self.model      = tf.keras.models.load_model(str(MODEL_PATH))
            self.model_type = "mobilenetv2_cnn"
            log.info("✅  MobileNetV2 model loaded")
            log.info(f"    Thresholds → LOW={THRESHOLD_LOW} MEDIUM={THRESHOLD_MEDIUM} HIGH={THRESHOLD_HIGH}")
        except Exception as e:
            log.error(f"Failed to load model: {e}")

    @property
    def is_ready(self):
        return self.model is not None

    def preprocess(self, pil_image):
        img = pil_image.convert("RGB").resize((IMG_SIZE, IMG_SIZE), Image.LANCZOS)
        arr = np.array(img, dtype=np.float32) / 255.0
        return np.expand_dims(arr, axis=0)

    def predict(self, pil_image):
        if not self.is_ready:
            raise RuntimeError("Model not loaded. Run `python train.py` first.")

        t0       = time.time()
        raw_pred = float(self.model.predict(self.preprocess(pil_image), verbose=0)[0][0])
        elapsed  = int((time.time() - t0) * 1000)

        # Log raw value so you can tune thresholds
        log.info(f"🔍 Raw prediction: {raw_pred:.4f} ({elapsed}ms)")

        if raw_pred >= THRESHOLD_HIGH:
            accident_detected = True
            severity    = "HIGH"
            description = "High-severity collision detected — multiple vehicles involved, severe damage visible"
            action      = "Dispatch emergency services immediately"
        elif raw_pred >= THRESHOLD_MEDIUM:
            accident_detected = True
            severity    = "MEDIUM"
            description = "Moderate collision detected — vehicle damage observed, possible injuries"
            action      = "Alert emergency services and traffic control"
        elif raw_pred >= THRESHOLD_LOW:
            accident_detected = True
            severity    = "LOW"
            description = "Minor incident detected — possible road obstruction or minor collision"
            action      = "Monitor situation and alert traffic patrol"
        else:
            accident_detected = False
            severity    = "CLEAR"
            description = "Road clear — no accidents or obstructions detected"
            action      = "Continue monitoring"

        if accident_detected:
            play_alarm()
        else:
            stop_alarm()

        log.info(f"✅  Result: {severity} | conf={int(raw_pred*100)}% | accident={accident_detected}")

        return {
            "accident_detected":  accident_detected,
            "severity":           severity,
            "confidence":         int(raw_pred * 100),
            "description":        description,
            "vehicle_count":      0,
            "road_condition":     _road_condition(pil_image),
            "recommended_action": action,
            "detections":         [],
            "inference_ms":       elapsed,
        }


def _road_condition(pil_image):
    b = np.array(pil_image.convert("L"), dtype=np.float32).mean()
    if b < 50:    return "Night / Low visibility"
    elif b < 100: return "Overcast / Foggy"
    elif b < 160: return "Wet / Overcast"
    else:         return "Dry / Clear"


detector = AccidentDetector()

# ═══════════════════════════════════════════════════════════════════════════
# FASTAPI
# ═══════════════════════════════════════════════════════════════════════════

app = FastAPI(title="AIoT Accident Detection ML", version="3.2.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class PredictRequest(BaseModel):
    image: str

class PredictResponse(BaseModel):
    accident_detected:  bool
    severity:           str
    confidence:         int
    description:        str
    vehicle_count:      int
    road_condition:     str
    recommended_action: str
    detections:         list
    inference_ms:       int


@app.get("/")
def root():
    return {
        "service": "AIoT ML",
        "version": "3.2.0",
        "model_ready": detector.is_ready,
        "thresholds": {
            "low": THRESHOLD_LOW,
            "medium": THRESHOLD_MEDIUM,
            "high": THRESHOLD_HIGH,
        }
    }

@app.get("/health")
def health():
    return {"status": "ok" if detector.is_ready else "degraded", "model_ready": detector.is_ready}

@app.post("/predict", response_model=PredictResponse)
async def predict(payload: PredictRequest):
    try:
        b64 = payload.image
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        pil_image = Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")
    except Exception as e:
        raise HTTPException(400, f"Invalid image: {e}")

    try:
        return PredictResponse(**detector.predict(pil_image))
    except RuntimeError as e:
        raise HTTPException(503, str(e))
    except Exception as e:
        log.exception("Inference error")
        raise HTTPException(500, f"Inference failed: {e}")

@app.post("/alarm/stop")
def alarm_stop():
    stop_alarm()
    return {"stopped": True}

@app.get("/model/reload")
def reload_model():
    detector._load()
    return {"reloaded": True, "model_ready": detector.is_ready}
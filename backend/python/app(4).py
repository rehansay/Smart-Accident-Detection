#!/usr/bin/env python3
"""
app.py — AIoT Accident Detection FastAPI ML Service
====================================================
Uses a real YOLOv8 model (best.pt) trained on CCTV accident footage.

Run:
  uvicorn app:app --reload --port 8000

Endpoints:
  GET  /          → service info
  GET  /health    → health check + model status
  POST /predict   → accident detection from base64 image
"""

import os
import io
import base64
import logging
import time
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from pydantic import BaseModel

# ── Logging ───────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)
log = logging.getLogger("aiot-ml")

# ── Paths ─────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).parent
MODEL_PATH = BASE_DIR / "best.pt"

# ── Confidence thresholds ─────────────────────────────────────────────────
CONF_THRESHOLD = 0.50   # Minimum confidence to count as real detection
HIGH_THRESH    = 0.80   # ≥80% → HIGH severity
MED_THRESH     = 0.60   # 60-80% → MEDIUM severity
# Below MED_THRESH but above CONF_THRESHOLD → LOW


# ═══════════════════════════════════════════════════════════════════════════
# MODEL LOADER
# ═══════════════════════════════════════════════════════════════════════════

class AccidentDetector:
    """
    Wraps YOLOv8 model for accident detection.
    Falls back to a transparent error if model not found.
    """

    def __init__(self):
        self.model = None
        self.model_type = "none"
        self._load()

    def _load(self):
        if not MODEL_PATH.exists():
            log.warning(
                f"best.pt not found at {MODEL_PATH}. "
                "Run `python train.py` to train the model first. "
                "API will return errors until model is available."
            )
            return

        try:
            from ultralytics import YOLO
            log.info(f"Loading YOLOv8 model from {MODEL_PATH} …")
            self.model = YOLO(str(MODEL_PATH))
            self.model_type = "yolov8"
            log.info("✅  YOLOv8 model loaded successfully")
        except Exception as e:
            log.error(f"Failed to load YOLOv8 model: {e}")
            self.model = None

    @property
    def is_ready(self) -> bool:
        return self.model is not None

    def predict(self, image: np.ndarray) -> dict:
        """
        Run YOLOv8 inference on a BGR numpy array.

        Returns dict with:
          accident_detected, severity, confidence, description,
          vehicle_count, road_condition, recommended_action,
          detections (raw list)
        """
        if not self.is_ready:
            raise RuntimeError(
                "ML model not loaded. "
                "Run `python train.py` to generate best.pt, then restart the API."
            )

        t0 = time.time()

        # ── Run inference ────────────────────────────────────────────────
        results = self.model(
            image,
            conf=CONF_THRESHOLD,   # Only boxes above threshold
            iou=0.45,              # NMS IoU threshold
            verbose=False,
        )

        elapsed_ms = int((time.time() - t0) * 1000)

        # ── Parse detections ─────────────────────────────────────────────
        detections = []
        accident_boxes = []
        all_boxes = []

        for r in results:
            boxes = r.boxes
            if boxes is None:
                continue

            for box in boxes:
                cls_id     = int(box.cls[0].item())
                conf_score = float(box.conf[0].item())
                xyxy       = box.xyxy[0].tolist()   # [x1, y1, x2, y2]

                class_name = (
                    self.model.names[cls_id]
                    if hasattr(self.model, "names") and cls_id in self.model.names
                    else str(cls_id)
                )

                det = {
                    "class_id":   cls_id,
                    "class_name": class_name,
                    "confidence": round(conf_score, 4),
                    "bbox":       [round(x, 1) for x in xyxy],
                }
                all_boxes.append(det)
                detections.append(det)

                # Class 1 = accident (as defined in data.yaml)
                if cls_id == 1:
                    accident_boxes.append(det)

        # ── Determine result ─────────────────────────────────────────────
        accident_detected = len(accident_boxes) > 0

        if accident_detected:
            # Use the highest-confidence accident detection
            best = max(accident_boxes, key=lambda d: d["confidence"])
            confidence_pct = int(best["confidence"] * 100)

            if best["confidence"] >= HIGH_THRESH:
                severity    = "HIGH"
                description = "High-severity collision detected — multiple vehicles involved, severe damage visible"
                action      = "Dispatch emergency services immediately"
            elif best["confidence"] >= MED_THRESH:
                severity    = "MEDIUM"
                description = "Moderate collision detected — vehicle damage observed, possible injuries"
                action      = "Alert emergency services and traffic control"
            else:
                severity    = "LOW"
                description = "Minor incident detected — possible road obstruction or minor collision"
                action      = "Monitor situation and alert traffic patrol"
        else:
            confidence_pct = int(
                max((d["confidence"] for d in all_boxes), default=0.0) * 100
            )
            severity    = "CLEAR"
            description = "Road clear — no accidents or obstructions detected"
            action      = "Continue monitoring"

        # ── Estimate vehicle count from total detections ──────────────────
        vehicle_count = len(all_boxes)

        # ── Road condition (brightness heuristic on real frame) ───────────
        road_condition = _estimate_road_condition(image)

        log.info(
            f"Prediction: {severity} | conf={confidence_pct}% | "
            f"detections={len(all_boxes)} | {elapsed_ms}ms"
        )

        return {
            "accident_detected":  accident_detected,
            "severity":           severity,
            "confidence":         confidence_pct,
            "description":        description,
            "vehicle_count":      vehicle_count,
            "road_condition":     road_condition,
            "recommended_action": action,
            "detections":         detections,
            "inference_ms":       elapsed_ms,
        }


def _estimate_road_condition(bgr: np.ndarray) -> str:
    """
    Simple heuristic for road condition based on image brightness/colour.
    This supplements the ML prediction with contextual info.
    """
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    brightness = gray.mean()

    if brightness < 50:
        return "Night / Low visibility"
    elif brightness < 100:
        return "Overcast / Foggy"
    elif brightness < 160:
        return "Wet"
    else:
        return "Dry"


# ── Singleton ─────────────────────────────────────────────────────────────
detector = AccidentDetector()


# ═══════════════════════════════════════════════════════════════════════════
# FASTAPI APP
# ═══════════════════════════════════════════════════════════════════════════

app = FastAPI(
    title="AIoT Accident Detection ML Service",
    description="Real YOLOv8-powered accident detection from CCTV frames.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Schemas ───────────────────────────────────────────────────────────────

class PredictRequest(BaseModel):
    image: str          # base64-encoded JPEG / PNG (with or without data URI prefix)

class DetectionBox(BaseModel):
    class_id:   int
    class_name: str
    confidence: float
    bbox:       list

class PredictResponse(BaseModel):
    accident_detected:  bool
    severity:           str     # HIGH | MEDIUM | LOW | CLEAR
    confidence:         int     # 0-100
    description:        str
    vehicle_count:      int
    road_condition:     str
    recommended_action: str
    detections:         list    # raw YOLO boxes
    inference_ms:       int


# ── Routes ────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {
        "service":      "AIoT Accident Detection ML",
        "version":      "2.0.0",
        "model":        "YOLOv8n" if detector.is_ready else "NOT LOADED",
        "model_ready":  detector.is_ready,
        "model_path":   str(MODEL_PATH),
        "status":       "ready" if detector.is_ready else "model_missing",
    }


@app.get("/health")
def health():
    return {
        "status":      "ok" if detector.is_ready else "degraded",
        "model":       "yolov8" if detector.is_ready else "none",
        "model_ready": detector.is_ready,
    }


@app.post("/predict", response_model=PredictResponse)
async def predict(payload: PredictRequest):
    """
    Main prediction endpoint.

    Accepts a base64-encoded image (JPEG/PNG).
    Returns accident detection result with severity, confidence, and bounding boxes.
    """
    # ── 1. Decode image ──────────────────────────────────────────────────
    try:
        b64 = payload.image
        # Strip data URI prefix if present (e.g. "data:image/jpeg;base64,...")
        if "," in b64:
            b64 = b64.split(",", 1)[1]

        img_bytes = base64.b64decode(b64)
        pil_img   = Image.open(io.BytesIO(img_bytes)).convert("RGB")
        bgr       = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)

    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image data: {e}")

    # ── 2. Run YOLO inference ────────────────────────────────────────────
    try:
        result = detector.predict(bgr)
    except RuntimeError as e:
        # Model not loaded yet
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        log.exception("Unexpected inference error")
        raise HTTPException(status_code=500, detail=f"Inference failed: {e}")

    return PredictResponse(**result)


@app.get("/model/reload")
def reload_model():
    """Hot-reload the model from disk (useful after training)."""
    detector._load()
    return {
        "reloaded":    True,
        "model_ready": detector.is_ready,
    }

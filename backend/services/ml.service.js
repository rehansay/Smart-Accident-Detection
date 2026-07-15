/**
 * ml.service.js — Node.js ↔ Python ML bridge
 * ============================================
 * Sends a base64 frame to the Python FastAPI ML service (YOLOv8).
 * Returns a structured prediction result.
 *
 * Python API: http://localhost:8000/predict
 */

const axios = require('axios');

const PYTHON_API_URL = process.env.PYTHON_API_URL || 'http://localhost:8000';
const TIMEOUT_MS     = 20_000;   // 20s — YOLO inference can be slow on CPU

/**
 * Send base64 image to YOLOv8 ML service for real prediction.
 *
 * @param {string} base64Image - Raw base64 string (no data URI prefix needed)
 * @returns {Promise<object>}  - Prediction result
 */
exports.predict = async (base64Image) => {
  try {
    const response = await axios.post(
      `${PYTHON_API_URL}/predict`,
      { image: base64Image },
      {
        timeout: TIMEOUT_MS,
        headers: { 'Content-Type': 'application/json' },
      }
    );

    const data = response.data;

    // Validate response has expected fields
    if (typeof data.accident_detected === 'undefined') {
      throw new Error('Invalid response from ML service: missing accident_detected field');
    }

    console.log(
      `[ML] ${data.severity} | conf=${data.confidence}% | ` +
      `detections=${data.detections?.length ?? 0} | ${data.inference_ms}ms`
    );

    return {
      accident_detected:  data.accident_detected,
      severity:           data.severity,           // HIGH | MEDIUM | LOW | CLEAR
      confidence:         data.confidence,          // 0-100 integer
      description:        data.description,
      vehicle_count:      data.vehicle_count,
      road_condition:     data.road_condition,
      recommended_action: data.recommended_action,
      detections:         data.detections ?? [],    // raw YOLO bounding boxes
      inference_ms:       data.inference_ms ?? 0,
    };

  } catch (err) {
    // ── 503: model not trained yet ────────────────────────────────────
    if (err.response?.status === 503) {
      console.error('[ML] Python service running but model not loaded yet.');
      console.error('[ML] Run: cd backend/python && python train.py');
      throw new Error(
        'ML model not ready. Please run `python train.py` in backend/python/ to train the model.'
      );
    }

    // ── Python service not running ────────────────────────────────────
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      console.error('[ML] Python FastAPI service is not running on', PYTHON_API_URL);
      console.error('[ML] Start it with: cd backend/python && uvicorn app:app --reload --port 8000');
      throw new Error(
        'ML service unavailable. Make sure the Python FastAPI server is running on port 8000.'
      );
    }

    // ── Timeout ───────────────────────────────────────────────────────
    if (err.code === 'ECONNABORTED') {
      console.error(`[ML] Inference timeout after ${TIMEOUT_MS}ms`);
      throw new Error('ML inference timed out. Image may be too large or CPU is under load.');
    }

    console.error('[ML] Unexpected error:', err.message);
    throw err;
  }
};

/**
 * Check if the Python ML service is healthy and model is loaded.
 * @returns {Promise<{ok: boolean, model_ready: boolean, message: string}>}
 */
exports.healthCheck = async () => {
  try {
    const res = await axios.get(`${PYTHON_API_URL}/health`, { timeout: 3000 });
    return {
      ok:          res.data.status === 'ok',
      model_ready: res.data.model_ready === true,
      message:     res.data.model_ready
                     ? 'YOLOv8 model loaded and ready'
                     : 'Python service running but model not loaded — run python train.py',
    };
  } catch {
    return {
      ok:          false,
      model_ready: false,
      message:     'Python ML service not reachable',
    };
  }
};

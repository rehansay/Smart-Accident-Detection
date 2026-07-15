/**
 * incident.controller.js
 * Handles frame scanning, incident storage, real-time broadcast.
 */

const Incident  = require('../models/Incident');
const mlService = require('../services/ml.service');

// ── Create Incident (scan a frame) ────────────────────────────────────────
exports.createIncident = async (req, res, next) => {
  try {
    const { imageBase64, lat, lng, cameraId } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ success: false, message: 'imageBase64 is required' });
    }

    // 1. Send to YOLOv8 Python ML service
    let mlResult;
    try {
      mlResult = await mlService.predict(imageBase64);
    } catch (mlErr) {
      // Surface ML errors clearly to the client
      return res.status(503).json({
        success: false,
        message: mlErr.message,
        hint: 'Run `python train.py` in backend/python/ to train the YOLOv8 model, then restart.',
      });
    }

    // 2. Save to MongoDB
    const incident = await Incident.create({
      accidentDetected:  mlResult.accident_detected,
      severity:          mlResult.severity,
      confidence:        mlResult.confidence,
      description:       mlResult.description || '',
      vehicleCount:      mlResult.vehicle_count || 0,
      roadCondition:     mlResult.road_condition || 'Unknown',
      recommendedAction: mlResult.recommended_action || 'Monitor',
      location: {
        lat: lat || (28.4 + Math.random() * 0.5).toFixed(5),
        lng: lng || (77.0 + Math.random() * 0.5).toFixed(5),
      },
      // Store only a short reference — full image lives in browser memory only
      imageSnapshot: '[captured-frame]',
      cameraId:  cameraId || 'CAM-07',
      createdBy: req.user?._id,
    });

    // 3. Broadcast via Socket.io (no image data in socket — too large)
    const io = req.app.get('io');
    io.emit('new-incident', {
      incident: {
        ...incident.toObject(),
        imageSnapshot: undefined,   // never send base64 over socket
      },
      mlResult,
    });

    // 4. Respond with full result including the frame snapshot for immediate display
    res.status(201).json({
      success: true,
      incident,
      mlResult,
    });

  } catch (err) {
    next(err);
  }
};

// ── Get All Incidents ────────────────────────────────────────────────────
exports.getIncidents = async (req, res, next) => {
  try {
    const { severity, limit = 50, skip = 0, from, to } = req.query;
    const filter = {};
    if (severity) filter.severity = severity;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to)   filter.createdAt.$lte = new Date(to);
    }

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .limit(Number(limit))
        .skip(Number(skip))
        .populate('createdBy', 'name email'),
      Incident.countDocuments(filter),
    ]);

    res.json({ success: true, total, count: incidents.length, incidents });
  } catch (err) {
    next(err);
  }
};

// ── Get Stats ─────────────────────────────────────────────────────────────
exports.getStats = async (req, res, next) => {
  try {
    const [total, high, medium, low, clear, avgConf] = await Promise.all([
      Incident.countDocuments(),
      Incident.countDocuments({ severity: 'HIGH' }),
      Incident.countDocuments({ severity: 'MEDIUM' }),
      Incident.countDocuments({ severity: 'LOW' }),
      Incident.countDocuments({ severity: 'CLEAR' }),
      Incident.aggregate([{ $group: { _id: null, avg: { $avg: '$confidence' } } }]),
    ]);

    res.json({
      success: true,
      stats: {
        total,
        high,
        medium,
        low,
        clear,
        avgConfidence: avgConf[0]?.avg ? Math.round(avgConf[0].avg) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ── ML Service Health ─────────────────────────────────────────────────────
exports.mlHealth = async (req, res, next) => {
  try {
    const status = await mlService.healthCheck();
    res.json({ success: true, ml: status });
  } catch (err) {
    next(err);
  }
};

// ── Delete Incident ───────────────────────────────────────────────────────
exports.deleteIncident = async (req, res, next) => {
  try {
    const incident = await Incident.findByIdAndDelete(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }
    res.json({ success: true, message: 'Incident deleted' });
  } catch (err) {
    next(err);
  }
};

// ── Clear All ─────────────────────────────────────────────────────────────
exports.clearAll = async (req, res, next) => {
  try {
    await Incident.deleteMany({});
    req.app.get('io').emit('incidents-cleared');
    res.json({ success: true, message: 'All incidents cleared' });
  } catch (err) {
    next(err);
  }
};

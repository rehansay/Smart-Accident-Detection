const mongoose = require('mongoose');

const IncidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      unique: true,
      default: () => `INC-${Date.now().toString(36).toUpperCase()}`,
    },
    // ML results
    accidentDetected: { type: Boolean, required: true, default: false },
    severity: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW', 'CLEAR'],
      default: 'CLEAR',
    },
    confidence: { type: Number, min: 0, max: 100, default: 0 },
    description: { type: String, default: '' },
    vehicleCount: { type: Number, default: 0 },
    roadCondition: { type: String, default: 'Unknown' },
    recommendedAction: { type: String, default: 'Continue monitoring' },

    // Location
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      address: { type: String },
    },

    // Image snapshot (base64 thumbnail or URL)
    imageSnapshot: { type: String },

    // Camera/node info
    cameraId: { type: String, default: 'CAM-07' },
    nodeId: { type: String, default: 'NODE-7' },

    // Who triggered the scan
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Index for fast queries
IncidentSchema.index({ createdAt: -1 });
IncidentSchema.index({ severity: 1 });
IncidentSchema.index({ accidentDetected: 1 });

module.exports = mongoose.model('Incident', IncidentSchema);

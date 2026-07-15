const express    = require('express');
const router     = express.Router();
const { protect } = require('../middleware/auth');



const {
  createIncident,
  getIncidents,
  getStats,
  deleteIncident,
  clearAll,
  mlHealth,
} = require('../controllers/incident.controller');

router.get('/stats',    protect, getStats);
router.get('/ml-health', protect, mlHealth);     // ← new: check YOLOv8 status
router.get('/',         protect, getIncidents);
router.post('/',        protect, createIncident);
router.delete('/clear', protect, clearAll);
router.delete('/:id',   protect, deleteIncident);

module.exports = router;

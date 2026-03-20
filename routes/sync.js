const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const syncService = require('../services/syncService');

// POST /api/sync/now — déclencher une sync manuelle
router.post('/now', auth, async (req, res) => {
  if (!['admin','manager'].includes(req.user.role))
    return res.status(403).json({ error: 'Accès refusé' });

  try {
    const hours = req.body.hours || 2;
    const result = await syncService.syncCalls(hours);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');

const app = express();
const PORT = process.env.PORT || 3000;

// ── MIDDLEWARE ────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static('../frontend'));

// ── ROUTES ────────────────────────────────────────────────────
app.use('/api/auth',    require('./routes/auth'));
app.use('/api/agents',  require('./routes/agents'));
app.use('/api/calls',   require('./routes/calls'));
app.use('/api/stats',   require('./routes/stats'));
app.use('/api/sync',    require('./routes/sync'));

// ── SANTÉ ────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), version: '1.0.0' });
});

// ── SYNC AUTOMATIQUE ─────────────────────────────────────────
// Synchronise RingCentral toutes les 15 minutes
const interval = process.env.SYNC_INTERVAL_MINUTES || 15;
cron.schedule(`*/${interval} * * * *`, async () => {
  console.log(`[CRON] Sync RingCentral @ ${new Date().toISOString()}`);
  try {
    const syncService = require('./services/syncService');
    await syncService.syncCalls();
    console.log('[CRON] Sync terminée ✔');
  } catch (err) {
    console.error('[CRON] Erreur sync:', err.message);
  }
});

// ── DÉMARRAGE ────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅ CallPerf Backend démarré sur le port ${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`🔄 Sync RingCentral toutes les ${interval} minutes\n`);
});

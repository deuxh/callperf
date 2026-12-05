require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const path = require('path');

const app = express();
// Railway et la plupart des hébergeurs imposent leur propre port
const PORT = process.env.PORT || 3000;

// ── MIDDLEWARE ────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── ROUTES ────────────────────────────────────────────────────
// Dépôt de MP3 : fonctionne avec la seule clé OpenAI
app.use('/api/upload',  require('./routes/upload'));

// Le reste demande la base de données
if (process.env.DATABASE_URL) {
  app.use('/api/auth',    require('./routes/auth'));
  app.use('/api/agents',  require('./routes/agents'));
  app.use('/api/calls',   require('./routes/calls'));
  app.use('/api/stats',   require('./routes/stats'));
  app.use('/api/sync',    require('./routes/sync'));
}

// ── SANTÉ ────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), version: '1.1.0' });
});

// ── SYNC AUTOMATIQUE RINGCENTRAL (seulement si configuré) ────
const interval = process.env.SYNC_INTERVAL_MINUTES || 15;
const ringcentralOn = Boolean(process.env.DATABASE_URL && process.env.RC_CLIENT_ID);
if (ringcentralOn) {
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
}

// ── DÉMARRAGE ────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅ CallPerf démarré sur le port ${PORT}`);
  console.log(`🎧 Dépôt MP3 : http://localhost:${PORT}`);
  if (!process.env.OPENAI_API_KEY) console.log('⚠️  OPENAI_API_KEY manquante : l\'analyse ne marchera pas');
  console.log(ringcentralOn ? `🔄 Sync RingCentral toutes les ${interval} minutes\n` : '⏸  Sync RingCentral désactivée\n');
});

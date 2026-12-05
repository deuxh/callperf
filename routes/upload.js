const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const ai = require('../services/openai');

const router = express.Router();

// Whisper refuse les fichiers de plus de 25 Mo
const MAX_SIZE = 25 * 1024 * 1024;
const MAX_FILES = 20;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE, files: MAX_FILES },
  fileFilter: (req, file, cb) => {
    const ok = /\.(mp3|wav|m4a|ogg|webm|mp4|mpeg|mpga)$/i.test(file.originalname);
    cb(ok ? null : new Error(`Format non accepté : ${file.originalname}`), ok);
  }
});

// Code d'accès simple (variable UPLOAD_CODE). Sans code défini, la page est ouverte.
function checkCode(req, res, next) {
  const expected = process.env.UPLOAD_CODE;
  if (!expected) return next();
  if (req.headers['x-access-code'] === expected) return next();
  return res.status(401).json({ error: "Code d'accès incorrect" });
}

// GET /api/upload/config : la page sait si un code est demandé
router.get('/config', (req, res) => {
  res.json({ codeRequired: Boolean(process.env.UPLOAD_CODE), maxFiles: MAX_FILES, maxSizeMb: 25 });
});

// POST /api/upload/check : vérifie le code sans envoyer de fichier
router.post('/check', checkCode, (req, res) => res.json({ ok: true }));

// POST /api/upload : un seul fichier par requête (la page envoie les fichiers un par un)
router.post('/', checkCode, (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Fichier trop lourd (25 Mo maximum)' : err.message;
      return res.status(400).json({ error: msg });
    }
    if (!req.file) return res.status(400).json({ error: 'Aucun fichier reçu' });

    const agentName = (req.body.agent || '').trim() || 'Agent inconnu';

    try {
      const transcription = await ai.transcribeAudio(req.file.buffer, req.file.originalname);
      if (!transcription || transcription.trim().length < 5) {
        return res.status(422).json({ error: 'Appel vide ou inaudible : rien à analyser' });
      }
      const scoring = await ai.scoreCall(transcription, agentName);

      let saved = false;
      if (process.env.DATABASE_URL) {
        try {
          await saveToDatabase(agentName, req.file.originalname, scoring, transcription);
          saved = true;
        } catch (dbErr) {
          console.error('[UPLOAD] Enregistrement en base impossible :', dbErr.message);
        }
      }

      res.json({ fichier: req.file.originalname, agent: agentName, transcription, saved, ...scoring });
    } catch (e) {
      console.error('[UPLOAD] Erreur analyse :', e.message);
      res.status(500).json({ error: "Échec de l'analyse : " + e.message });
    }
  });
});

async function saveToDatabase(agentName, filename, scoring, transcription) {
  const db = require('../services/database');

  let agent = await db.query('SELECT id FROM agents WHERE nom = $1 LIMIT 1', [agentName]);
  if (agent.rows.length === 0) {
    agent = await db.query(
      'INSERT INTO agents (nom, extension, equipe) VALUES ($1, $2, $3) RETURNING id',
      [agentName, null, 'assurance']
    );
  }
  const agentId = agent.rows[0].id;

  const call = await db.query(
    `INSERT INTO calls (agent_id, rc_call_id, date, duration, answered, recording_url, rdv)
     VALUES ($1, $2, NOW(), 0, true, $3, $4) RETURNING id`,
    [agentId, 'upload-' + crypto.randomUUID(), filename, Boolean(scoring.rdv_pris)]
  );

  await db.query(
    `INSERT INTO scoring (call_id, score, intro, script, objection, clarte, closing,
                          erreurs, recommandations, transcription, resume)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [
      call.rows[0].id, scoring.score_total, scoring.intro, scoring.script,
      scoring.objection, scoring.clarte, scoring.closing,
      JSON.stringify(scoring.erreurs), JSON.stringify(scoring.recommandations),
      transcription, scoring.resume
    ]
  );
}

module.exports = router;

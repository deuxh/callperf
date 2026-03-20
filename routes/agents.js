const express = require('express');
const router = express.Router();
const db = require('../services/database');
const auth = require('../middleware/auth');

// GET /api/agents — liste tous les agents avec stats
router.get('/', auth, async (req, res) => {
  const { equipe, period = '7' } = req.query;

  // Restreindre par équipe si superviseur
  let teamFilter = '';
  let params = [parseInt(period)];
  if (req.user.role === 'superviseur' && req.user.equipe) {
    teamFilter = `AND a.equipe = $2`;
    params.push(req.user.equipe);
  } else if (equipe) {
    teamFilter = `AND a.equipe = $2`;
    params.push(equipe);
  }

  try {
    const result = await db.query(`
      SELECT
        a.id, a.nom, a.equipe, a.extension,
        COUNT(c.id)                                        AS appels,
        SUM(CASE WHEN c.answered THEN 1 ELSE 0 END)       AS repondus,
        SUM(CASE WHEN c.rdv THEN 1 ELSE 0 END)            AS rdv,
        ROUND(AVG(s.score))                                AS score_moyen,
        ROUND(AVG(s.intro))                                AS avg_intro,
        ROUND(AVG(s.script))                               AS avg_script,
        ROUND(AVG(s.objection))                            AS avg_objection,
        ROUND(AVG(s.clarte))                               AS avg_clarte,
        ROUND(AVG(s.closing))                              AS avg_closing
      FROM agents a
      LEFT JOIN calls c ON c.agent_id = a.id
        AND c.date >= NOW() - INTERVAL '1 day' * $1
      LEFT JOIN scoring s ON s.call_id = c.id
      WHERE 1=1 ${teamFilter}
      GROUP BY a.id, a.nom, a.equipe, a.extension
      ORDER BY score_moyen DESC NULLS LAST
    `, params);

    const agents = result.rows.map(a => ({
      ...a,
      appels:     parseInt(a.appels) || 0,
      repondus:   parseInt(a.repondus) || 0,
      rdv:        parseInt(a.rdv) || 0,
      score:      parseInt(a.score_moyen) || 0,
      conversion: a.repondus > 0 ? Math.round(a.rdv / a.repondus * 100) : 0,
      connexion:  a.appels > 0 ? Math.round(a.repondus / a.appels * 100) : 0,
      statut:     a.score_moyen >= 80 ? 'top' : a.score_moyen >= 60 ? 'moyen' : 'faible'
    }));

    res.json(agents);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/agents/:id — détail d'un agent
router.get('/:id', auth, async (req, res) => {
  try {
    const agent = await db.query('SELECT * FROM agents WHERE id = $1', [req.params.id]);
    if (!agent.rows.length) return res.status(404).json({ error: 'Agent non trouvé' });

    const calls = await db.query(`
      SELECT c.*, s.score, s.intro, s.script, s.objection, s.clarte, s.closing,
             s.erreurs, s.recommandations, s.transcription, s.resume
      FROM calls c
      LEFT JOIN scoring s ON s.call_id = c.id
      WHERE c.agent_id = $1
      ORDER BY c.date DESC
      LIMIT 50
    `, [req.params.id]);

    // Erreurs les plus fréquentes
    const allErrors = [];
    calls.rows.forEach(c => {
      if (c.erreurs) {
        try { allErrors.push(...JSON.parse(c.erreurs)); } catch {}
      }
    });
    const errorCount = {};
    allErrors.forEach(e => { errorCount[e] = (errorCount[e] || 0) + 1; });
    const topErrors = Object.entries(errorCount)
      .sort((a,b) => b[1]-a[1]).slice(0,3).map(e => e[0]);

    res.json({
      agent: agent.rows[0],
      calls: calls.rows,
      topErrors
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/agents — ajouter un agent manuellement
router.post('/', auth, async (req, res) => {
  if (!['admin','manager'].includes(req.user.role))
    return res.status(403).json({ error: 'Accès refusé' });

  const { nom, equipe, extension } = req.body;
  try {
    const result = await db.query(
      'INSERT INTO agents (nom, equipe, extension) VALUES ($1,$2,$3) RETURNING *',
      [nom, equipe, extension]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

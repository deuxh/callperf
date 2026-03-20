const express = require('express');
const router = express.Router();
const db = require('../services/database');
const auth = require('../middleware/auth');

// GET /api/stats/dashboard
router.get('/dashboard', auth, async (req, res) => {
  const { period = '7', equipe } = req.query;
  let teamJoin = '', teamFilter = '', params = [parseInt(period)];

  if (equipe) {
    params.push(equipe);
    teamFilter = `AND a.equipe = $${params.length}`;
  }
  if (req.user.role === 'superviseur' && req.user.equipe) {
    params.push(req.user.equipe);
    teamFilter = `AND a.equipe = $${params.length}`;
  }

  try {
    const kpi = await db.query(`
      SELECT
        COUNT(c.id)                                          AS total_appels,
        SUM(CASE WHEN c.answered THEN 1 ELSE 0 END)         AS repondus,
        SUM(CASE WHEN c.rdv THEN 1 ELSE 0 END)              AS rdv,
        ROUND(AVG(s.score))                                  AS score_moyen,
        COUNT(DISTINCT c.agent_id)                           AS nb_agents
      FROM calls c
      JOIN agents a ON a.id = c.agent_id
      LEFT JOIN scoring s ON s.call_id = c.id
      WHERE c.date >= NOW() - INTERVAL '1 day' * $1 ${teamFilter}
    `, params);

    const k = kpi.rows[0];
    const total    = parseInt(k.total_appels) || 0;
    const repondus = parseInt(k.repondus) || 0;
    const rdv      = parseInt(k.rdv) || 0;

    res.json({
      total_appels:  total,
      repondus,
      rdv,
      taux_connexion:  total > 0 ? Math.round(repondus / total * 100) : 0,
      taux_conversion: repondus > 0 ? Math.round(rdv / repondus * 100) : 0,
      score_moyen:     parseInt(k.score_moyen) || 0,
      nb_agents:       parseInt(k.nb_agents) || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/stats/trends — évolution par jour
router.get('/trends', auth, async (req, res) => {
  const { period = '14' } = req.query;
  try {
    const result = await db.query(`
      SELECT
        DATE(c.date)                                       AS jour,
        COUNT(c.id)                                        AS appels,
        SUM(CASE WHEN c.answered THEN 1 ELSE 0 END)       AS repondus,
        SUM(CASE WHEN c.rdv THEN 1 ELSE 0 END)            AS rdv,
        ROUND(AVG(s.score))                                AS score
      FROM calls c
      LEFT JOIN scoring s ON s.call_id = c.id
      WHERE c.date >= NOW() - INTERVAL '1 day' * $1
      GROUP BY DATE(c.date)
      ORDER BY jour ASC
    `, [parseInt(period)]);

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

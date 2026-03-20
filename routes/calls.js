const express = require('express');
const router = express.Router();
const db = require('../services/database');
const auth = require('../middleware/auth');

// GET /api/calls
router.get('/', auth, async (req, res) => {
  const { agent_id, answered, period = '7', limit = 100 } = req.query;
  let where = [`c.date >= NOW() - INTERVAL '1 day' * $1`];
  let params = [parseInt(period)];

  if (agent_id) { params.push(agent_id); where.push(`c.agent_id = $${params.length}`); }
  if (answered !== undefined) { params.push(answered === 'true'); where.push(`c.answered = $${params.length}`); }

  try {
    const result = await db.query(`
      SELECT c.*, a.nom AS agent_nom, a.equipe,
             s.score, s.resume, s.rdv_pris
      FROM calls c
      JOIN agents a ON a.id = c.agent_id
      LEFT JOIN scoring s ON s.call_id = c.id
      WHERE ${where.join(' AND ')}
      ORDER BY c.date DESC
      LIMIT ${parseInt(limit)}
    `, params);

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/calls/:id/rdv — marquer un RDV manuellement
router.post('/:id/rdv', auth, async (req, res) => {
  try {
    await db.query('UPDATE calls SET rdv = $1 WHERE id = $2', [req.body.rdv, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

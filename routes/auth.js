const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../services/database');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email et mot de passe requis' });

  try {
    const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'Identifiants incorrects' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Identifiants incorrects' });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, equipe: user.equipe },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({ token, user: { id: user.id, nom: user.nom, email: user.email, role: user.role, equipe: user.equipe } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/create-user (admin seulement)
router.post('/create-user', async (req, res) => {
  const { nom, email, password, role, equipe } = req.body;
  // Rôles: admin, manager, superviseur, agent
  try {
    const hash = await bcrypt.hash(password, 10);
    await db.query(
      'INSERT INTO users (nom, email, password_hash, role, equipe) VALUES ($1,$2,$3,$4,$5)',
      [nom, email, hash, role || 'superviseur', equipe || null]
    );
    res.json({ success: true, message: `Utilisateur ${nom} créé` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email y contraseña requeridos' });
    }

    const { rows } = await pool.query(
      'SELECT au.*, t.name as tenant_name, t.slug as tenant_slug, t.total_units FROM admin_users au JOIN tenants t ON au.tenant_id = t.id WHERE au.email = $1',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: user.id, tenantId: user.tenant_id, email: user.email, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        tenantId: user.tenant_id,
        tenantName: user.tenant_name,
        tenantSlug: user.tenant_slug,
        totalUnits: user.total_units,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT au.id, au.email, au.name, au.tenant_id, t.name as tenant_name, t.slug as tenant_slug, t.total_units FROM admin_users au JOIN tenants t ON au.tenant_id = t.id WHERE au.id = $1',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    const u = rows[0];
    res.json({
      id: u.id,
      email: u.email,
      name: u.name,
      tenantId: u.tenant_id,
      tenantName: u.tenant_name,
      tenantSlug: u.tenant_slug,
      totalUnits: u.total_units,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

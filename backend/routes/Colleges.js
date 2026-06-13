// backend/routes/Colleges.js
'use strict';

const express    = require('express');
const { body, param, validationResult } = require('express-validator');
const pool       = require('../config/db');
const router     = express.Router();

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  next();
};

// ── GET /api/colleges ───────────────────────────────────────────────────────
router.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, code FROM colleges ORDER BY name ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('GET /colleges error:', err.message);
    res.status(500).json({ error: 'Failed to fetch colleges' });
  }
});

// ── GET /api/colleges/:id ───────────────────────────────────────────────────
router.get('/:id', param('id').isInt(), handleValidation, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM colleges WHERE id = $1',
      [parseInt(req.params.id)]
    );
    if (!rows.length) return res.status(404).json({ error: 'College not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('GET /colleges/:id error:', err.message);
    res.status(500).json({ error: 'Failed to fetch college' });
  }
});

// ── POST /api/colleges ──────────────────────────────────────────────────────
router.post(
  '/',
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('code').trim().notEmpty().withMessage('Code is required'),
  handleValidation,
  async (req, res) => {
    const { name, code } = req.body;
    try {
      const { rows } = await pool.query(
        'INSERT INTO colleges (name, code) VALUES ($1, $2) RETURNING id, name, code',
        [name, code.toUpperCase()]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23505')
        return res.status(409).json({ error: 'College code already exists' });
      console.error('POST /colleges error:', err.message);
      res.status(500).json({ error: 'Failed to create college' });
    }
  }
);

// ── PUT /api/colleges/:id ───────────────────────────────────────────────────
router.put(
  '/:id',
  param('id').isInt(),
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('code').optional().trim().notEmpty().withMessage('Code cannot be empty'),
  handleValidation,
  async (req, res) => {
    const { name, code } = req.body;
    if (!name && !code)
      return res.status(400).json({ error: 'Nothing to update — provide name or code' });
    try {
      const { rows } = await pool.query(
        `UPDATE colleges
         SET name = COALESCE($1, name), code = COALESCE($2, code)
         WHERE id = $3
         RETURNING id, name, code`,
        [name ?? null, code ? code.toUpperCase() : null, parseInt(req.params.id)]
      );
      if (!rows.length) return res.status(404).json({ error: 'College not found' });
      res.json(rows[0]);
    } catch (err) {
      if (err.code === '23505')
        return res.status(409).json({ error: 'College code already exists' });
      console.error('PUT /colleges/:id error:', err.message);
      res.status(500).json({ error: 'Failed to update college' });
    }
  }
);

// ── DELETE /api/colleges/:id ────────────────────────────────────────────────
router.delete('/:id', param('id').isInt(), handleValidation, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      'DELETE FROM colleges WHERE id = $1',
      [parseInt(req.params.id)]
    );
    if (!rowCount) return res.status(404).json({ error: 'College not found' });
    res.json({ message: 'College deleted successfully' });
  } catch (err) {
    if (err.code === '23503')
      return res.status(409).json({ error: 'Cannot delete college with existing employees' });
    console.error('DELETE /colleges/:id error:', err.message);
    res.status(500).json({ error: 'Failed to delete college' });
  }
});

module.exports = router;
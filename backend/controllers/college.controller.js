import { pool } from '../config/db.js';

// GET all colleges
export const getColleges = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM colleges ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ADD new college
export const addCollege = async (req, res) => {
  try {
    const { name, code } = req.body;

    const result = await pool.query(
      'INSERT INTO colleges (name, code) VALUES ($1, $2) RETURNING *',
      [name, code]
    );

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
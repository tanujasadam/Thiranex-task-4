const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
require('dotenv').config();

const colors = ['#6366f1','#ec4899','#f59e0b','#22c55e','#3b82f6','#a855f7','#ef4444','#14b8a6'];

router.post('/register', async (req, res) => {
  const { name, email, password, bio } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ success: false, error: 'Name, email and password are required.' });
  if (password.length < 6)
    return res.status(400).json({ success: false, error: 'Password must be at least 6 characters.' });
  try {
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length)
      return res.status(400).json({ success: false, error: 'Email already registered.' });
    const hashed = await bcrypt.hash(password, 12);
    const color = colors[Math.floor(Math.random() * colors.length)];
    const [result] = await db.query(
      'INSERT INTO users (name, email, password, bio, avatar_color) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashed, bio || null, color]
    );
    const token = jwt.sign({ id: result.insertId, name, email }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
    res.status(201).json({ success: true, token, user: { id: result.insertId, name, email, avatar_color: color } });
  } catch { res.status(500).json({ success: false, error: 'Registration failed.' }); }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ success: false, error: 'Email and password are required.' });
  try {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
    res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email, avatar_color: user.avatar_color, bio: user.bio } });
  } catch { res.status(500).json({ success: false, error: 'Login failed.' }); }
});

router.get('/me', require('../middleware/auth'), async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, name, email, bio, avatar_color, created_at FROM users WHERE id = ?', [req.user.id]);
    res.json({ success: true, user: rows[0] });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

router.put('/profile', require('../middleware/auth'), async (req, res) => {
  const { name, bio } = req.body;
  try {
    await db.query('UPDATE users SET name=?, bio=? WHERE id=?', [name, bio || null, req.user.id]);
    res.json({ success: true, message: 'Profile updated.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to update profile.' }); }
});

module.exports = router;

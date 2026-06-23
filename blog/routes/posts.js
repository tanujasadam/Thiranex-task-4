const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const upload = require('../middleware/upload');

function slugify(str) {
  return str.toLowerCase().trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '') + '-' + Date.now().toString().slice(-6);
}

// GET ALL POSTS (public, with optional auth to know if user liked)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, search, sort } = req.query;
    let query = `
      SELECT p.*, u.name as author_name, u.avatar_color, c.name as category_name, c.slug as category_slug,
      (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
      (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count
      ${req.user ? `, (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ${req.user.id}) as user_liked` : ', 0 as user_liked'}
      FROM posts p
      JOIN users u ON p.user_id = u.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.status = 'published'`;
    const params = [];
    if (category) { query += ' AND c.slug = ?'; params.push(category); }
    if (search) { query += ' AND (p.title LIKE ? OR p.content LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    if (sort === 'popular') query += ' ORDER BY p.views DESC';
    else if (sort === 'most_liked') query += ' ORDER BY like_count DESC';
    else query += ' ORDER BY p.created_at DESC';
    const [rows] = await db.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch posts.' });
  }
});

// GET MY POSTS (drafts + published)
router.get('/my', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.*, c.name as category_name FROM posts p LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.user_id = ? ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch { res.status(500).json({ success: false, error: 'Failed to fetch your posts.' }); }
});

// GET CATEGORIES
router.get('/meta/categories', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.*, COUNT(p.id) as post_count FROM categories c
       LEFT JOIN posts p ON c.id = p.category_id AND p.status = 'published'
       GROUP BY c.id ORDER BY c.name`
    );
    res.json({ success: true, data: rows });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

// GET SINGLE POST BY SLUG (and increment views)
router.get('/:slug', optionalAuth, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.*, u.name as author_name, u.avatar_color, u.bio as author_bio,
       c.name as category_name, c.slug as category_slug,
       (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count
       ${req.user ? `, (SELECT COUNT(*) FROM likes WHERE post_id = p.id AND user_id = ${req.user.id}) as user_liked` : ', 0 as user_liked'}
       FROM posts p JOIN users u ON p.user_id = u.id LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.slug = ?`,
      [req.params.slug]
    );
    if (!rows.length) return res.status(404).json({ success: false, error: 'Post not found.' });
    await db.query('UPDATE posts SET views = views + 1 WHERE id = ?', [rows[0].id]);
    res.json({ success: true, data: rows[0] });
  } catch { res.status(500).json({ success: false, error: 'Failed to fetch post.' }); }
});

// CREATE POST
router.post('/', auth, upload.single('image'), async (req, res) => {
  const { title, content, excerpt, category_id, status } = req.body;
  if (!title || !content) return res.status(400).json({ success: false, error: 'Title and content are required.' });
  try {
    const slug = slugify(title);
    const image_url = req.file ? `/uploads/${req.file.filename}` : (req.body.image_url || null);
    const [result] = await db.query(
      'INSERT INTO posts (user_id, category_id, title, slug, content, excerpt, image_url, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, category_id || null, title, slug, content, excerpt || content.slice(0, 150) + '...', image_url, status || 'published']
    );
    const [rows] = await db.query('SELECT * FROM posts WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to create post.' });
  }
});

// UPDATE POST
router.put('/:id', auth, upload.single('image'), async (req, res) => {
  const { title, content, excerpt, category_id, status } = req.body;
  try {
    const [existing] = await db.query('SELECT * FROM posts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!existing.length) return res.status(404).json({ success: false, error: 'Post not found or not yours.' });
    const image_url = req.file ? `/uploads/${req.file.filename}` : (req.body.image_url || existing[0].image_url);
    await db.query(
      'UPDATE posts SET title=?, content=?, excerpt=?, category_id=?, status=?, image_url=? WHERE id=?',
      [title, content, excerpt, category_id || null, status, image_url, req.params.id]
    );
    const [rows] = await db.query('SELECT * FROM posts WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch { res.status(500).json({ success: false, error: 'Failed to update post.' }); }
});

// DELETE POST
router.delete('/:id', auth, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM posts WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, error: 'Post not found or not yours.' });
    res.json({ success: true, message: 'Post deleted.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to delete post.' }); }
});

// LIKE / UNLIKE POST
router.post('/:id/like', auth, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT id FROM likes WHERE post_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (existing.length) {
      await db.query('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [req.params.id, req.user.id]);
      res.json({ success: true, liked: false, message: 'Like removed.' });
    } else {
      await db.query('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [req.params.id, req.user.id]);
      res.json({ success: true, liked: true, message: 'Post liked!' });
    }
  } catch { res.status(500).json({ success: false, error: 'Failed to toggle like.' }); }
});

module.exports = router;

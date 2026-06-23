const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// GET COMMENTS FOR A POST (with nested replies)
router.get('/post/:postId', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.*, u.name as author_name, u.avatar_color
       FROM comments c JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ? ORDER BY c.created_at ASC`,
      [req.params.postId]
    );
    // Build nested tree: top-level comments with their replies
    const map = {};
    rows.forEach(c => { c.replies = []; map[c.id] = c; });
    const tree = [];
    rows.forEach(c => {
      if (c.parent_id && map[c.parent_id]) {
        map[c.parent_id].replies.push(c);
      } else if (!c.parent_id) {
        tree.push(c);
      }
    });
    res.json({ success: true, data: tree, total: rows.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch comments.' });
  }
});

// ADD COMMENT
router.post('/', auth, async (req, res) => {
  const { post_id, content, parent_id } = req.body;
  if (!post_id || !content?.trim())
    return res.status(400).json({ success: false, error: 'Post ID and comment content are required.' });
  try {
    const [result] = await db.query(
      'INSERT INTO comments (post_id, user_id, parent_id, content) VALUES (?, ?, ?, ?)',
      [post_id, req.user.id, parent_id || null, content.trim()]
    );
    const [rows] = await db.query(
      `SELECT c.*, u.name as author_name, u.avatar_color FROM comments c
       JOIN users u ON c.user_id = u.id WHERE c.id = ?`,
      [result.insertId]
    );
    res.status(201).json({ success: true, data: { ...rows[0], replies: [] } });
  } catch { res.status(500).json({ success: false, error: 'Failed to add comment.' }); }
});

// UPDATE COMMENT
router.put('/:id', auth, async (req, res) => {
  const { content } = req.body;
  if (!content?.trim()) return res.status(400).json({ success: false, error: 'Content is required.' });
  try {
    const [result] = await db.query(
      'UPDATE comments SET content = ? WHERE id = ? AND user_id = ?',
      [content.trim(), req.params.id, req.user.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, error: 'Comment not found or not yours.' });
    res.json({ success: true, message: 'Comment updated.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to update comment.' }); }
});

// DELETE COMMENT
router.delete('/:id', auth, async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM comments WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, error: 'Comment not found or not yours.' });
    res.json({ success: true, message: 'Comment deleted.' });
  } catch { res.status(500).json({ success: false, error: 'Failed to delete comment.' }); }
});

module.exports = router;

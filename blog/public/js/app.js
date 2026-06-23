/* ═══════════════════════════════════════
   INKWELL — Blog Frontend JS
═══════════════════════════════════════ */

const API = '';
let token = localStorage.getItem('token');
let currentUser = JSON.parse(localStorage.getItem('user') || 'null');
let currentCategory = '';
let currentSort = '';
let currentSearch = '';
let currentPostSlug = '';
let currentPostId = null;
let replyingTo = null;
let uploadedImageFile = null;

window.addEventListener('DOMContentLoaded', () => {
  if (token && currentUser) setupUser();
  loadCategories();
  loadPosts();
});

function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${name}`).classList.add('active');
  closeDropdown();
  if (name === 'myposts') loadMyPosts();
  if (name === 'profile') loadProfile();
  if (name === 'write') resetWriteForm();
  if (name === 'home') loadPosts();
  window.scrollTo(0, 0);
}

function setupUser() {
  document.getElementById('authBtns').style.display = 'none';
  document.getElementById('userMenu').style.display = 'flex';
  document.getElementById('navUserName').textContent = currentUser.name.split(' ')[0];
  document.getElementById('navUserAvatar').textContent = currentUser.name.charAt(0).toUpperCase();
  document.getElementById('navUserAvatar').style.background = currentUser.avatar_color || '#6366f1';
}

function saveAuth(t, user) {
  token = t; currentUser = user;
  localStorage.setItem('token', t);
  localStorage.setItem('user', JSON.stringify(user));
}

function logout() {
  token = null; currentUser = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  document.getElementById('authBtns').style.display = 'flex';
  document.getElementById('userMenu').style.display = 'none';
  showPage('home');
  showToast('Logged out successfully!');
}

function toggleDropdown() {
  const menu = document.getElementById('dropdownMenu');
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
}
function closeDropdown() { document.getElementById('dropdownMenu').style.display = 'none'; }
document.addEventListener('click', e => { if (!e.target.closest('.user-dropdown')) closeDropdown(); });

function showAuthModal(tab = 'login') {
  document.getElementById('authModal').style.display = 'flex';
  switchAuthTab(tab);
  document.getElementById('authError').textContent = '';
}
function closeAuthModal() { document.getElementById('authModal').style.display = 'none'; }
function switchAuthTab(tab) {
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('registerTab').classList.toggle('active', tab === 'register');
}

async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('authError');
  const btn = document.getElementById('loginBtnText');
  if (!email || !password) { errEl.textContent = 'Please fill all fields.'; return; }
  btn.textContent = 'Logging in...';
  try {
    const res = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const data = await res.json();
    if (!data.success) { errEl.textContent = data.error; return; }
    saveAuth(data.token, data.user);
    setupUser(); closeAuthModal();
    showToast(`Welcome back, ${data.user.name.split(' ')[0]}! 👋`, 'success');
    loadPosts();
  } catch { errEl.textContent = 'Network error.'; }
  finally { btn.textContent = 'Login →'; }
}

async function register() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const errEl = document.getElementById('authError');
  const btn = document.getElementById('regBtnText');
  if (!name || !email || !password) { errEl.textContent = 'Please fill all fields.'; return; }
  btn.textContent = 'Creating account...';
  try {
    const res = await fetch(`${API}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password }) });
    const data = await res.json();
    if (!data.success) { errEl.textContent = data.error; return; }
    saveAuth(data.token, data.user);
    setupUser(); closeAuthModal();
    showToast(`Welcome, ${data.user.name.split(' ')[0]}! 🎉`, 'success');
    loadPosts();
  } catch { errEl.textContent = 'Network error.'; }
  finally { btn.textContent = 'Create Account →'; }
}

async function api(method, path, body, isForm = false) {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (!isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}/api${path}`, { method, headers, body: isForm ? body : (body ? JSON.stringify(body) : undefined) });
  if (res.status === 401) { logout(); return null; }
  return res.json();
}

async function loadCategories() {
  try {
    const data = await api('GET', '/posts/meta/categories');
    if (!data?.success) return;
    document.getElementById('categoryBtns').innerHTML = data.data.map(c =>
      `<button class="cat-btn" onclick="filterCategory('${c.slug}', this)">${escHtml(c.name)} (${c.post_count})</button>`
    ).join('');
    const sel = document.getElementById('postCategory');
    if (sel) sel.innerHTML = `<option value="">No Category</option>` + data.data.map(c => `<option value="${c.id}">${escHtml(c.name)}</option>`).join('');
  } catch {}
}

async function loadPosts() {
  const grid = document.getElementById('postsGrid');
  grid.innerHTML = '<div class="loading">Loading posts...</div>';
  try {
    let url = '/posts?';
    if (currentCategory) url += `category=${currentCategory}&`;
    if (currentSort) url += `sort=${currentSort}&`;
    if (currentSearch) url += `search=${encodeURIComponent(currentSearch)}&`;
    const data = await api('GET', url);
    if (!data?.success) { grid.innerHTML = '<div class="loading">Failed to load posts.</div>'; return; }
    if (!data.data.length) { grid.innerHTML = '<div class="loading">No posts found.</div>'; return; }
    grid.innerHTML = data.data.map(postCard).join('');
  } catch { grid.innerHTML = '<div class="loading">Failed to load posts.</div>'; }
}

function postCard(p) {
  const date = new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return `
    <div class="post-card" onclick="openPost('${p.slug}')">
      ${p.image_url ? `<div class="post-card-img"><img src="${p.image_url}" alt="${escHtml(p.title)}" onerror="this.parentElement.style.display='none'"/></div>` : ''}
      <div class="post-card-body">
        ${p.category_name ? `<div class="post-card-cat">${escHtml(p.category_name)}</div>` : ''}
        <div class="post-card-title">${escHtml(p.title)}</div>
        <div class="post-card-excerpt">${escHtml(p.excerpt || '')}</div>
        <div class="post-card-meta">
          <div class="post-card-author">
            <span class="user-avatar-sm" style="background:${p.avatar_color || '#6366f1'}">${p.author_name.charAt(0).toUpperCase()}</span>
            ${escHtml(p.author_name)} · ${date}
          </div>
          <div class="post-card-stats">
            <span>👁️ ${p.views}</span>
            <span>❤️ ${p.like_count}</span>
            <span>💬 ${p.comment_count}</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function filterCategory(slug, btn) {
  currentCategory = slug;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('sectionTitle').textContent = slug ? btn.textContent.replace(/\s*\(\d+\)$/, '') : 'Latest Posts';
  loadPosts();
}

function applySort() { currentSort = document.getElementById('sortSelect').value; loadPosts(); }

let searchTimeout;
function handleSearch() {
  currentSearch = document.getElementById('navSearch').value.trim();
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => { showPage('home'); loadPosts(); }, 400);
}

// ── SINGLE POST ───────────────────────
async function openPost(slug) {
  currentPostSlug = slug;
  showPage('post');
  document.getElementById('postDetail').innerHTML = '<div class="loading">Loading post...</div>';
  try {
    const data = await api('GET', `/posts/${slug}`);
    if (!data?.success) { document.getElementById('postDetail').innerHTML = '<div class="loading">Post not found.</div>'; return; }
    const p = data.data;
    currentPostId = p.id;
    const date = new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    document.getElementById('postDetail').innerHTML = `
      <div class="post-header">
        ${p.category_name ? `<span class="post-cat-badge">${escHtml(p.category_name)}</span>` : ''}
        <h1 class="post-title">${escHtml(p.title)}</h1>
        <div class="post-author-row">
          <div class="author-avatar" style="background:${p.avatar_color || '#6366f1'}">${p.author_name.charAt(0).toUpperCase()}</div>
          <div>
            <div class="author-name">${escHtml(p.author_name)}</div>
            <div class="author-meta">${date} · ${p.views} views</div>
          </div>
        </div>
      </div>
      ${p.image_url ? `<img src="${p.image_url}" alt="${escHtml(p.title)}" class="post-img" onerror="this.style.display='none'"/>` : ''}
      <div class="post-content">${escHtml(p.content)}</div>
      <div class="post-actions-bar">
        <button class="btn-like ${p.user_liked ? 'liked' : ''}" id="likeBtn" onclick="toggleLike(${p.id})">
          ${p.user_liked ? '❤️' : '🤍'} <span id="likeCount">${p.like_count}</span> Likes
        </button>
        <span class="post-views">👁️ ${p.views} views</span>
      </div>
    `;
    loadComments(p.id);
  } catch { document.getElementById('postDetail').innerHTML = '<div class="loading">Failed to load post.</div>'; }
}

async function toggleLike(postId) {
  if (!token) { showAuthModal('login'); showToast('Please login to like posts!', 'error'); return; }
  try {
    const data = await api('POST', `/posts/${postId}/like`);
    if (!data?.success) return;
    const btn = document.getElementById('likeBtn');
    const countEl = document.getElementById('likeCount');
    let count = parseInt(countEl.textContent);
    if (data.liked) {
      btn.classList.add('liked'); btn.innerHTML = `❤️ <span id="likeCount">${count + 1}</span> Likes`;
    } else {
      btn.classList.remove('liked'); btn.innerHTML = `🤍 <span id="likeCount">${count - 1}</span> Likes`;
    }
  } catch {}
}

// ── COMMENTS ──────────────────────────
async function loadComments(postId) {
  const wrap = document.getElementById('commentFormWrap');
  if (token) {
    wrap.innerHTML = `
      <div class="comment-form">
        <textarea id="newCommentText" rows="3" placeholder="Share your thoughts..."></textarea>
        <button class="btn-comment-submit" onclick="submitComment(${postId})">Post Comment</button>
      </div>`;
  } else {
    wrap.innerHTML = `<p style="color:var(--text3);margin-bottom:1.5rem;font-size:0.9rem;">Please <a href="#" onclick="showAuthModal('login')" style="color:var(--accent)">login</a> to comment.</p>`;
  }

  const list = document.getElementById('commentsList');
  list.innerHTML = '<div class="loading">Loading comments...</div>';
  try {
    const data = await api('GET', `/comments/post/${postId}`);
    document.getElementById('commentsHeading').textContent = `Comments (${data.total || 0})`;
    if (!data?.data?.length) {
      list.innerHTML = '<div class="empty-comments">No comments yet. Be the first to share your thoughts!</div>';
      return;
    }
    list.innerHTML = data.data.map(c => commentItem(c, postId)).join('');
  } catch { list.innerHTML = '<div class="loading">Failed to load comments.</div>'; }
}

function commentItem(c, postId) {
  const time = timeAgo(c.created_at);
  const isMine = currentUser && currentUser.id === c.user_id;
  return `
    <div class="comment-item">
      <div class="comment-header">
        <span class="comment-avatar" style="background:${c.avatar_color || '#6366f1'}">${c.author_name.charAt(0).toUpperCase()}</span>
        <span class="comment-author">${escHtml(c.author_name)}</span>
        <span class="comment-time">${time}</span>
      </div>
      <div class="comment-text">${escHtml(c.content)}</div>
      <div class="comment-footer-row">
        ${token ? `<button class="comment-action-btn" onclick="showReplyForm(${c.id}, ${postId})">Reply</button>` : ''}
        ${isMine ? `<button class="comment-action-btn" onclick="deleteComment(${c.id}, ${postId})">Delete</button>` : ''}
      </div>
      <div id="replyForm-${c.id}"></div>
      ${c.replies && c.replies.length ? `<div class="comment-replies">${c.replies.map(r => commentItem(r, postId)).join('')}</div>` : ''}
    </div>
  `;
}

function showReplyForm(commentId, postId) {
  document.querySelectorAll('[id^="replyForm-"]').forEach(el => el.innerHTML = '');
  document.getElementById(`replyForm-${commentId}`).innerHTML = `
    <div class="reply-form">
      <textarea id="replyText-${commentId}" rows="2" placeholder="Write a reply..." style="width:100%;padding:0.6rem;border:1.5px solid var(--border);border-radius:8px;outline:none;resize:vertical;font-family:var(--font);font-size:0.85rem;"></textarea>
      <div style="display:flex;gap:0.5rem;margin-top:0.5rem;">
        <button class="btn-comment-submit" style="padding:0.4rem 1rem;font-size:0.8rem;" onclick="submitReply(${commentId}, ${postId})">Reply</button>
        <button class="btn-cancel" style="padding:0.4rem 1rem;font-size:0.8rem;" onclick="document.getElementById('replyForm-${commentId}').innerHTML=''">Cancel</button>
      </div>
    </div>`;
}

async function submitComment(postId) {
  const text = document.getElementById('newCommentText').value.trim();
  if (!text) { showToast('Comment cannot be empty.', 'error'); return; }
  try {
    const data = await api('POST', '/comments', { post_id: postId, content: text });
    if (!data?.success) { showToast(data?.error || 'Failed to comment.', 'error'); return; }
    document.getElementById('newCommentText').value = '';
    showToast('Comment posted! 💬', 'success');
    loadComments(postId);
  } catch { showToast('Failed to post comment.', 'error'); }
}

async function submitReply(parentId, postId) {
  const text = document.getElementById(`replyText-${parentId}`).value.trim();
  if (!text) { showToast('Reply cannot be empty.', 'error'); return; }
  try {
    const data = await api('POST', '/comments', { post_id: postId, content: text, parent_id: parentId });
    if (!data?.success) { showToast(data?.error || 'Failed to reply.', 'error'); return; }
    showToast('Reply posted! 💬', 'success');
    loadComments(postId);
  } catch { showToast('Failed to post reply.', 'error'); }
}

async function deleteComment(id, postId) {
  if (!confirm('Delete this comment?')) return;
  try {
    await api('DELETE', `/comments/${id}`);
    showToast('Comment deleted.');
    loadComments(postId);
  } catch { showToast('Failed to delete.', 'error'); }
}

// ── WRITE POST ────────────────────────
function resetWriteForm() {
  document.getElementById('writeTitle').textContent = '✍️ Write a New Post';
  document.getElementById('saveBtnText').textContent = 'Publish Post →';
  document.getElementById('editPostId').value = '';
  document.getElementById('postTitle').value = '';
  document.getElementById('postCategory').value = '';
  document.getElementById('postStatus').value = 'published';
  document.getElementById('postExcerpt').value = '';
  document.getElementById('postContent').value = '';
  document.getElementById('postError').textContent = '';
  document.getElementById('postImageFile').value = '';
  document.getElementById('imagePreview').style.display = 'none';
  uploadedImageFile = null;
}

function previewImage() {
  const file = document.getElementById('postImageFile').files[0];
  if (!file) return;
  uploadedImageFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById('imagePreviewImg').src = e.target.result;
    document.getElementById('imagePreview').style.display = 'inline-block';
  };
  reader.readAsDataURL(file);
}

function removeImage() {
  uploadedImageFile = null;
  document.getElementById('postImageFile').value = '';
  document.getElementById('imagePreview').style.display = 'none';
}

async function savePost() {
  if (!token) { showAuthModal('login'); return; }
  const id = document.getElementById('editPostId').value;
  const title = document.getElementById('postTitle').value.trim();
  const content = document.getElementById('postContent').value.trim();
  const errEl = document.getElementById('postError');
  if (!title || !content) { errEl.textContent = 'Title and content are required.'; return; }

  const formData = new FormData();
  formData.append('title', title);
  formData.append('content', content);
  formData.append('excerpt', document.getElementById('postExcerpt').value.trim());
  formData.append('category_id', document.getElementById('postCategory').value);
  formData.append('status', document.getElementById('postStatus').value);
  if (uploadedImageFile) formData.append('image', uploadedImageFile);

  const btn = document.getElementById('saveBtnText');
  btn.textContent = 'Saving...';
  try {
    const data = id
      ? await api('PUT', `/posts/${id}`, formData, true)
      : await api('POST', '/posts', formData, true);
    if (!data?.success) { errEl.textContent = data?.error || 'Failed to save post.'; return; }
    showToast(id ? 'Post updated!' : 'Post published! 🎉', 'success');
    showPage('myposts');
  } catch { errEl.textContent = 'Network error.'; }
  finally { btn.textContent = id ? 'Update Post →' : 'Publish Post →'; }
}

// ── MY POSTS ──────────────────────────
async function loadMyPosts() {
  if (!token) { showPage('home'); showAuthModal('login'); return; }
  const container = document.getElementById('myPostsList');
  container.innerHTML = '<div class="loading">Loading your posts...</div>';
  try {
    const data = await api('GET', '/posts/my');
    if (!data?.data?.length) {
      container.innerHTML = `<div class="empty-state"><p>You haven't written any posts yet.</p><button class="nav-btn btn-primary" style="margin-top:1rem" onclick="showPage('write')">Write your first post</button></div>`;
      return;
    }
    container.innerHTML = data.data.map(p => {
      const date = new Date(p.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      return `
        <div class="my-post-card">
          ${p.image_url ? `<img src="${p.image_url}" class="my-post-img"/>` : `<div class="my-post-img" style="display:flex;align-items:center;justify-content:center;font-size:2rem;">📄</div>`}
          <div class="my-post-info">
            <div class="my-post-title">${escHtml(p.title)}</div>
            <div class="my-post-meta">
              <span class="status-badge status-${p.status}">${p.status}</span>
              <span>${date}</span>
              <span>👁️ ${p.views} views</span>
              ${p.category_name ? `<span>${escHtml(p.category_name)}</span>` : ''}
            </div>
          </div>
          <div class="my-post-actions">
            <button class="btn-edit-sm" onclick="editPost(${p.id})">Edit</button>
            <button class="btn-del-sm" onclick="deletePost(${p.id})">Delete</button>
          </div>
        </div>
      `;
    }).join('');
  } catch { container.innerHTML = '<div class="loading">Failed to load your posts.</div>'; }
}

async function editPost(id) {
  try {
    const data = await api('GET', '/posts/my');
    const p = data?.data?.find(x => x.id === id);
    if (!p) return;
    showPage('write');
    document.getElementById('writeTitle').textContent = '✏️ Edit Post';
    document.getElementById('saveBtnText').textContent = 'Update Post →';
    document.getElementById('editPostId').value = p.id;
    document.getElementById('postTitle').value = p.title;
    document.getElementById('postCategory').value = p.category_id || '';
    document.getElementById('postStatus').value = p.status;
    document.getElementById('postExcerpt').value = p.excerpt || '';
    document.getElementById('postContent').value = p.content;
    if (p.image_url) {
      document.getElementById('imagePreviewImg').src = p.image_url;
      document.getElementById('imagePreview').style.display = 'inline-block';
    }
  } catch {}
}

async function deletePost(id) {
  if (!confirm('Delete this post permanently?')) return;
  try {
    await api('DELETE', `/posts/${id}`);
    showToast('Post deleted.', 'success');
    loadMyPosts();
  } catch { showToast('Failed to delete.', 'error'); }
}

// ── PROFILE ───────────────────────────
async function loadProfile() {
  if (!token) { showPage('home'); return; }
  try {
    const data = await api('GET', '/auth/me');
    if (!data?.user) return;
    const u = data.user;
    document.getElementById('profileAvatar').textContent = u.name.charAt(0).toUpperCase();
    document.getElementById('profileAvatar').style.background = u.avatar_color || '#6366f1';
    document.getElementById('profileName').value = u.name;
    document.getElementById('profileEmail').value = u.email;
    document.getElementById('profileBio').value = u.bio || '';
  } catch {}
}

async function updateProfile() {
  const name = document.getElementById('profileName').value.trim();
  const bio = document.getElementById('profileBio').value.trim();
  const msgEl = document.getElementById('profileMsg');
  if (!name) { msgEl.textContent = 'Name is required.'; return; }
  try {
    const data = await api('PUT', '/auth/profile', { name, bio });
    if (!data?.success) { msgEl.textContent = data?.error || 'Failed.'; return; }
    currentUser.name = name;
    localStorage.setItem('user', JSON.stringify(currentUser));
    setupUser();
    msgEl.style.color = 'var(--green)';
    msgEl.textContent = 'Profile updated successfully! ✓';
    showToast('Profile updated!', 'success');
  } catch { msgEl.textContent = 'Network error.'; }
}

// ── UTILS ─────────────────────────────
function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function timeAgo(dateStr) {
  const date = new Date(dateStr);
  const seconds = Math.floor((Date.now() - date) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3000);
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeAuthModal(); closeDropdown(); } });

CREATE DATABASE IF NOT EXISTS blog_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE blog_db;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  bio TEXT,
  avatar_color VARCHAR(20) DEFAULT '#6366f1',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  category_id INT,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  excerpt VARCHAR(500),
  image_url VARCHAR(500),
  status ENUM('draft','published') DEFAULT 'published',
  views INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  parent_id INT DEFAULT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS likes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_like (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

INSERT INTO categories (name, slug) VALUES
('Technology','technology'),('Lifestyle','lifestyle'),('Travel','travel'),
('Food','food'),('Education','education'),('Personal','personal');

INSERT INTO users (name, email, password, bio, avatar_color) VALUES
('Admin User', 'admin@blog.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/lewfBkDmn6DzJsJGy', 'Platform administrator and content creator.', '#6366f1');

INSERT INTO posts (user_id, category_id, title, slug, content, excerpt, image_url, status, views) VALUES
(1, 1, 'Getting Started with Node.js', 'getting-started-with-nodejs', 
'Node.js has revolutionized backend development by allowing JavaScript to run outside the browser. In this post, we explore the fundamentals of Node.js, its event-driven architecture, and how to build your first server.\n\nNode.js uses a non-blocking I/O model which makes it lightweight and efficient, perfect for data-intensive real-time applications. Whether you are building REST APIs, real-time chat applications, or microservices, Node.js provides the tools you need.\n\nTo get started, install Node.js from the official website, then create your first file with a simple HTTP server using the built-in http module or Express.js framework for more advanced routing capabilities.',
'Learn the basics of Node.js and how to build your first server application.',
'https://images.unsplash.com/photo-1627398242454-45a1465c2479?w=800', 'published', 145),

(1, 1, 'Why MySQL is Still Relevant in 2026', 'why-mysql-still-relevant-2026',
'Despite the rise of NoSQL databases, MySQL remains one of the most popular relational database systems in the world. Its reliability, ACID compliance, and mature ecosystem make it a top choice for many applications.\n\nMySQL excels in scenarios requiring complex queries, joins, and transactional integrity. With features like replication, partitioning, and full-text search, it continues to power some of the largest websites globally.\n\nFor full-stack developers, understanding MySQL fundamentals like normalization, indexing, and query optimization remains an essential skill in 2026 and beyond.',
'Exploring why MySQL continues to be a top database choice for modern applications.',
'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=800', 'published', 98),

(1, 5, 'My Internship Journey at Thiranex', 'my-internship-journey-thiranex',
'Starting an internship can be both exciting and nerve-wracking. I want to share my experience working through real-world projects including a portfolio website, task manager, e-commerce platform, and now this blog platform.\n\nEach project taught me something new about full-stack development using HTML, CSS, JavaScript, Node.js, Express, and MySQL. From setting up databases to building REST APIs and creating responsive user interfaces, the learning curve has been steep but rewarding.\n\nThe biggest takeaway has been understanding how frontend and backend pieces connect together to create a complete working application.',
'Sharing my personal journey through hands-on full-stack development projects.',
'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800', 'published', 212);

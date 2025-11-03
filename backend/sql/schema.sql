-- Smart City database schema for WAMP (MySQL)
-- Run these commands in phpMyAdmin or MySQL client

-- 1) Create database (adjust charset/collation to your locale if desired)
CREATE DATABASE IF NOT EXISTS smartcity
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE smartcity;

-- 2) Users table with hashed passwords (bcrypt), avatar URL, unique emails
CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(120)    NOT NULL,
  email         VARCHAR(190)    NOT NULL,
  password_hash VARCHAR(255)    NOT NULL,
  avatar_url    VARCHAR(500)    NULL,
  role          ENUM('user','admin') NOT NULL DEFAULT 'user',
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login_at DATETIME        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_created_at (created_at)
) ENGINE=InnoDB;

-- 3) Images metadata (used by uploads endpoints). Requires users table above.
CREATE TABLE IF NOT EXISTS images (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  title       VARCHAR(255) NULL,
  filename    VARCHAR(255) NOT NULL,
  url         VARCHAR(700) NOT NULL,
  mime        VARCHAR(100) NOT NULL,
  size        BIGINT UNSIGNED NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_images_user_created (user_id, created_at),
  CONSTRAINT fk_images_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Optional: seed an admin user later by inserting a bcrypt hash.
-- Example for password 'admin123' (generate with node or an online bcrypt tool):
-- INSERT INTO users (name, email, password_hash, role) VALUES ('Admin','admin@example.com','$2a$10$REPLACE_WITH_HASH','admin');

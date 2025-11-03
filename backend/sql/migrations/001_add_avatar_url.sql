-- Add avatar_url column to users table (nullable URL, up to 500 chars)
ALTER TABLE users
  ADD COLUMN avatar_url VARCHAR(500) NULL AFTER password_hash;


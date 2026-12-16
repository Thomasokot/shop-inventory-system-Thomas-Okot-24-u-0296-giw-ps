CREATE TABLE password_reset_tokens (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_password_reset_tokens_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_password_reset_tokens_user (user_id, used_at, expires_at)
) ENGINE=InnoDB;

CREATE TABLE password_reset_attempts (
    fingerprint CHAR(64) PRIMARY KEY,
    attempt_count SMALLINT UNSIGNED NOT NULL,
    window_started_at DATETIME NOT NULL,
    INDEX idx_password_reset_attempts_window (window_started_at)
) ENGINE=InnoDB;

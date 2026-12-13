-- 账号资料由后端统一维护，手机号码用于登录
CREATE TABLE IF NOT EXISTS accounts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    phone VARCHAR(11) CHARACTER SET ascii NOT NULL,
    password_hash VARCHAR(255) CHARACTER SET ascii NOT NULL,
    nickname VARCHAR(12) NOT NULL,
    biography VARCHAR(30) NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY unique_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 一台设备对应一次登录，退出时只撤销本次会话
CREATE TABLE IF NOT EXISTS account_sessions (
    token_hash BINARY(32) NOT NULL,
    account_id BIGINT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    PRIMARY KEY (token_hash),
    KEY sessions_by_account (account_id),
    KEY sessions_by_expiry (expires_at),
    FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

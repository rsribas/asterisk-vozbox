-- =============================================================================
-- Schema do banco da APLICAÇÃO (users + todos)
-- O CDR NÃO fica neste banco — ele é consultado remotamente (CDR_DB_*).
-- =============================================================================
-- Uso:
--   mysql -u root -p < 001_create_tables.sql
-- =============================================================================

CREATE DATABASE IF NOT EXISTS vozbox
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE vozbox;

-- -----------------------------------------------------------------------------
-- Tabela: users
-- Operadores e administradores do sistema. Senha armazenada apenas como hash.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name          VARCHAR(120)    NOT NULL,
  email         VARCHAR(180)    NOT NULL,
  password_hash VARCHAR(255)    NOT NULL COMMENT 'Hash bcrypt/argon2 — nunca armazene senha em texto puro',
  role          ENUM('admin', 'operador') NOT NULL DEFAULT 'operador',
  is_active     TINYINT(1)      NOT NULL DEFAULT 1,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  UNIQUE KEY uk_users_email (email),
  KEY idx_users_role_active (role, is_active)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Usuários do sistema de telemarketing';

-- -----------------------------------------------------------------------------
-- Tabela: todos
-- Lembretes de retorno dos operadores, vinculados ao usuário autenticado.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS todos (
  id           INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  user_id      INT UNSIGNED    NOT NULL,
  title        VARCHAR(200)    NOT NULL,
  description  TEXT            NULL,
  phone        VARCHAR(40)     NULL COMMENT 'Telefone do contato para retorno',
  due_at       DATETIME        NULL COMMENT 'Data/hora prevista do retorno',
  is_done      TINYINT(1)      NOT NULL DEFAULT 0,
  created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),

  KEY idx_todos_user_id (user_id),
  KEY idx_todos_user_done_due (user_id, is_done, due_at),

  CONSTRAINT fk_todos_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Lembretes de retorno dos operadores';

-- -----------------------------------------------------------------------------
-- Tabela: storage_configs
-- Credenciais do bucket S3 (gravações). Ver também 002_storage_configs.sql.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS storage_configs (
  id                 INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name               VARCHAR(120)    NOT NULL DEFAULT 'Gravações S3',
  bucket             VARCHAR(255)    NOT NULL,
  region             VARCHAR(64)     NOT NULL DEFAULT 'us-east-1',
  access_key_id      VARCHAR(255)    NOT NULL,
  secret_access_key  VARCHAR(512)    NOT NULL,
  endpoint           VARCHAR(255)    NULL,
  force_path_style   TINYINT(1)      NOT NULL DEFAULT 0,
  prefix             VARCHAR(255)    NOT NULL DEFAULT '',
  is_active          TINYINT(1)      NOT NULL DEFAULT 1,
  created_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  KEY idx_storage_configs_active (is_active)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Credenciais e parâmetros do bucket S3 para gravações';


-- =============================================================================
-- Schema do banco da APLICAÇÃO
-- (users + todos + storage_configs + records + facilidades)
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

-- -----------------------------------------------------------------------------
-- Tabela: records
-- Registros recebidos do integrador Asterisk AGI (parcial / filas de tratamento).
-- Ver também 003_records.sql para upgrades em bases já existentes.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS records (
  id                    INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  src                   VARCHAR(80)     NOT NULL DEFAULT '' COMMENT 'Origem da chamada',
  dst                   VARCHAR(80)     NOT NULL DEFAULT '' COMMENT 'Destino da chamada',
  status                TINYINT UNSIGNED NOT NULL DEFAULT 1
    COMMENT '1 = pendente, 0 = concluído',
  type                  TINYINT UNSIGNED NOT NULL
    COMMENT '1=cemig, 3=pix, 4=adm, 5=cartao credito, 6=boleto, 7=copasa, 8=ficha nova',
  userfield             VARCHAR(255)    NOT NULL DEFAULT ''
    COMMENT 'Identificador do arquivo WAV (parcial_records)',
  completed_by_user_id  INT UNSIGNED    NULL
    COMMENT 'ID do usuário que concluiu a monitoria (FK users)',
  created_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  KEY idx_records_status_created (status, created_at),
  KEY idx_records_type_status (type, status),
  KEY idx_records_src (src),
  KEY idx_records_dst (dst),
  KEY idx_records_completed_by (completed_by_user_id),

  CONSTRAINT fk_records_completed_by_user
    FOREIGN KEY (completed_by_user_id) REFERENCES users (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Registros AGI para tratamento (parcial)';

-- -----------------------------------------------------------------------------
-- Tabela: facilidades
-- Eventos de códigos de facilidade do PABX (AGI). Ver também 006_facilidades.sql.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS facilidades (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  extension   VARCHAR(32)      NOT NULL COMMENT 'Ramal (CALLERID)',
  code        TINYINT UNSIGNED NOT NULL
    COMMENT '1=entrada (ponto), 2=saida (ponto); futuros códigos PABX',
  uniqueid    VARCHAR(64)      NULL COMMENT 'agi_uniqueid quando disponível',
  created_at  DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  KEY idx_facilidades_extension_created (extension, created_at),
  KEY idx_facilidades_created (created_at),
  KEY idx_facilidades_code_created (code, created_at)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Eventos de facilidade PABX (ponto e futuros códigos)';


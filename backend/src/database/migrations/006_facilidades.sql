-- =============================================================================
-- Tabela facilidades — eventos de códigos de facilidade do PABX (AGI)
-- code: 1=entrada (ponto), 2=saida (ponto); extensível para futuros códigos
-- =============================================================================
-- Uso:
--   mysql -u root -p vozbox < 006_facilidades.sql
-- =============================================================================

USE vozbox;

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

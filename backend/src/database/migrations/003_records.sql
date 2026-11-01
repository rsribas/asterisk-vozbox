-- =============================================================================
-- Tabela: records
-- Registros recebidos do integrador Asterisk AGI (parcial / filas de tratamento)
-- Banco da APLICAÇÃO (vozbox)
-- =============================================================================
-- Uso (ambiente já existente):
--   mysql -u root -p vozbox < 003_records.sql
-- =============================================================================

USE vozbox;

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

-- Nota: em bases onde 003 já rodou sem completed_by_user_id, use 004_records_completed_by.sql

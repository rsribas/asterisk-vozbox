-- =============================================================================
-- Configurações de armazenamento (AWS S3 / S3-compatível)
-- Banco da APLICAÇÃO (vozbox)
-- =============================================================================
-- Uso (ambiente já existente):
--   mysql -u root -p vozbox < 002_storage_configs.sql
-- =============================================================================

USE vozbox;

CREATE TABLE IF NOT EXISTS storage_configs (
  id                 INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name               VARCHAR(120)    NOT NULL DEFAULT 'Gravações S3'
    COMMENT 'Nome amigável da configuração',
  bucket             VARCHAR(255)    NOT NULL COMMENT 'Nome do bucket S3',
  region             VARCHAR(64)     NOT NULL DEFAULT 'us-east-1'
    COMMENT 'Região AWS (ex.: us-east-1, sa-east-1)',
  access_key_id      VARCHAR(255)    NOT NULL COMMENT 'AWS Access Key ID',
  secret_access_key  VARCHAR(512)    NOT NULL COMMENT 'AWS Secret Access Key',
  endpoint           VARCHAR(255)    NULL
    COMMENT 'Endpoint customizado (MinIO / S3-compatível). NULL = AWS padrão',
  force_path_style   TINYINT(1)      NOT NULL DEFAULT 0
    COMMENT '1 = path-style (comum em MinIO)',
  prefix             VARCHAR(255)    NOT NULL DEFAULT ''
    COMMENT 'Prefixo padrão dentro do bucket (pasta de gravações)',
  is_active          TINYINT(1)      NOT NULL DEFAULT 1
    COMMENT 'Apenas uma config ativa é usada pela página de gravações',
  created_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (id),
  KEY idx_storage_configs_active (is_active)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci
  COMMENT='Credenciais e parâmetros do bucket S3 para gravações';

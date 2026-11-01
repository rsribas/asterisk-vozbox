-- =============================================================================
-- Upgrade: records.completed_by_user_id
-- Guarda o usuário que concluiu a monitoria (botão Concluir no frontend).
-- Banco da APLICAÇÃO (vozbox)
-- =============================================================================
-- Uso (ambiente já existente):
--   mysql -u root -p vozbox < 004_records_completed_by.sql
-- =============================================================================

USE vozbox;

ALTER TABLE records
  ADD COLUMN completed_by_user_id INT UNSIGNED NULL
    COMMENT 'ID do usuário que concluiu a monitoria (FK users)'
    AFTER userfield,
  ADD KEY idx_records_completed_by (completed_by_user_id),
  ADD CONSTRAINT fk_records_completed_by_user
    FOREIGN KEY (completed_by_user_id) REFERENCES users (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE;

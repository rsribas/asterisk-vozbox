-- =============================================================================
-- Documenta o novo type=8 (ficha nova) no comentário da coluna records.type
-- (TINYINT — sem ENUM; apenas atualização de comentário / documentação)
-- =============================================================================
-- Uso:
--   mysql -u root -p vozbox < 005_records_type_ficha_nova.sql
-- =============================================================================

USE vozbox;

ALTER TABLE records
  MODIFY COLUMN type TINYINT UNSIGNED NOT NULL
    COMMENT '1=cemig, 3=pix, 4=adm, 5=cartao credito, 6=boleto, 7=copasa, 8=ficha nova';

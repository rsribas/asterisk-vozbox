-- =============================================================================
-- Seed — Usuário administrador padrão
-- =============================================================================
-- Senha em texto puro (apenas para documentação): Admin@123
-- Armazenada abaixo como hash bcrypt (custo 10).
--
-- Uso manual:
--   mysql -u root -p vozbox < 001_admin_user.sql
--
-- No Docker Compose, este arquivo é aplicado automaticamente na 1ª subida do MySQL.
-- =============================================================================

USE vozbox;

INSERT INTO users (name, email, password_hash, role, is_active)
VALUES (
  'Administrador',
  'admin@vozbox.local',
  '$2a$10$Jn8VkyZtSTQzi5wLP.oEe.37MTFe/CEI5/7rKDqxux8DoOD4YKUqu',
  'admin',
  1
)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  password_hash = VALUES(password_hash),
  role = 'admin',
  is_active = 1,
  updated_at = CURRENT_TIMESTAMP;

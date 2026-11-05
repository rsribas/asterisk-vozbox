import { Sequelize } from 'sequelize';
import { env } from './env';

const commonOptions = {
  dialect: 'mysql' as const,
  logging: env.nodeEnv === 'development' ? console.log : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
};

/**
 * MySQL da aplicação (users, todos).
 * Sincronização automática desligada — use as migrations SQL.
 */
export const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  ...commonOptions,
  host: env.db.host,
  port: env.db.port,
  define: {
    underscored: true,
    timestamps: true,
  },
});

/**
 * MySQL remoto do CDR Asterisk (somente consultas).
 *
 * O Asterisk grava calldate em DATETIME no horário de Brasília (sem TZ).
 * Sem timezone aqui, o Sequelize assume UTC e a API/UI ficam −3h.
 */
export const sequelizeCdr = new Sequelize(env.cdrDb.name, env.cdrDb.user, env.cdrDb.password, {
  ...commonOptions,
  host: env.cdrDb.host,
  port: env.cdrDb.port,
  timezone: '-03:00',
  dialectOptions: {
    // mysql2: interpreta DATETIME do servidor no fuso de Brasília
    timezone: '-03:00',
  },
  define: {
    underscored: false,
    timestamps: false,
  },
});

let cdrAvailable = false;

export function isCdrAvailable(): boolean {
  return cdrAvailable;
}

/**
 * Testa conexões na subida:
 * - Banco da aplicação: obrigatório (falha = process exit)
 * - Banco CDR: opcional na subida (falha = API sobe; rotas CDR retornam 503)
 */
export async function testDatabaseConnection(): Promise<void> {
  await sequelize.authenticate();
  console.log(
    `MySQL app OK → ${env.db.user}@${env.db.host}:${env.db.port}/${env.db.name}`
  );

  try {
    await sequelizeCdr.authenticate();
    cdrAvailable = true;
    console.log(
      `MySQL CDR OK → ${env.cdrDb.user}@${env.cdrDb.host}:${env.cdrDb.port}/${env.cdrDb.name} (tabela ${env.cdrDb.table})`
    );
  } catch (error) {
    cdrAvailable = false;
    console.error(
      `MySQL CDR INDISPONÍVEL → ${env.cdrDb.user}@${env.cdrDb.host}:${env.cdrDb.port}/${env.cdrDb.name}`
    );
    console.error(
      'A API vai iniciar mesmo assim. Dashboard/CDR retornarão erro até o CDR responder.'
    );
    console.error(error);
  }
}

/** Revalida a conexão CDR (útil após falha temporária). */
export async function ensureCdrConnection(): Promise<void> {
  try {
    await sequelizeCdr.authenticate();
    cdrAvailable = true;
  } catch (error) {
    cdrAvailable = false;
    throw error;
  }
}

import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Centraliza e valida as variáveis de ambiente do backend.
 */
function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

/** Diretório dos Markdowns. Docker: /app/docs | local: <repo>/docs */
function resolveDocsDir(): string {
  if (process.env.DOCS_DIR && process.env.DOCS_DIR.trim()) {
    return path.resolve(process.env.DOCS_DIR.trim());
  }
  // backend/ → raiz do repo → docs/
  return path.resolve(process.cwd(), '..', 'docs');
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',

  /** Banco da aplicação (users, todos) — gerenciado pelo Compose/local */
  db: {
    host: requireEnv('DB_HOST', '127.0.0.1'),
    port: Number(process.env.DB_PORT ?? 3306),
    name: requireEnv('DB_NAME', 'vozbox'),
    user: requireEnv('DB_USER', 'root'),
    password: process.env.DB_PASSWORD ?? '',
  },

  /**
   * Banco remoto de CDR do Asterisk (somente leitura pela API).
   * Independente do banco da aplicação.
   */
  cdrDb: {
    host: requireEnv('CDR_DB_HOST', '127.0.0.1'),
    port: Number(process.env.CDR_DB_PORT ?? 3306),
    name: requireEnv('CDR_DB_NAME', 'asteriskcdrdb'),
    user: requireEnv('CDR_DB_USER', 'root'),
    password: process.env.CDR_DB_PASSWORD ?? '',
    table: process.env.CDR_DB_TABLE || 'cdr',
  },

  jwt: {
    secret: requireEnv('JWT_SECRET', 'vozbox-dev-secret'),
    expiresIn: requireEnv('JWT_EXPIRES_IN', '8h'),
  },

  /**
   * URL base dos áudios WAV dos registros parciais (campo userfield).
   * Ex.: http://192.168.1.50/parcial_records/
   */
  parcialRecordsUrl: (process.env.PARCIAL_RECORDS_URL ?? '').replace(/\/$/, ''),

  /** Pasta dos documentos Markdown (leitura/escrita via API) */
  docsDir: resolveDocsDir(),
} as const;

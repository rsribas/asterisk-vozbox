import { StorageConfig } from '../models/StorageConfig';

export interface PublicStorageConfig {
  id: number;
  name: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  /** Sempre mascarado nas respostas — use hasSecret para saber se existe */
  secretAccessKeyMasked: string;
  hasSecret: boolean;
  endpoint: string | null;
  forcePathStyle: boolean;
  prefix: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertStorageConfigInput {
  name?: string;
  bucket: string;
  region?: string;
  accessKeyId: string;
  /** Se omitido/vazio na atualização, mantém o secret atual */
  secretAccessKey?: string;
  endpoint?: string | null;
  forcePathStyle?: boolean;
  prefix?: string;
  isActive?: boolean;
}

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

function maskSecret(secret: string): string {
  if (!secret) return '';
  if (secret.length <= 4) return '****';
  return `${'*'.repeat(Math.min(secret.length - 4, 12))}${secret.slice(-4)}`;
}

function toPublic(config: StorageConfig): PublicStorageConfig {
  return {
    id: config.id,
    name: config.name,
    bucket: config.bucket,
    region: config.region,
    accessKeyId: config.accessKeyId,
    secretAccessKeyMasked: maskSecret(config.secretAccessKey),
    hasSecret: Boolean(config.secretAccessKey),
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    prefix: config.prefix,
    isActive: config.isActive,
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
}

/** Lista configurações (admin) — secret mascarado. */
export async function listStorageConfigs(): Promise<PublicStorageConfig[]> {
  const rows = await StorageConfig.findAll({ order: [['id', 'ASC']] });
  return rows.map(toPublic);
}

/** Retorna a configuração ativa (uso interno + status da página). */
export async function getActiveStorageConfig(): Promise<StorageConfig | null> {
  return StorageConfig.findOne({
    where: { isActive: true },
    order: [['updatedAt', 'DESC']],
  });
}

/** Status público (sem secrets) da config ativa. */
export async function getActiveStorageStatus(): Promise<{
  configured: boolean;
  config: Omit<PublicStorageConfig, 'accessKeyId' | 'secretAccessKeyMasked' | 'hasSecret'> | null;
}> {
  const active = await getActiveStorageConfig();
  if (!active) {
    return { configured: false, config: null };
  }

  return {
    configured: true,
    config: {
      id: active.id,
      name: active.name,
      bucket: active.bucket,
      region: active.region,
      endpoint: active.endpoint,
      forcePathStyle: active.forcePathStyle,
      prefix: active.prefix,
      isActive: active.isActive,
      createdAt: active.createdAt,
      updatedAt: active.updatedAt,
    },
  };
}

/**
 * Cria ou atualiza a configuração ativa (upsert simplificado).
 * Se já existir uma ativa, atualiza; senão cria.
 */
export async function upsertActiveStorageConfig(
  input: UpsertStorageConfigInput
): Promise<PublicStorageConfig> {
  const bucket = input.bucket?.trim() ?? '';
  const accessKeyId = input.accessKeyId?.trim() ?? '';

  if (!bucket || !accessKeyId) {
    throw httpError('Bucket e Access Key ID são obrigatórios', 400);
  }

  let config = await getActiveStorageConfig();

  if (!config) {
    const secret = input.secretAccessKey?.trim() ?? '';
    if (!secret) {
      throw httpError('Secret Access Key é obrigatória na criação', 400);
    }

    config = await StorageConfig.create({
      name: input.name?.trim() || 'Gravações S3',
      bucket,
      region: input.region?.trim() || 'us-east-1',
      accessKeyId,
      secretAccessKey: secret,
      endpoint: input.endpoint?.trim() || null,
      forcePathStyle: Boolean(input.forcePathStyle),
      prefix: input.prefix?.trim() || '',
      isActive: true,
    });

    return toPublic(config);
  }

  config.name = input.name?.trim() || config.name;
  config.bucket = bucket;
  config.region = input.region?.trim() || config.region;
  config.accessKeyId = accessKeyId;
  config.endpoint = input.endpoint === undefined ? config.endpoint : input.endpoint?.trim() || null;
  config.forcePathStyle =
    input.forcePathStyle === undefined ? config.forcePathStyle : Boolean(input.forcePathStyle);
  config.prefix = input.prefix === undefined ? config.prefix : input.prefix.trim();
  config.isActive = input.isActive === undefined ? true : Boolean(input.isActive);

  if (input.secretAccessKey && input.secretAccessKey.trim()) {
    config.secretAccessKey = input.secretAccessKey.trim();
  }

  await config.save();
  return toPublic(config);
}

/** Remove configuração por id (admin). */
export async function deleteStorageConfig(id: number): Promise<void> {
  const config = await StorageConfig.findByPk(id);
  if (!config) {
    throw httpError('Configuração não encontrada', 404);
  }
  await config.destroy();
}

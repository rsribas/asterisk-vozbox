import {
  GetObjectCommand,
  ListObjectsV2Command,
  S3Client,
  type _Object,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageConfig } from '../models/StorageConfig';
import { getActiveStorageConfig } from './storageConfigService';

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

function createS3Client(config: StorageConfig): S3Client {
  return new S3Client({
    region: config.region || 'us-east-1',
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    ...(config.endpoint
      ? {
          endpoint: config.endpoint,
          forcePathStyle: config.forcePathStyle,
        }
      : config.forcePathStyle
        ? { forcePathStyle: true }
        : {}),
  });
}

export interface S3ObjectItem {
  key: string;
  name: string;
  size: number;
  lastModified: string | null;
  storageClass: string | null;
}

export interface ListS3ObjectsResult {
  data: S3ObjectItem[];
  prefix: string;
  nextContinuationToken: string | null;
  isTruncated: boolean;
  bucket: string;
  recursive: boolean;
  scannedPages: number;
}

function toItem(obj: _Object): S3ObjectItem | null {
  if (!obj.Key || obj.Key.endsWith('/')) return null;
  const parts = obj.Key.split('/');
  return {
    key: obj.Key,
    name: parts[parts.length - 1] || obj.Key,
    size: obj.Size ?? 0,
    lastModified: obj.LastModified ? obj.LastModified.toISOString() : null,
    storageClass: obj.StorageClass ?? null,
  };
}

/**
 * Prefixo base das gravações (sempre "para frente" a partir daqui).
 * Ex.: config.prefix = "records/full/" → nunca lista keys fora desse path.
 */
function normalizeFolderPrefix(prefix: string): string {
  const cleaned = prefix.replace(/^\/+/, '').trim();
  if (!cleaned) return '';
  return cleaned.endsWith('/') ? cleaned : `${cleaned}/`;
}

function matchesSearch(item: S3ObjectItem, needle: string): boolean {
  // Busca por trecho do nome/caminho (ex.: "0987342339")
  return item.key.toLowerCase().includes(needle) || item.name.toLowerCase().includes(needle);
}

/**
 * Lista objetos sob o prefixo configurado (ex.: records/full/).
 *
 * - Sem search: listagem paginada recursiva à frente do prefixo.
 * - Com search: varre páginas sob o prefixo e retorna objetos cujo key/nome
 *   CONTÉM o texto informado (ex.: telefone "0987342339").
 *
 * O Prefix do S3 é SEMPRE o prefixo de configuração (+ prefix opcional da query),
 * nunca o texto de busca — assim a busca não “anda para trás” no bucket.
 */
export async function listRecordingObjects(params: {
  search?: string;
  prefix?: string;
  continuationToken?: string;
  maxKeys?: number;
}): Promise<ListS3ObjectsResult> {
  const config = await getActiveStorageConfig();
  if (!config) {
    throw httpError(
      'Armazenamento S3 não configurado. Um administrador deve salvar as credenciais em Configurações.',
      503
    );
  }

  // Base fixa: records/full/ (ou o que estiver em Configurações)
  const listPrefix = normalizeFolderPrefix(params.prefix?.trim() || config.prefix || '');
  const search = params.search?.trim() || '';
  const needle = search.toLowerCase();
  const resultLimit = Math.min(Math.max(Number(params.maxKeys) || 50, 1), 200);
  const client = createS3Client(config);

  // Sem busca: uma página sob o prefixo configurado
  if (!search) {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: config.bucket,
        Prefix: listPrefix || undefined,
        ContinuationToken: params.continuationToken || undefined,
        MaxKeys: resultLimit,
        // Sem Delimiter → recursivo nas subpastas à frente do prefixo
      })
    );

    const data = (response.Contents || [])
      .map(toItem)
      .filter((item): item is S3ObjectItem => item !== null);

    return {
      data,
      prefix: listPrefix,
      nextContinuationToken: response.IsTruncated
        ? response.NextContinuationToken || null
        : null,
      isTruncated: Boolean(response.IsTruncated),
      bucket: config.bucket,
      recursive: true,
      scannedPages: 1,
    };
  }

  // Com busca: varrer sob o prefixo e filtrar por substring no nome/key
  const matches: S3ObjectItem[] = [];
  let token: string | undefined = params.continuationToken || undefined;
  let scannedPages = 0;
  let nextContinuationToken: string | null = null;
  let isTruncated = false;

  /** Limite de segurança: até 100 páginas × 100 chaves ≈ 10k objetos por requisição */
  const maxScanPages = 100;
  const scanPageSize = 100;

  do {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: config.bucket,
        // SEMPRE a partir do prefixo de configuração (para frente)
        Prefix: listPrefix || undefined,
        ContinuationToken: token,
        MaxKeys: scanPageSize,
      })
    );

    scannedPages += 1;

    for (const obj of response.Contents || []) {
      const item = toItem(obj);
      if (!item) continue;
      if (matchesSearch(item, needle)) {
        matches.push(item);
      }
    }

    isTruncated = Boolean(response.IsTruncated);
    nextContinuationToken = isTruncated ? response.NextContinuationToken || null : null;
    token = nextContinuationToken || undefined;

    if (matches.length >= resultLimit) {
      break;
    }
  } while (token && scannedPages < maxScanPages);

  return {
    data: matches.slice(0, resultLimit),
    prefix: listPrefix,
    nextContinuationToken:
      matches.length >= resultLimit || isTruncated ? nextContinuationToken : null,
    isTruncated: Boolean(nextContinuationToken),
    bucket: config.bucket,
    recursive: true,
    scannedPages,
  };
}

/** Gera URL assinada temporária para ouvir/baixar a gravação. */
export async function getRecordingSignedUrl(
  key: string,
  expiresInSeconds = 3600
): Promise<{ url: string; expiresIn: number; key: string }> {
  const config = await getActiveStorageConfig();
  if (!config) {
    throw httpError('Armazenamento S3 não configurado', 503);
  }

  const objectKey = key.trim();
  if (!objectKey) {
    throw httpError('Chave do objeto é obrigatória', 400);
  }

  const client = createS3Client(config);
  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: objectKey,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
  });

  return { url, expiresIn: expiresInSeconds, key: objectKey };
}

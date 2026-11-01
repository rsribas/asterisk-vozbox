import { Request, Response } from 'express';
import * as storageConfigService from '../services/storageConfigService';
import * as s3Service from '../services/s3Service';

function getErrorStatus(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  // Erros típicos do AWS SDK
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const name = String((error as { name?: string }).name || '');
    if (name.includes('Credentials') || name.includes('AccessDenied')) return 403;
    if (name.includes('NoSuchBucket') || name.includes('NotFound')) return 404;
  }
  return 500;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Erro interno do servidor';
}

/** GET /api/storage/config — admin */
export async function listConfigs(_req: Request, res: Response): Promise<void> {
  try {
    const data = await storageConfigService.listStorageConfigs();
    res.status(200).json({ data });
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** GET /api/storage/status — autenticado */
export async function status(_req: Request, res: Response): Promise<void> {
  try {
    const result = await storageConfigService.getActiveStorageStatus();
    res.status(200).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** PUT /api/storage/config — admin (upsert da config ativa) */
export async function upsertConfig(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body as {
      name?: string;
      bucket?: string;
      region?: string;
      accessKeyId?: string;
      secretAccessKey?: string;
      endpoint?: string | null;
      forcePathStyle?: boolean;
      prefix?: string;
      isActive?: boolean;
    };

    const config = await storageConfigService.upsertActiveStorageConfig({
      name: body.name,
      bucket: body.bucket ?? '',
      region: body.region,
      accessKeyId: body.accessKeyId ?? '',
      secretAccessKey: body.secretAccessKey,
      endpoint: body.endpoint,
      forcePathStyle: body.forcePathStyle,
      prefix: body.prefix,
      isActive: body.isActive,
    });

    res.status(200).json(config);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** DELETE /api/storage/config/:id — admin */
export async function removeConfig(req: Request, res: Response): Promise<void> {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }
    await storageConfigService.deleteStorageConfig(id);
    res.status(204).send();
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** GET /api/storage/objects — autenticado */
export async function listObjects(req: Request, res: Response): Promise<void> {
  try {
    const { search, prefix, continuationToken, maxKeys } = req.query as {
      search?: string;
      prefix?: string;
      continuationToken?: string;
      maxKeys?: string;
    };

    const result = await s3Service.listRecordingObjects({
      search,
      prefix,
      continuationToken,
      maxKeys: maxKeys !== undefined ? Number(maxKeys) : undefined,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** GET /api/storage/objects/url?key= — autenticado */
export async function signedUrl(req: Request, res: Response): Promise<void> {
  try {
    const key = typeof req.query.key === 'string' ? req.query.key : '';
    const result = await s3Service.getRecordingSignedUrl(key);
    res.status(200).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

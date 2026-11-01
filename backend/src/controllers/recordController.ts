import { Request, Response } from 'express';
import * as recordService from '../services/recordService';
import type { RecordStatus, RecordType } from '../models/Record';

function getErrorStatus(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  return 500;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Erro interno do servidor';
}

/**
 * POST /api/records
 * Ingestão pelo Asterisk AGI (sem JWT — rede interna).
 * Body: { src, dst, type, userfield, status? }
 */
export async function create(req: Request, res: Response): Promise<void> {
  try {
    const { src, dst, type, userfield, status } = req.body as {
      src?: string;
      dst?: string;
      type?: number;
      userfield?: string;
      status?: number;
    };

    if (type === undefined || type === null) {
      res.status(400).json({ message: 'O campo type é obrigatório' });
      return;
    }

    const record = await recordService.createRecord({
      src,
      dst,
      type: Number(type),
      userfield,
      status: status !== undefined ? Number(status) : undefined,
    });

    res.status(201).json(record);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/records
 * Listagem paginada para o frontend (JWT).
 * Query: status, type, src, dst, limit, offset
 */
export async function list(req: Request, res: Response): Promise<void> {
  try {
    const { status, type, src, dst, limit, offset } = req.query as {
      status?: string;
      type?: string;
      src?: string;
      dst?: string;
      limit?: string;
      offset?: string;
    };

    let statusFilter: RecordStatus | undefined;
    if (status !== undefined && status !== '') {
      const parsed = Number(status);
      if (parsed !== 0 && parsed !== 1) {
        res.status(400).json({ message: 'status deve ser 0 ou 1' });
        return;
      }
      statusFilter = parsed as RecordStatus;
    }

    let typeFilter: RecordType | undefined;
    if (type !== undefined && type !== '') {
      const parsed = Number(type);
      if (!(recordService.RECORD_TYPES as readonly number[]).includes(parsed)) {
        res.status(400).json({
          message: `type inválido. Valores: ${recordService.RECORD_TYPES.join(', ')}`,
        });
        return;
      }
      typeFilter = parsed as RecordType;
    }

    const result = await recordService.listRecords({
      status: statusFilter,
      type: typeFilter,
      src,
      dst,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/**
 * PATCH /api/records/:id/complete
 * Conclui o registro (status = 0) e grava o usuário do JWT em completed_by_user_id.
 */
export async function complete(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Não autenticado' });
      return;
    }

    const recordId = Number(req.params.id);
    if (!Number.isFinite(recordId) || recordId <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }

    const record = await recordService.completeRecord(recordId, req.user.id);
    res.status(200).json(record);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

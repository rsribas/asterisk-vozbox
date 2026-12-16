import { Request, Response } from 'express';
import * as facilidadeService from '../services/facilidadeService';
import type { FacilidadeCode } from '../models/Facilidade';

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
 * POST /api/facilidade
 * Ingestão pelo Asterisk AGI (sem JWT — rede interna).
 * Body: { extension, code, uniqueid? }
 */
export async function create(req: Request, res: Response): Promise<void> {
  try {
    const { extension, code, uniqueid } = req.body as {
      extension?: string;
      code?: number;
      uniqueid?: string | null;
    };

    if (code === undefined || code === null) {
      res.status(400).json({ message: 'O campo code é obrigatório' });
      return;
    }

    const row = await facilidadeService.createFacilidade({
      extension,
      code: Number(code),
      uniqueid,
    });

    res.status(201).json(row);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/facilidade
 * Listagem paginada (JWT).
 * Query: extension?, code? (ex.: 1 ou 1,2), dataInicio?, dataFim?, limit?, offset?
 */
export async function list(req: Request, res: Response): Promise<void> {
  try {
    const { extension, code, dataInicio, dataFim, limit, offset } = req.query as {
      extension?: string;
      code?: string;
      dataInicio?: string;
      dataFim?: string;
      limit?: string;
      offset?: string;
    };

    let codes: FacilidadeCode[] | undefined;
    if (code !== undefined && code !== '') {
      const parsed = code
        .split(',')
        .map((part) => Number(part.trim()))
        .filter((n) => Number.isFinite(n));

      for (const n of parsed) {
        if (!(facilidadeService.FACILIDADE_CODES as readonly number[]).includes(n)) {
          res.status(400).json({
            message: `code inválido. Valores: ${facilidadeService.FACILIDADE_CODES.join(', ')}`,
          });
          return;
        }
      }

      if (parsed.length === 0) {
        res.status(400).json({ message: 'code inválido' });
        return;
      }

      codes = parsed as FacilidadeCode[];
    }

    const result = await facilidadeService.listFacilidades({
      extension,
      codes,
      dataInicio,
      dataFim,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/facilidade/folha-ponto/pdf
 * PDF da Folha de Ponto (somente codes 1 e 2). JWT.
 * Query: extension?, dataInicio, dataFim
 */
export async function folhaPontoPdf(req: Request, res: Response): Promise<void> {
  try {
    const { extension, dataInicio, dataFim } = req.query as {
      extension?: string;
      dataInicio?: string;
      dataFim?: string;
    };

    const buffer = await facilidadeService.generateFolhaPontoPdf({
      extension,
      dataInicio: dataInicio || '',
      dataFim: dataFim || '',
    });

    const inicio = (dataInicio || 'inicio').replace(/[^\d-]/g, '');
    const fim = (dataFim || 'fim').replace(/[^\d-]/g, '');
    const filename = `folha-ponto-${inicio}_${fim}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

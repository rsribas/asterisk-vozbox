import { Request, Response } from 'express';
import * as cdrService from '../services/cdrService';
import { ensureCdrConnection, isCdrAvailable } from '../config/database';
import { env } from '../config/env';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Erro interno do servidor';
}

async function assertCdrReady(res: Response): Promise<boolean> {
  if (isCdrAvailable()) return true;

  try {
    await ensureCdrConnection();
    return true;
  } catch {
    res.status(503).json({
      message: `Banco CDR indisponível em ${env.cdrDb.host}:${env.cdrDb.port}/${env.cdrDb.name}. Verifique CDR_DB_* e a rede/firewall do Asterisk.`,
      cdr: {
        host: env.cdrDb.host,
        port: env.cdrDb.port,
        name: env.cdrDb.name,
        table: env.cdrDb.table,
      },
    });
    return false;
  }
}

/**
 * GET /api/dashboard/metrics
 * Query opcional: dataInicio, dataFim
 */
export async function getMetrics(req: Request, res: Response): Promise<void> {
  try {
    if (!(await assertCdrReady(res))) return;

    const { dataInicio, dataFim } = req.query as {
      dataInicio?: string;
      dataFim?: string;
    };

    const metrics = await cdrService.getDashboardMetrics({ dataInicio, dataFim });
    res.status(200).json(metrics);
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/ranking/ramais
 * Query: dataInicio, dataFim
 * Agrupa ligações por ramal (clid entre aspas) com accountcode = 2.01
 */
export async function getRanking(req: Request, res: Response): Promise<void> {
  try {
    if (!(await assertCdrReady(res))) return;

    const { dataInicio, dataFim } = req.query as {
      dataInicio?: string;
      dataFim?: string;
    };

    const ranking = await cdrService.getRankingByRamal({ dataInicio, dataFim });
    res.status(200).json(ranking);
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/gestao/ramais?data=YYYY-MM-DD
 * Ramais com ligações accountcode=2.01 no dia.
 */
export async function listRamaisGestao(req: Request, res: Response): Promise<void> {
  try {
    if (!(await assertCdrReady(res))) return;

    const { data } = req.query as { data?: string };
    if (!data) {
      res.status(400).json({ message: 'Informe a data (YYYY-MM-DD)' });
      return;
    }

    const ramais = await cdrService.listRamaisGestao(data);
    res.status(200).json({ data: ramais, accountcode: cdrService.RANKING_ACCOUNTCODE });
  } catch (error) {
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status?: number }).status) || 500
        : 500;
    res.status(status).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/gestao/indicadores?ramal=&data=&slaSegundos=
 * Indicadores de gestão por ramal + dia (accountcode 2.01).
 */
export async function getGestaoIndicadores(req: Request, res: Response): Promise<void> {
  try {
    if (!(await assertCdrReady(res))) return;

    const { ramal, data, slaSegundos } = req.query as {
      ramal?: string;
      data?: string;
      slaSegundos?: string;
    };

    if (!ramal?.trim() || !data) {
      res.status(400).json({ message: 'Informe ramal e data (YYYY-MM-DD)' });
      return;
    }

    const result = await cdrService.getGestaoIndicadores({
      ramal,
      data,
      slaSegundos: slaSegundos !== undefined ? Number(slaSegundos) : undefined,
    });
    res.status(200).json(result);
  } catch (error) {
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status?: number }).status) || 500
        : 500;
    res.status(status).json({ message: getErrorMessage(error) });
  }
}

/**
 * GET /api/cdr
 * Query: dataInicio, dataFim, src, dst, disposition, accountcode, limit, offset
 * accountcode: 1 | 1.01 | 2 | 2.01 | 9 | outras
 */
export async function list(req: Request, res: Response): Promise<void> {
  try {
    if (!(await assertCdrReady(res))) return;

    const { dataInicio, dataFim, src, dst, disposition, accountcode, limit, offset } =
      req.query as {
        dataInicio?: string;
        dataFim?: string;
        src?: string;
        dst?: string;
        disposition?: string;
        accountcode?: string;
        limit?: string;
        offset?: string;
      };

    const result = await cdrService.listCdr({
      dataInicio,
      dataFim,
      src,
      dst,
      disposition,
      accountcode,
      limit: limit !== undefined ? Number(limit) : undefined,
      offset: offset !== undefined ? Number(offset) : undefined,
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ message: getErrorMessage(error) });
  }
}

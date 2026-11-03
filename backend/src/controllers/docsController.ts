import { Request, Response } from 'express';
import * as docsService from '../services/docsService';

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

/** GET /api/docs — lista (JWT: admin e operador) */
export async function list(_req: Request, res: Response): Promise<void> {
  try {
    const data = await docsService.listDocs();
    res.status(200).json({ data });
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** GET /api/docs/:slug — leitura (JWT) */
export async function getBySlug(req: Request, res: Response): Promise<void> {
  try {
    const doc = await docsService.getDoc(String(req.params.slug || ''));
    res.status(200).json(doc);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** POST /api/docs — cria (JWT + admin) */
export async function create(req: Request, res: Response): Promise<void> {
  try {
    const { slug, content } = req.body as { slug?: string; content?: string };
    if (!slug?.trim()) {
      res.status(400).json({ message: 'O slug é obrigatório' });
      return;
    }
    const doc = await docsService.createDoc({ slug, content });
    res.status(201).json(doc);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** PUT /api/docs/:slug — atualiza (JWT + admin) */
export async function update(req: Request, res: Response): Promise<void> {
  try {
    const { content } = req.body as { content?: string };
    if (typeof content !== 'string') {
      res.status(400).json({ message: 'O campo content é obrigatório' });
      return;
    }
    const doc = await docsService.updateDoc(String(req.params.slug || ''), content);
    res.status(200).json(doc);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** DELETE /api/docs/:slug — remove (JWT + admin) */
export async function remove(req: Request, res: Response): Promise<void> {
  try {
    await docsService.deleteDoc(String(req.params.slug || ''));
    res.status(204).send();
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

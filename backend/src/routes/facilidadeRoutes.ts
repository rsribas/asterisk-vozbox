import { Router } from 'express';
import * as facilidadeController from '../controllers/facilidadeController';
import { authMiddleware } from '../middlewares/authMiddleware';

const facilidadeRoutes = Router();

/**
 * Ingestão AGI — sem JWT (rede interna do Asterisk).
 * POST /api/facilidade  { extension, code, uniqueid? }
 */
facilidadeRoutes.post('/', facilidadeController.create);

/** Listagem e PDF — protegidos por JWT (frontend) */
facilidadeRoutes.get('/', authMiddleware, facilidadeController.list);
facilidadeRoutes.get(
  '/folha-ponto/pdf',
  authMiddleware,
  facilidadeController.folhaPontoPdf
);

export { facilidadeRoutes };

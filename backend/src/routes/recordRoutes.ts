import { Router } from 'express';
import * as recordController from '../controllers/recordController';
import { authMiddleware } from '../middlewares/authMiddleware';

const recordRoutes = Router();

/**
 * Ingestão AGI — sem JWT (rede interna do Asterisk).
 * POST /api/records  { src, dst, type, userfield, status? }
 */
recordRoutes.post('/', recordController.create);

/** Listagem e conclusão — protegidas por JWT (frontend) */
recordRoutes.get('/', authMiddleware, recordController.list);
recordRoutes.patch('/:id/complete', authMiddleware, recordController.complete);

export { recordRoutes };

import { Router } from 'express';
import * as cdrController from '../controllers/cdrController';
import { authMiddleware } from '../middlewares/authMiddleware';

const cdrRoutes = Router();

/**
 * JWT aplicado por rota (não via router.use global).
 * Um authMiddleware global em router.use() interceptaria QUALQUER path
 * montado depois deste router no index (ex.: POST /api/records do AGI).
 */
cdrRoutes.get('/dashboard/metrics', authMiddleware, cdrController.getMetrics);
cdrRoutes.get('/ranking/ramais', authMiddleware, cdrController.getRanking);
cdrRoutes.get('/gestao/ramais', authMiddleware, cdrController.listRamaisGestao);
cdrRoutes.get('/gestao/indicadores', authMiddleware, cdrController.getGestaoIndicadores);
cdrRoutes.get('/cdr', authMiddleware, cdrController.list);

export { cdrRoutes };

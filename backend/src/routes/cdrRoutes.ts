import { Router } from 'express';
import * as cdrController from '../controllers/cdrController';
import { authMiddleware } from '../middlewares/authMiddleware';

const cdrRoutes = Router();

/** Todas as rotas de CDR/Dashboard exigem autenticação JWT */
cdrRoutes.use(authMiddleware);

/** KPIs do Dashboard (total, atendidas, não atendidas, TMC) */
cdrRoutes.get('/dashboard/metrics', cdrController.getMetrics);

/** Ranking de ligações por ramal (accountcode 2.01) */
cdrRoutes.get('/ranking/ramais', cdrController.getRanking);

/** Listagem paginada do CDR com filtros dinâmicos */
cdrRoutes.get('/cdr', cdrController.list);

export { cdrRoutes };

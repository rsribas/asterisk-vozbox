import { Router } from 'express';
import * as docsController from '../controllers/docsController';
import { authMiddleware } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

const docsRoutes = Router();

docsRoutes.use(authMiddleware);

/** Leitura — admin e operador */
docsRoutes.get('/', docsController.list);
docsRoutes.get('/:slug', docsController.getBySlug);

/** Escrita — somente admin */
docsRoutes.post('/', adminMiddleware, docsController.create);
docsRoutes.put('/:slug', adminMiddleware, docsController.update);
docsRoutes.delete('/:slug', adminMiddleware, docsController.remove);

export { docsRoutes };

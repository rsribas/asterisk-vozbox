import { Router } from 'express';
import * as storageController from '../controllers/storageController';
import { authMiddleware } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

const storageRoutes = Router();

storageRoutes.use(authMiddleware);

/** Status da config ativa (sem secrets) — operadores podem só ver se está configurado */
storageRoutes.get('/status', storageController.status);

/** Listagem / busca de objetos no bucket */
storageRoutes.get('/objects', storageController.listObjects);

/** URL assinada para ouvir/baixar */
storageRoutes.get('/objects/url', storageController.signedUrl);

/**
 * Administração das credenciais S3 — exclusivo admin
 * (GET lista com access key; PUT grava secrets; DELETE remove)
 */
storageRoutes.get('/config', adminMiddleware, storageController.listConfigs);
storageRoutes.put('/config', adminMiddleware, storageController.upsertConfig);
storageRoutes.delete('/config/:id', adminMiddleware, storageController.removeConfig);

export { storageRoutes };

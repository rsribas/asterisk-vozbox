import { Router } from 'express';
import { authRoutes } from './authRoutes';
import { cdrRoutes } from './cdrRoutes';
import { todoRoutes } from './todoRoutes';
import { userRoutes } from './userRoutes';
import { storageRoutes } from './storageRoutes';
import { recordRoutes } from './recordRoutes';
import { facilidadeRoutes } from './facilidadeRoutes';
import { docsRoutes } from './docsRoutes';
import { isCdrAvailable } from '../config/database';
import { env } from '../config/env';

const routes = Router();

routes.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'vozbox-backend',
    cdr: {
      available: isCdrAvailable(),
      host: env.cdrDb.host,
      port: env.cdrDb.port,
      database: env.cdrDb.name,
      table: env.cdrDb.table,
    },
  });
});

routes.use('/auth', authRoutes);

/**
 * Registros parciais — POST do AGI sem JWT (antes do bloco autenticado).
 * GET/PATCH em recordRoutes ainda exigem JWT.
 */
routes.use('/records', recordRoutes);

/**
 * Facilidades PABX — POST do AGI sem JWT.
 * GET e PDF em facilidadeRoutes exigem JWT.
 */
routes.use('/facilidade', facilidadeRoutes);

/** Dashboard metrics + listagem CDR (protegidas por JWT) */
routes.use(cdrRoutes);

/** CRUD do TodoList dos operadores (protegido por JWT) */
routes.use('/todos', todoRoutes);

/** CRUD de usuários — somente admin */
routes.use('/users', userRoutes);

/** Armazenamento S3 (gravações) */
routes.use('/storage', storageRoutes);

/** Documentos Markdown (leitura: JWT; escrita: admin) */
routes.use('/docs', docsRoutes);

export { routes };

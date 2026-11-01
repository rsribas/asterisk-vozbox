import express from 'express';
import cors from 'cors';
import { routes } from './routes';

/**
 * Configura a aplicação Express (middlewares globais + rotas).
 */
export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', routes);

  app.use((_req, res) => {
    res.status(404).json({ message: 'Rota não encontrada' });
  });

  return app;
}

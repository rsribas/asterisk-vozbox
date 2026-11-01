import { JwtPayload } from '../middlewares/authMiddleware';

declare global {
  namespace Express {
    interface Request {
      /** Usuário autenticado injetado pelo middleware JWT */
      user?: JwtPayload;
    }
  }
}

export {};

import { NextFunction, Request, Response } from 'express';

/**
 * Exige role admin. Deve ser usado após authMiddleware.
 */
export function adminMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ message: 'Não autenticado' });
    return;
  }

  if (req.user.role !== 'admin') {
    res.status(403).json({ message: 'Acesso restrito a administradores' });
    return;
  }

  next();
}

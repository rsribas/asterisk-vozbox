import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UserRole } from '../models/User';

/** Payload embutido no JWT após login/registro. */
export interface JwtPayload {
  id: number;
  email: string;
  role: UserRole;
}

/**
 * Middleware de proteção de rota.
 * Exige header Authorization: Bearer <token> e anexa req.user.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Token de autenticação ausente' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();

  if (!token) {
    res.status(401).json({ message: 'Token de autenticação inválido' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwt.secret) as JwtPayload;
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch {
    res.status(401).json({ message: 'Token expirado ou inválido' });
  }
}

import { Router } from 'express';
import * as authController from '../controllers/authController';
import { authMiddleware } from '../middlewares/authMiddleware';

const authRoutes = Router();

/** Registro público de operadores/admins */
authRoutes.post('/register', authController.register);

/** Login e emissão do JWT */
authRoutes.post('/login', authController.login);

/** Perfil do usuário autenticado (exige Bearer token) */
authRoutes.get('/me', authMiddleware, authController.me);

/** Alteração da própria senha */
authRoutes.put('/password', authMiddleware, authController.changePassword);

export { authRoutes };

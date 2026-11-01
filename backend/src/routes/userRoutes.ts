import { Router } from 'express';
import * as userController from '../controllers/userController';
import { authMiddleware } from '../middlewares/authMiddleware';
import { adminMiddleware } from '../middlewares/adminMiddleware';

const userRoutes = Router();

/** CRUD de usuários — exclusivo para administradores */
userRoutes.use(authMiddleware, adminMiddleware);

userRoutes.get('/', userController.list);
userRoutes.post('/', userController.create);
userRoutes.put('/:id', userController.update);
userRoutes.delete('/:id', userController.remove);

export { userRoutes };

import { Router } from 'express';
import * as todoController from '../controllers/todoController';
import { authMiddleware } from '../middlewares/authMiddleware';

const todoRoutes = Router();

/** CRUD do TodoList — sempre escopado ao usuário do JWT */
todoRoutes.use(authMiddleware);

todoRoutes.get('/', todoController.list);
todoRoutes.post('/', todoController.create);
todoRoutes.put('/:id', todoController.update);
todoRoutes.patch('/:id/toggle', todoController.toggle);
todoRoutes.delete('/:id', todoController.remove);

export { todoRoutes };

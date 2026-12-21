import { Router } from 'express';
import * as controller from '../controllers/applications.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createApplicationSchema,
  listQuerySchema,
  statsQuerySchema,
  updateApplicationSchema,
} from '../validators/schemas.js';

export function applicationRoutes(config) {
  const router = Router();
  router.use(requireAuth(config.jwtSecret));

  router.get('/', validate(listQuerySchema, 'query'), controller.list);
  router.get('/stats', validate(statsQuerySchema, 'query'), controller.stats);
  router.post('/', validate(createApplicationSchema), controller.create);
  router.patch('/:id', validate(updateApplicationSchema), controller.update);
  router.delete('/:id', controller.remove);
  return router;
}

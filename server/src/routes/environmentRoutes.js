import { Router } from 'express';
import * as environmentController from '../controllers/environmentController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createEnvironmentSchema,
  listEnvironmentsQuerySchema,
  updateEnvironmentSchema
} from '../validators/environmentSchemas.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listEnvironmentsQuerySchema, 'query'), environmentController.list);
router.get('/:id', environmentController.getById);
router.post('/', requireRole('admin'), validate(createEnvironmentSchema), environmentController.create);
router.patch('/:id', requireRole('admin'), validate(updateEnvironmentSchema), environmentController.update);

export default router;

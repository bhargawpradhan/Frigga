import { Router } from 'express';
import * as bookingController from '../controllers/bookingController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createBookingSchema, listBookingsQuerySchema } from '../validators/bookingSchemas.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listBookingsQuerySchema, 'query'), bookingController.list);
router.post('/', validate(createBookingSchema), bookingController.create);
router.post('/:id/release', bookingController.release);
router.post('/:id/cancel', bookingController.cancel);

export default router;

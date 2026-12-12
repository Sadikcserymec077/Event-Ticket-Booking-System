import { Router } from 'express';
import { eventController } from '../controllers/event.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorize } from '../middlewares/authorize.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import {
  createEventSchema,
  updateEventSchema,
} from '../validators/event.validator';

const eventRouter = Router();

// Admin-only Event CRUD routes; every mutating endpoint requires valid JWT + ADMIN role.
eventRouter.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validateBody(createEventSchema),
  eventController.createEvent
);

eventRouter.put(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validateBody(updateEventSchema),
  eventController.updateEvent
);

eventRouter.delete(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  eventController.deleteEvent
);

export default eventRouter;

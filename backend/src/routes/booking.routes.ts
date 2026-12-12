import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller';
import { authenticate } from '../middlewares/auth.middleware';

const bookingRouter = Router();

// Authenticated booking management endpoints; ownership is enforced per booking.
bookingRouter.get('/me', authenticate, bookingController.getMyBookings);
bookingRouter.post(
  '/:id/cancel',
  authenticate,
  bookingController.cancelBooking
);

export default bookingRouter;

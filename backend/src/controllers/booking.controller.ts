import type { Request, Response } from 'express';
import { bookingService } from '../services/booking.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import type { BookTicketsInput } from '../validators/booking.validator';

function requireAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new AppError('Authentication required', 401, {
      code: 'UNAUTHORIZED',
    });
  }
  return req.user.id;
}

/**
 * HTTP controllers for ticket booking, listing, and cancellation endpoints.
 */
export const bookingController = {
  bookEvent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const userId = requireAuthenticatedUserId(req);
    const booking = await bookingService.bookEvent(
      userId,
      req.params.id,
      req.body as BookTicketsInput
    );

    res.status(201).json({ booking });
  }),

  getMyBookings: asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const userId = requireAuthenticatedUserId(req);
      const bookings = await bookingService.listUserBookings(userId);

      res.status(200).json({ bookings });
    }
  ),

  cancelBooking: asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const userId = requireAuthenticatedUserId(req);
      const booking = await bookingService.cancelBooking(req.params.id, userId);

      res.status(200).json({ booking });
    }
  ),
};

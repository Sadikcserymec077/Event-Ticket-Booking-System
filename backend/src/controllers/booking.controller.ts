import type { Request, Response } from 'express';
import { bookingService } from '../services/booking.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import type { BookTicketsInput } from '../validators/booking.validator';

/**
 * HTTP controllers for ticket booking endpoints.
 */
export const bookingController = {
  bookEvent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new AppError('Authentication required', 401, {
        code: 'UNAUTHORIZED',
      });
    }

    const booking = await bookingService.bookEvent(
      req.user.id,
      req.params.id,
      req.body as BookTicketsInput
    );

    res.status(201).json({ booking });
  }),
};

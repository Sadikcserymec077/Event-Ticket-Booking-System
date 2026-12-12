import type { Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';
import type {
  CreateEventInput,
  UpdateEventInput,
} from '../validators/event.validator';

/**
 * HTTP controllers for Admin Event CRUD endpoints.
 */
export const eventController = {
  createEvent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const event = await eventService.createEvent(req.body as CreateEventInput);
    res.status(201).json({ event });
  }),

  updateEvent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const event = await eventService.updateEvent(
      req.params.id,
      req.body as UpdateEventInput
    );
    res.status(200).json({ event });
  }),

  deleteEvent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await eventService.deleteEvent(req.params.id);
    res.status(200).json(result);
  }),
};

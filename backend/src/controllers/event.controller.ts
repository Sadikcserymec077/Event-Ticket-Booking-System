import type { Request, Response } from 'express';
import { eventService } from '../services/event.service';
import { asyncHandler } from '../utils/asyncHandler';
import type {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

/**
 * HTTP controllers for Event query and Admin CRUD endpoints.
 */
export const eventController = {
  listUpcomingEvents: asyncHandler(
    async (_req: Request, res: Response): Promise<void> => {
      const events = await eventService.listUpcomingEvents();
      res.status(200).json({ events });
    }
  ),

  searchEvents: asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const filters = req.validatedQuery as SearchEventsQuery;
      const events = await eventService.searchEvents(filters);
      res.status(200).json({ events });
    }
  ),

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

  addSeats: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const event = await eventService.addSeats(
      req.params.id,
      req.body as AddSeatsInput
    );
    res.status(200).json({ event });
  }),

  deleteEvent: asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await eventService.deleteEvent(req.params.id);
    res.status(200).json(result);
  }),
};

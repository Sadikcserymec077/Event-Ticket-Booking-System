import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import authRouter from './routes/auth.routes';
import bookingRouter from './routes/booking.routes';
import eventRouter from './routes/event.routes';
import healthRouter from './routes/health.routes';

/**
 * Creates and configures the Express application without binding a port so
 * Supertest can execute requests directly against the app instance.
 */
export function createApp(): Express {
  const app = express();

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json());

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/events', eventRouter);
  app.use('/api/bookings', bookingRouter);

  // Centralized error handler must be registered after all routes.
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;

import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pingDatabase } from './config/db.js';
import { errorHandler, notFound } from './middleware/error.js';
import { applicationRoutes } from './routes/applications.js';
import { authRoutes } from './routes/auth.js';

/** Builds the Express app without listening, so tests can run it on any port. */
export function createApp(config) {
  const app = express();

  // Render puts one proxy in front of the app; this lets the rate limiter see real client IPs.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '20kb' }));

  // Visiting the API's root address in a browser shows what it is instead of an error.
  app.get('/', (req, res) => {
    res.json({ name: 'PlaceTrack API', status: 'running', health: '/api/health' });
  });

  app.get('/api/health', async (req, res) => {
    const up = await pingDatabase().then(() => true, () => false);
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'database unavailable' });
  });

  app.use('/api/auth', authRoutes(config));
  app.use('/api/applications', applicationRoutes(config));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

import 'dotenv/config';

/** Reads and validates configuration once, so a bad setup fails at start-up. */
export function loadConfig(source = process.env) {
  const { PORT = '5000', DATABASE_URL, JWT_SECRET, CLIENT_ORIGIN = 'http://localhost:5173' } = source;

  if (!DATABASE_URL) throw new Error('DATABASE_URL is required (see .env.example)');
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters (see .env.example)');
  }

  return { port: Number(PORT), databaseUrl: DATABASE_URL, jwtSecret: JWT_SECRET, clientOrigin: CLIENT_ORIGIN };
}

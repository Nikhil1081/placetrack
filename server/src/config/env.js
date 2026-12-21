import 'dotenv/config';

/** Reads and validates configuration once, so a bad setup fails at start-up. */
export function loadConfig(source = process.env) {
  const { PORT = '5000', MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN = 'http://localhost:5173' } = source;

  if (!MONGODB_URI) throw new Error('MONGODB_URI is required (see .env.example)');
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters (see .env.example)');
  }

  // CLIENT_ORIGIN may list several allowed frontend origins, separated by commas.
  const clientOrigin = CLIENT_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean);
  return { port: Number(PORT), mongoUri: MONGODB_URI, jwtSecret: JWT_SECRET, clientOrigin };
}

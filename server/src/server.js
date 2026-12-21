import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { loadConfig } from './config/env.js';

async function start() {
  const config = loadConfig();
  await connectDatabase(config.databaseUrl);
  createApp(config).listen(config.port, () => {
    console.log(`PlaceTrack API listening on port ${config.port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start:', error.message);
  process.exit(1);
});

import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';

let server;
async function start() {
  await connectDatabase();
  server = app.listen(env.PORT, () => {
    console.log(`FounderOS API listening on port ${env.PORT}`);
  });
}
start().catch((error) => {
  console.error('FounderOS API failed to start:', error.message);
  process.exitCode = 1;
});

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down`);
  if (server) server.close();
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

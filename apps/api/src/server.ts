import app from './app.js';
import { config } from './config/env.js';
import { prisma } from './lib/prisma.js';

const PORT = config.app.port;

// Start server with error handling
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Handle any uncaught errors  
process.on('uncaughtException', (error) => {
  console.error('[Fatal] Uncaught Exception:', error);
  server.close(() => process.exit(1));
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Fatal] Unhandled Rejection at:', promise, 'reason:', reason);
  server.close(() => process.exit(1));
});

/**
 * Stops accepting connections, then closes the database once the requests in
 * progress have finished, so that none of them loses its connection.
 */
function shutDown(signal: string): void {
  console.log(`${signal} received, shutting down gracefully`);
  server.close(() => {
    prisma.$disconnect()
      .catch((error: unknown) => {
        console.error('[Shutdown] Failed to close the database connection:', error);
      })
      .finally(() => {
        console.log('Process terminated');
      });
  });
}

process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);

export default server;
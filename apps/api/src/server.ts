import app from './app.js';
import { config } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { mailer } from './services/mailer.js';
import { EmailHealthMonitor, createConfiguredAlertChannels } from './services/email-health/index.js';

const PORT = config.app.port;

// Start server with error handling
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Email health alerting (plan.md, section 4). The monitor follows every
// verification and send outcome of the shared mailer and reports outages to
// the channels enabled by configuration. It is attached before the periodic
// check starts, so the first background result is already observed.
const emailHealthMonitor = new EmailHealthMonitor({ channels: createConfiguredAlertChannels() });
const detachEmailHealthMonitor = emailHealthMonitor.attach(mailer.health);

// Periodic re-verification of the mail transport (MAIL_VERIFY_INTERVAL_MS).
// The timer is unref'd, so it never keeps the process alive on its own.
mailer.health.start();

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
 * Stops the background mail verification and accepts no new connections, then
 * closes the database once the requests in progress have finished, so that
 * none of them loses its connection.
 */
function shutDown(signal: string): void {
  console.log(`${signal} received, shutting down gracefully`);
  // Stop background mail verification before the connections close.
  mailer.health.stop();
  server.close(() => {
    // Requests still draining may send email, so alerting follows their
    // outcomes until every connection has closed, and only then stops.
    detachEmailHealthMonitor();
    // Alerts still in delivery may need the database (a channel can persist
    // them), so they settle before it disconnects. `flush()` never rejects.
    emailHealthMonitor.flush()
      .then(() => prisma.$disconnect())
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
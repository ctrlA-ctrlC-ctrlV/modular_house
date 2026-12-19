/**
 * Shared Prisma Client
 * =============================================================================
 *
 * Single database client for the whole API process. Each PrismaClient opens its
 * own connection pool, so routes and services must import this instance instead
 * of creating another one.
 *
 * Services that accept a client through their constructor default to this
 * instance and still allow tests to supply their own.
 *
 * The connection opens on the first query and is closed by server.ts during
 * shutdown. No other module may disconnect it, because doing so would affect
 * every user of the client.
 *
 * =============================================================================
 */

import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

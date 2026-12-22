import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync } from 'fs';
// Import-free module (see its header), so no cycle can form while the
// configuration is being built.
import {
  isAlertWebhookFormat,
  type AlertWebhookFormat,
} from '../services/email-health/alert-webhook-format.js';

// Get current file directory for ESM modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Try to load .env from multiple possible locations (monorepo context)
const possibleEnvPaths = [
  path.resolve(__dirname, '../../../.env'),           // From apps/api/src/config -> root
  path.resolve(process.cwd(), '.env'),                // From current working directory
  path.resolve(process.cwd(), '../../.env'),          // From apps/api -> root
];

let envLoaded = false;
for (const envPath of possibleEnvPaths) {
  if (existsSync(envPath)) {
    console.log(`[Config] Loading environment from: ${envPath}`);
    dotenv.config({ path: envPath });
    envLoaded = true;
    break;
  }
}

if (!envLoaded) {
  console.warn('[Config] No .env file found, using process environment only');
}

interface DatabaseConfig {
  url: string;
}

interface MailConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
  internalTo: string;
  rejectUnauthorized: boolean;
  /** Time for which a successful transport verification is reused (MAIL_VERIFY_TTL_MS). */
  verifyTtlMs: number;
  /** Period of the background transport check (MAIL_VERIFY_INTERVAL_MS). */
  verifyIntervalMs: number;
}

/**
 * Email health alerting (plan.md, section 4). Every member has a default, so
 * alerting needs no configuration beyond the always-on log channel.
 */
interface AlertsConfig {
  /**
   * Endpoint of the webhook alert channel (ALERT_WEBHOOK_URL). Undefined
   * disables the channel. Treated as a secret: never logged.
   */
  webhookUrl: string | undefined;
  /** Payload shape for the webhook provider (ALERT_WEBHOOK_FORMAT): `json` or `ntfy`. */
  webhookFormat: AlertWebhookFormat;
  /** Consecutive failures that raise a `down` alert (EMAIL_ALERT_FAILURE_THRESHOLD). */
  failureThreshold: number;
  /** Minimum time between two `down` alerts, in milliseconds (EMAIL_ALERT_COOLDOWN_MS). */
  cooldownMs: number;
  /**
   * Period of the background transport check whose failure raises `down`.
   * The same value as `mail.verifyIntervalMs` (MAIL_VERIFY_INTERVAL_MS),
   * exposed here so that alerting settings read from one place.
   */
  verifyIntervalMs: number;
}

/** External health checks (email-delivery task E11). */
interface HealthConfig {
  /**
   * Bearer token accepted by `GET /health/email` (HEALTH_CHECK_TOKEN), for
   * an uptime checker that has no admin account. Undefined accepts admin
   * access tokens only. Treated as a secret: never logged.
   */
  checkToken: string | undefined;
}

interface SecurityConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
  refreshTokenSecret: string;
  refreshTokenExpiresIn: string;
  passwordSaltRounds: number;
  ipSalt: string;
  cookieDomain: string;
}

interface AppConfig {
  port: number;
  nodeEnv: string;
  corsOrigin: string;
  logLevel: string;
  customerConfirmEnabled: boolean;
  robotsAllow: boolean;
  /**
   * Absolute filesystem path to the directory containing configurator
   * floor plan SVG assets. Used by the submission pipeline to attach
   * the selected floor plan to the internal notification email. In
   * development the default resolves to the web app's public folder;
   * in production the Dockerfile copies the assets into the API image
   * and this path is set via the FLOORPLAN_ASSETS_DIR env var.
   */
  floorplanAssetsDir: string;
}

interface AdminConfig{
  adminEmail: string;
  adminPassword: string;
}

interface EnvConfig {
  app: AppConfig;
  database: DatabaseConfig;
  mail: MailConfig;
  alerts: AlertsConfig;
  health: HealthConfig;
  security: SecurityConfig;
  admin: AdminConfig;
}



function getRequiredEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Required environment variable ${name} is not set`);
  }
  return value;
}

function getEnvVar(name: string, defaultValue: string): string {
  return process.env[name] || defaultValue;
}

function getNumericEnvVar(name: string, defaultValue: number): number {
  const value = process.env[name];
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be a valid number`);
  }
  return parsed;
}

/**
 * Reads a numeric variable that must be greater than zero, such as a period
 * or a time-to-live, where zero or a negative value would make a timer spin.
 */
function getPositiveNumericEnvVar(name: string, defaultValue: number): number {
  const parsed = getNumericEnvVar(name, defaultValue);
  if (parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive number`);
  }
  return parsed;
}

/**
 * Reads an optional absolute http(s) URL. An empty or missing value yields
 * undefined. The value is not quoted in the error, because webhook URLs
 * carry their credential in the path.
 */
function getOptionalUrlEnvVar(name: string): string | undefined {
  const value = process.env[name];
  if (!value) return undefined;
  let protocol: string;
  try {
    protocol = new URL(value).protocol;
  } catch {
    throw new Error(`Environment variable ${name} must be an absolute URL`);
  }
  if (protocol !== 'https:' && protocol !== 'http:') {
    throw new Error(`Environment variable ${name} must be an http or https URL`);
  }
  return value;
}

/** Reads the webhook payload format, rejecting names that have no formatter. */
function getAlertWebhookFormatEnvVar(name: string, defaultValue: AlertWebhookFormat): AlertWebhookFormat {
  const value = getEnvVar(name, defaultValue).trim().toLowerCase();
  if (!isAlertWebhookFormat(value)) {
    throw new Error(`Environment variable ${name} must be one of: json, ntfy`);
  }
  return value;
}

/** Minimum length of HEALTH_CHECK_TOKEN, so that it cannot be guessed. */
const MIN_HEALTH_CHECK_TOKEN_LENGTH = 32;

/**
 * Reads the optional health-check token. An empty value disables it; a short
 * one is rejected. The value is never quoted in the error.
 */
function getHealthCheckTokenEnvVar(name: string): string | undefined {
  const value = process.env[name]?.trim();
  if (!value) return undefined;
  if (value.length < MIN_HEALTH_CHECK_TOKEN_LENGTH) {
    throw new Error(`Environment variable ${name} must be at least ${MIN_HEALTH_CHECK_TOKEN_LENGTH} characters`);
  }
  return value;
}

function getBooleanEnvVar(name: string, defaultValue: boolean): boolean {
  const value = process.env[name];
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true';
}

/**
 * Period of the background transport check (MAIL_VERIFY_INTERVAL_MS), read
 * once and shared by `mail.verifyIntervalMs` and `alerts.verifyIntervalMs`,
 * so that the two can never disagree.
 */
const MAIL_VERIFY_INTERVAL_MS = getPositiveNumericEnvVar('MAIL_VERIFY_INTERVAL_MS', 300000);

// Validate and load configuration
export const config: EnvConfig = {
  app: {
    port: getNumericEnvVar('PORT', 8080),
    nodeEnv: getEnvVar('NODE_ENV', 'development'),
    corsOrigin: getEnvVar('CORS_ORIGIN', 'http://localhost:3000'),
    logLevel: getEnvVar('LOG_LEVEL', 'info'),
    customerConfirmEnabled: getBooleanEnvVar('CUSTOMER_CONFIRM_ENABLED', true),
    robotsAllow: getBooleanEnvVar('ROBOTS_ALLOW', false),
    // Resolve floor plan assets directory. Honour an explicit override
    // when supplied (production / Docker), otherwise fall back to the
    // monorepo location used during local development.
    floorplanAssetsDir: getEnvVar(
      'FLOORPLAN_ASSETS_DIR',
      path.resolve(process.cwd(), '../web/public/resource/floorplan'),
    ),
  },
  database: {
    url: getRequiredEnvVar('DATABASE_URL'),
  },
  mail: {
    host: getRequiredEnvVar('MAIL_HOST'),
    port: getNumericEnvVar('MAIL_PORT', 587),
    secure: getBooleanEnvVar('MAIL_SECURE', false),
    user: getEnvVar('MAIL_USER', ''),
    pass: getEnvVar('MAIL_PASS', ''),
    fromName: getEnvVar('MAIL_FROM_NAME', 'Modular House'),
    fromEmail: getRequiredEnvVar('MAIL_FROM_EMAIL'),
    internalTo: getRequiredEnvVar('MAIL_INTERNAL_TO'),
    rejectUnauthorized: getBooleanEnvVar('MAIL_REJECT_UNAUTHORIZED', true),
    // Readiness is re-verified at most once per TTL on demand, and on this
    // interval in the background (task E04). Defaults: 1 minute and 5 minutes.
    verifyTtlMs: getPositiveNumericEnvVar('MAIL_VERIFY_TTL_MS', 60000),
    verifyIntervalMs: MAIL_VERIFY_INTERVAL_MS,
  },
  alerts: {
    // The webhook channel is registered only when a URL is configured.
    webhookUrl: getOptionalUrlEnvVar('ALERT_WEBHOOK_URL'),
    webhookFormat: getAlertWebhookFormatEnvVar('ALERT_WEBHOOK_FORMAT', 'json'),
    // Defaults: alert after 3 failures in a row, repeat at most once an hour.
    failureThreshold: getPositiveNumericEnvVar('EMAIL_ALERT_FAILURE_THRESHOLD', 3),
    cooldownMs: getPositiveNumericEnvVar('EMAIL_ALERT_COOLDOWN_MS', 3600000),
    // The same value as `mail.verifyIntervalMs` (one read, above).
    verifyIntervalMs: MAIL_VERIFY_INTERVAL_MS,
  },
  health: {
    // Optional: without it, /health/email accepts admin access tokens only.
    checkToken: getHealthCheckTokenEnvVar('HEALTH_CHECK_TOKEN'),
  },
  security: {
    jwtSecret: getRequiredEnvVar('JWT_SECRET'),
    jwtExpiresIn: getEnvVar('JWT_EXPIRES_IN', '15m'),
    refreshTokenSecret: getRequiredEnvVar('REFRESH_TOKEN_SECRET'),
    refreshTokenExpiresIn: getEnvVar('REFRESH_TOKEN_EXPIRES_IN', '7d'),
    passwordSaltRounds: getNumericEnvVar('PASSWORD_SALT_ROUNDS', 12),
    ipSalt: getRequiredEnvVar('IP_SALT'),
    cookieDomain: getEnvVar('COOKIE_DOMAIN', 'localhost'),
  },  
  admin: {
    adminEmail: getEnvVar("ADMIN_LOGIN_EMAIL", "testadmin@modular.house"),
    adminPassword: getEnvVar("ADMIN_LOGIN_PASSWORD", "admin123!"),
  }
};

// Validate configuration on load
if (config.app.nodeEnv === 'production') {
  if (config.security.jwtSecret === 'your-jwt-secret-key-change-in-production') {
    throw new Error('JWT_SECRET must be changed from default value in production');
  }
  if (config.security.refreshTokenSecret === 'your-refresh-token-secret-change-in-production') {
    throw new Error('REFRESH_TOKEN_SECRET must be changed from default value in production');
  }
  if (config.security.passwordSaltRounds < 10) {
    throw new Error('PASSWORD_SALT_ROUNDS must be at least 10 in production');
  }
  if (config.admin.adminEmail === 'testadmin@modular.house') {
    throw new Error('ADMIN_LOGIN_EMAIL must be changed from default value in production');
  }
  if (config.admin.adminPassword === 'admin123!') {
    throw new Error('ADMIN_LOGIN_PASSWORD must be changed from default value in production');
  }
}
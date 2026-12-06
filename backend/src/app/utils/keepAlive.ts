import cron, { type ScheduledTask } from 'node-cron';
import config from '../config/index.js';

const DEFAULT_KEEP_ALIVE_CRON = '*/10 * * * *';
const PING_TIMEOUT_MS = 10_000;

let keepAliveTask: ScheduledTask | null = null;

export const resolveKeepAliveUrl = (rawUrl: string): string | null => {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (!parsed.pathname.endsWith('/health')) {
      parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}/health`;
    }
    return parsed.toString();
  } catch {
    console.warn(`[KeepAlive] Invalid target URL: "${trimmed}"`);
    return null;
  }
};

export const pingHealthEndpoint = async (targetUrl: string): Promise<boolean> => {
  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Chatterbox-KeepAlive/1.0',
      },
    });

    if (!response.ok) {
      console.warn(`[KeepAlive] Ping to ${targetUrl} returned HTTP ${response.status}`);
      return false;
    }

    console.log(`[KeepAlive] Pinged ${targetUrl} -> HTTP ${response.status}`);
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.warn(`[KeepAlive] Ping to ${targetUrl} failed: ${message}`);
    return false;
  }
};

export const startKeepAliveJob = (): ScheduledTask | null => {
  if (keepAliveTask) {
    return keepAliveTask;
  }

  if (config.KEEP_ALIVE_ENABLED === 'false') {
    console.log('[KeepAlive] Disabled via KEEP_ALIVE_ENABLED=false');
    return null;
  }

  const shouldEnable =
    config.KEEP_ALIVE_ENABLED === 'true' || config.NODE_ENV === 'production';

  if (!shouldEnable) {
    return null;
  }

  const rawTargetUrl = config.KEEP_ALIVE_URL || config.RENDER_EXTERNAL_URL;
  const targetUrl = resolveKeepAliveUrl(rawTargetUrl);

  if (!targetUrl) {
    console.warn(
      '[KeepAlive] Skipped: set KEEP_ALIVE_URL or deploy on Render (RENDER_EXTERNAL_URL) to enable keep-alive pings.',
    );
    return null;
  }

  const scheduleExpression = cron.validate(config.KEEP_ALIVE_CRON)
    ? config.KEEP_ALIVE_CRON
    : DEFAULT_KEEP_ALIVE_CRON;

  if (scheduleExpression !== config.KEEP_ALIVE_CRON) {
    console.warn(
      `[KeepAlive] Invalid cron expression "${config.KEEP_ALIVE_CRON}", falling back to "${DEFAULT_KEEP_ALIVE_CRON}"`,
    );
  }

  keepAliveTask = cron.schedule(scheduleExpression, () => {
    void pingHealthEndpoint(targetUrl);
  });

  console.log(
    `[KeepAlive] Scheduled (${scheduleExpression}) -> ${targetUrl}`,
  );

  return keepAliveTask;
};

export const stopKeepAliveJob = (): void => {
  if (keepAliveTask) {
    keepAliveTask.stop();
    keepAliveTask = null;
    console.log('[KeepAlive] Stopped');
  }
};

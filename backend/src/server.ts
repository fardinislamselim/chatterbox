import http, { type Server } from 'http';
import app from './app.js';
import config from './app/config/index.js';
import prisma from './app/shared/prisma.js';
import { startKeepAliveJob, stopKeepAliveJob } from './app/utils/keepAlive.js';
import { initSocket } from './app/utils/socket.js';

const server: Server = http.createServer(app);
const io = initSocket(server);

const shutdown = async (signal: string): Promise<void> => {
  console.log(`${signal} received. Shutting down gracefully...`);

  stopKeepAliveJob();
  io.close();
  server.close(async () => {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error('Error disconnecting Prisma:', error);
    } finally {
      process.exit(0);
    }
  });
};

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  stopKeepAliveJob();
  io.close();
  server.close(async () => {
    await prisma.$disconnect().catch(() => undefined);
    process.exit(1);
  });
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

const bootstrap = async (): Promise<void> => {
  if (config.DATABASE_URL) {
    try {
      await prisma.$connect();
      console.log('Connected to MongoDB');
    } catch (error) {
      console.error('MongoDB connection warning:', error);
    }
  }

  server.listen(config.PORT, () => {
    const baseUrl = (
      config.RENDER_EXTERNAL_URL || `http://localhost:${config.PORT}`
    ).replace(/\/+$/, '');

    console.log(`Server is listening on port ${config.PORT}`);
    console.log(`API URL:        ${baseUrl}/api`);
    console.log(`API Health URL: ${baseUrl}/health`);
    console.log(`API Docs URL:   ${baseUrl}/api-docs (also available at ${baseUrl}/)`);
    startKeepAliveJob();
  });
};

void bootstrap();

export default server;

import type { Application, Request, Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import config from '../config/index.js';
import { components } from './components.js';
import { paths } from './paths.js';

const SOCKET_IO_DESCRIPTION = `
Real-time group chat API built with Express 5, TypeScript, Socket.io, Prisma, and MongoDB.

### Authentication
Protected REST endpoints require a Bearer JWT in the \`Authorization\` header:
\`Authorization: Bearer <accessToken>\`

### Socket.io Events
Connect to the same host and port with \`handshake.auth.token\` set to your JWT:
- **Client → Server:** \`group:join\`, \`group:leave\`, \`message:send\`, \`typing:start\`, \`typing:stop\`
- **Server → Client:** \`message:new\`, \`typing:update\`, \`presence:update\`, \`member:removed\`
`.trim();

export const buildSwaggerSpec = () => {
  const servers: Array<{ url: string; description: string }> = [
    {
      url: '/',
      description: 'Current server',
    },
  ];

  if (config.RENDER_EXTERNAL_URL) {
    servers.push({
      url: config.RENDER_EXTERNAL_URL,
      description: 'Render deployment',
    });
  }

  servers.push({
    url: `http://localhost:${config.PORT || 5000}`,
    description: 'Local development server',
  });

  return {
    openapi: '3.0.3',
    info: {
      title: 'Chatterbox Backend API',
      version: '1.0.0',
      description: SOCKET_IO_DESCRIPTION,
    },
    servers,
    tags: [
      { name: 'Health', description: 'Server health and readiness' },
      { name: 'Auth', description: 'User registration, login, and profile' },
      { name: 'Groups', description: 'Group creation, membership, and admin controls' },
      { name: 'Messages', description: 'Cursor-paginated group message history' },
    ],
    components,
    paths,
  };
};

export const setupSwagger = (app: Application): void => {
  const swaggerSpec = buildSwaggerSpec();

  app.get('/api-docs.json', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'Chatterbox API Docs',
      swaggerOptions: {
        persistAuthorization: true,
      },
    }),
  );
};

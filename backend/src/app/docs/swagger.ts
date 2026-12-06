import type { Application, Request, Response } from 'express';
import config from '../config/index.js';
import { components } from './components.js';
import { paths } from './paths.js';

const SWAGGER_UI_VERSION = '5.17.14';
const SWAGGER_CDN_BASE = `https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/${SWAGGER_UI_VERSION}`;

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

const renderSwaggerHtml = (specUrl: string): string => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Chatterbox API Docs</title>
  <link rel="stylesheet" href="${SWAGGER_CDN_BASE}/swagger-ui.min.css" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_CDN_BASE}/swagger-ui-bundle.min.js"></script>
  <script src="${SWAGGER_CDN_BASE}/swagger-ui-standalone-preset.min.js"></script>
  <script>
    window.onload = function () {
      window.ui = SwaggerUIBundle({
        url: ${JSON.stringify(specUrl)},
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIStandalonePreset,
        ],
        layout: 'StandaloneLayout',
      });
    };
  </script>
</body>
</html>`;

export const setupSwagger = (app: Application): void => {
  const swaggerSpec = buildSwaggerSpec();
  const swaggerHtml = renderSwaggerHtml('/api-docs.json');

  app.get('/api-docs.json', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });

  app.get(['/api-docs', '/api-docs/'], (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(swaggerHtml);
  });
};

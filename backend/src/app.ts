import cors from 'cors';
import express, { type Application, type Request, type Response } from 'express';
import httpStatus from 'http-status';
import config from './app/config/index.js';
import { setupSwagger } from './app/docs/swagger.js';
import globalErrorHandler from './app/middleware/globalErrorHandler.js';
import notFound from './app/middleware/notFound.js';
import router from './app/routes/index.js';
import sendResponse from './app/utils/sendResponse.js';

const app: Application = express();

app.use(
  cors({
    origin: config.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req: Request, res: Response) => {
  res.redirect('/api-docs');
});

app.get('/health', (_req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: 'Server is healthy',
    data: {
      status: 'ok',
      environment: config.NODE_ENV,
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api', router);
setupSwagger(app);

app.use(notFound);
app.use(globalErrorHandler);

export default app;

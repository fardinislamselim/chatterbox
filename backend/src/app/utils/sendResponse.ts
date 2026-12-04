import type { Response } from 'express';

export interface TMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPage?: number;
}

export interface TResponse<T> {
  statusCode: number;
  success: boolean;
  message?: string;
  meta?: TMeta;
  data?: T;
}

export const sendResponse = <T>(res: Response, payload: TResponse<T>): void => {
  res.status(payload.statusCode).json({
    success: payload.success,
    ...(payload.message !== undefined ? { message: payload.message } : {}),
    ...(payload.meta !== undefined ? { meta: payload.meta } : {}),
    ...(payload.data !== undefined ? { data: payload.data } : {}),
  });
};

export default sendResponse;

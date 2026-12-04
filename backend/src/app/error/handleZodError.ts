import httpStatus from 'http-status';
import { ZodError } from 'zod';
import type { TErrorSource, TGenericErrorResponse } from '../interface/index.js';

export const handleZodError = (err: ZodError): TGenericErrorResponse => {
  const errorSources: TErrorSource[] = err.issues.map((issue) => {
    const lastSegment = issue.path[issue.path.length - 1];
    return {
      path:
        typeof lastSegment === 'number'
          ? lastSegment
          : lastSegment !== undefined
            ? String(lastSegment)
            : '',
      message: issue.message,
    };
  });

  return {
    statusCode: httpStatus.BAD_REQUEST,
    message: 'Validation Error',
    errorSources,
  };
};

export default handleZodError;

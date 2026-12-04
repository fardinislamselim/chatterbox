import jwt, { type Secret, type SignOptions } from 'jsonwebtoken';
import httpStatus from 'http-status';
import config from '../config/index.js';
import AppError from '../error/AppError.js';
import type { JwtPayload } from '../interface/index.js';

const generateToken = (
  payload: JwtPayload,
  secret: Secret = config.JWT_SECRET,
  expiresIn: SignOptions['expiresIn'] = config.JWT_EXPIRES_IN as SignOptions['expiresIn'],
): string => {
  return jwt.sign(payload, secret, { expiresIn });
};

const verifyToken = (token: string, secret: Secret = config.JWT_SECRET): JwtPayload => {
  const decoded = jwt.verify(token, secret);

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.userId !== 'string' ||
    typeof decoded.email !== 'string'
  ) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid authentication token');
  }

  return decoded as JwtPayload;
};

export const jwtHelpers = {
  generateToken,
  verifyToken,
};

export default jwtHelpers;

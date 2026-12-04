import bcrypt from 'bcryptjs';
import httpStatus from 'http-status';
import AppError from '../../error/AppError.js';
import jwtHelpers from '../../helpers/jwtHelpers.js';
import prisma from '../../shared/prisma.js';
import type {
  IAuthResponse,
  IAuthUser,
  ILoginPayload,
  IRegisterPayload,
} from './auth.interface.js';

const SALT_ROUNDS = 12;

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

const registerUser = async (payload: IRegisterPayload): Promise<IAuthResponse> => {
  const email = payload.email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError(httpStatus.CONFLICT, 'User with this email already exists');
  }

  const hashedPassword = await bcrypt.hash(payload.password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: payload.name.trim(),
      email,
      password: hashedPassword,
      ...(payload.avatarUrl ? { avatarUrl: payload.avatarUrl } : {}),
    },
    select: USER_SELECT,
  });

  const accessToken = jwtHelpers.generateToken({
    userId: user.id,
    email: user.email,
  });

  return {
    user,
    accessToken,
  };
};

const loginUser = async (payload: ILoginPayload): Promise<IAuthResponse> => {
  const email = payload.email.trim().toLowerCase();

  const userRecord = await prisma.user.findUnique({
    where: { email },
  });

  if (!userRecord) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(payload.password, userRecord.password);

  if (!isPasswordValid) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid email or password');
  }

  const { password: _password, ...user } = userRecord;

  const accessToken = jwtHelpers.generateToken({
    userId: user.id,
    email: user.email,
  });

  return {
    user,
    accessToken,
  };
};

const getMe = async (userId: string): Promise<IAuthUser> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_SELECT,
  });

  if (!user) {
    throw new AppError(httpStatus.NOT_FOUND, 'User not found');
  }

  return user;
};

export const AuthService = {
  registerUser,
  loginUser,
  getMe,
};

export default AuthService;

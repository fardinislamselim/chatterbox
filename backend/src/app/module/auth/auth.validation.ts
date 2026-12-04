import { z } from 'zod';

const registerValidationSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters long')
      .max(100, 'Name must be at most 100 characters long'),
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters long')
      .max(100, 'Password must be at most 100 characters long'),
    avatarUrl: z.string().trim().url('Avatar URL must be a valid URL').optional(),
  }),
});

const loginValidationSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const AuthValidation = {
  registerValidationSchema,
  loginValidationSchema,
};

export default AuthValidation;

import { Router } from 'express';
import auth from '../../middleware/auth.js';
import validateRequest from '../../middleware/validateRequest.js';
import AuthController from './auth.controller.js';
import AuthValidation from './auth.validation.js';

const router = Router();

router.post(
  '/register',
  validateRequest(AuthValidation.registerValidationSchema),
  AuthController.register,
);

router.post(
  '/login',
  validateRequest(AuthValidation.loginValidationSchema),
  AuthController.login,
);

router.get('/me', auth, AuthController.getMe);

export const AuthRoutes = router;

export default AuthRoutes;

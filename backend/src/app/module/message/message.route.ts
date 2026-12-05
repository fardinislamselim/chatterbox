import { Router } from 'express';
import auth from '../../middleware/auth.js';
import validateRequest from '../../middleware/validateRequest.js';
import MessageController, { getMessagesValidationSchema } from './message.controller.js';

const router = Router({ mergeParams: true });

router.use(auth);

router.get(
  '/',
  validateRequest(getMessagesValidationSchema),
  MessageController.getGroupMessages,
);

export const MessageRoutes = router;

export default MessageRoutes;

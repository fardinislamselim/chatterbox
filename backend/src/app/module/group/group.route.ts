import { Router } from 'express';
import auth from '../../middleware/auth.js';
import validateRequest from '../../middleware/validateRequest.js';
import GroupController from './group.controller.js';
import GroupValidation from './group.validation.js';

const router = Router();

router.use(auth);

router.post(
  '/',
  validateRequest(GroupValidation.createGroupValidationSchema),
  GroupController.createGroup,
);

router.get('/', GroupController.getMyGroups);

router.post(
  '/join',
  validateRequest(GroupValidation.joinGroupValidationSchema),
  GroupController.joinGroup,
);

router.get(
  '/:groupId',
  validateRequest(GroupValidation.getGroupByIdValidationSchema),
  GroupController.getGroupById,
);

router.patch(
  '/:groupId',
  validateRequest(GroupValidation.updateGroupValidationSchema),
  GroupController.updateGroup,
);

router.delete(
  '/:groupId',
  validateRequest(GroupValidation.groupIdParamValidationSchema),
  GroupController.deleteGroup,
);

router.patch(
  '/:groupId/admin',
  validateRequest(GroupValidation.transferAdminValidationSchema),
  GroupController.transferAdmin,
);

router.post(
  '/:groupId/leave',
  validateRequest(GroupValidation.groupIdParamValidationSchema),
  GroupController.leaveGroup,
);

router.delete(
  '/:groupId/members/:userId',
  validateRequest(GroupValidation.removeMemberValidationSchema),
  GroupController.removeMember,
);

export const GroupRoutes = router;

export default GroupRoutes;
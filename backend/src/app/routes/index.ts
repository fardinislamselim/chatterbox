import { Router } from 'express';
import AuthRoutes from '../module/auth/auth.route.js';
import GroupRoutes from '../module/group/group.route.js';
import MessageRoutes from '../module/message/message.route.js';

const router = Router();

interface ModuleRoute {
  path: string;
  route: Router;
}

const moduleRoutes: ModuleRoute[] = [
  {
    path: '/auth',
    route: AuthRoutes,
  },
  {
    path: '/groups/:groupId/messages',
    route: MessageRoutes,
  },
  {
    path: '/groups',
    route: GroupRoutes,
  },
];

moduleRoutes.forEach(({ path, route }) => {
  router.use(path, route);
});

export default router;

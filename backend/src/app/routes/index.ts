import { Router } from 'express';

const router = Router();

interface ModuleRoute {
  path: string;
  route: Router;
}

const moduleRoutes: ModuleRoute[] = [];

moduleRoutes.forEach(({ path, route }) => {
  router.use(path, route);
});

export default router;

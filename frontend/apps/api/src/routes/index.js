import { Router } from 'express';
import healthCheck from './health-check.js';
import configsRouter from './configs.js';

const router = Router();

export default () => {
    router.get('/health', healthCheck);
    router.use('/configs', configsRouter);

    return router;
};


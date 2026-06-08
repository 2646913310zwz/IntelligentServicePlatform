import { Router } from 'express';
import { validate } from '../../middlewares/validator.js';
import { authenticate } from '../../middlewares/auth.js';
import { createToolSchema, updateToolSchema, executeToolSchema } from './tools.validator.js';
import * as toolsController from './tools.controller.js';

const router: Router = Router();
router.use(authenticate);

router.get('/', toolsController.getTools);
router.post('/', validate(createToolSchema), toolsController.createTool);
router.get('/:id', toolsController.getTool);
router.put('/:id', validate(updateToolSchema), toolsController.updateTool);
router.delete('/:id', toolsController.deleteTool);
router.post('/:id/execute', validate(executeToolSchema), toolsController.executeTool);

export default router;

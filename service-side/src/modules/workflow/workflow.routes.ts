import { Router } from 'express';
import { validate } from '../../middlewares/validator.js';
import { authenticate } from '../../middlewares/auth.js';
import { createWorkflowSchema, updateWorkflowSchema, executeWorkflowSchema } from './workflow.validator.js';
import * as workflowController from './workflow.controller.js';

const router: Router = Router();
router.use(authenticate);

router.get('/', workflowController.getWorkflows);
router.post('/', validate(createWorkflowSchema), workflowController.createWorkflow);
router.get('/:id', workflowController.getWorkflow);
router.put('/:id', validate(updateWorkflowSchema), workflowController.updateWorkflow);
router.delete('/:id', workflowController.deleteWorkflow);
router.post('/:id/execute', validate(executeWorkflowSchema), workflowController.executeWorkflow);
router.get('/:id/executions', workflowController.getExecutions);

export default router;

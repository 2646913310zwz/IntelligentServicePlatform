import { Router } from 'express';
import { validate } from '../../middlewares/validator.js';
import { authenticate } from '../../middlewares/auth.js';
import { createAgentSchema, updateAgentSchema, executeAgentSchema } from './agent.validator.js';
import * as agentController from './agent.controller.js';

const router: Router = Router();
router.use(authenticate);

router.get('/', agentController.getAgents);
router.post('/', validate(createAgentSchema), agentController.createAgent);
router.get('/:id', agentController.getAgent);
router.put('/:id', validate(updateAgentSchema), agentController.updateAgent);
router.delete('/:id', agentController.deleteAgent);
router.post('/:id/execute', validate(executeAgentSchema), agentController.executeAgent);

export default router;

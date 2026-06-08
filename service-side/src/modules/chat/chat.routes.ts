import { Router } from 'express';
import { validate } from '../../middlewares/validator.js';
import { authenticate } from '../../middlewares/auth.js';
import { createSessionSchema, sendMessageSchema } from './chat.validator.js';
import * as chatController from './chat.controller.js';

const router: Router = Router();

router.use(authenticate);

router.get('/', chatController.getSessions);
router.post('/', validate(createSessionSchema), chatController.createSession);
router.get('/:id', chatController.getSession);
router.put('/:id', chatController.updateSession);
router.delete('/:id', chatController.deleteSession);
router.get('/:id/messages', chatController.getMessages);
router.post('/:id/messages', validate(sendMessageSchema), chatController.sendMessage);
router.delete('/:id/messages/:messageId', chatController.deleteMessages);

export default router;

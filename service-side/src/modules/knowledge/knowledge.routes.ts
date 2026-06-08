import { Router } from 'express';
import multer from 'multer';
import { config } from '../../config/index.js';
import { validate } from '../../middlewares/validator.js';
import { authenticate } from '../../middlewares/auth.js';
import {
  createKnowledgeBaseSchema,
  updateKnowledgeBaseSchema,
  askKnowledgeBaseSchema,
} from './knowledge.validator.js';
import * as knowledgeController from './knowledge.controller.js';

const upload = multer({ dest: config.upload.dir, limits: { fileSize: config.upload.maxFileSize } });
const router: Router = Router();

router.use(authenticate);

router.get('/', knowledgeController.getKnowledgeBases);
router.post('/', validate(createKnowledgeBaseSchema), knowledgeController.createKnowledgeBase);
router.get('/:id', knowledgeController.getKnowledgeBase);
router.put('/:id', validate(updateKnowledgeBaseSchema), knowledgeController.updateKnowledgeBase);
router.delete('/:id', knowledgeController.deleteKnowledgeBase);
router.post('/:id/documents', upload.single('file'), knowledgeController.uploadDocument);
router.post('/:id/ask', validate(askKnowledgeBaseSchema), knowledgeController.askQuestion);

export default router;

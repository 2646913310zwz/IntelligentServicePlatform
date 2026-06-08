import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { config } from './config/index.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { generalLimiter } from './middlewares/rateLimiter.js';
import { logger } from './middlewares/logger.js';

import authRoutes from './modules/auth/auth.routes.js';
import chatRoutes from './modules/chat/chat.routes.js';
import knowledgeRoutes from './modules/knowledge/knowledge.routes.js';
import toolsRoutes from './modules/tools/tools.routes.js';
import agentRoutes from './modules/agent/agent.routes.js';
import workflowRoutes from './modules/workflow/workflow.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import integrationRoutes from './modules/integration/integration.routes.js';
import memoryRoutes from './modules/memory/memory.routes.js';
import evalRoutes from './modules/eval/eval.routes.js';
import safetyRoutes from './modules/safety/safety.routes.js';
import costRoutes from './modules/cost/cost.routes.js';
import promptRoutes from './modules/prompt/prompt.routes.js';
import marketplaceRoutes from './modules/marketplace/marketplace.routes.js';
import exportRoutes from './modules/export/export.routes.js';

const app: Express = express();

app.set('etag', false);

app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN ?? '*',
  credentials: true,
}));
app.use((req, res, next) => {
  if (req.path.includes('/messages') && req.method === 'POST') {
    res.setHeader('X-No-Compression', 'true');
  }
  next();
});
app.use(compression({
  filter: (_req, res) => {
    if (res.getHeader('X-No-Compression')) return false;
    return compression.filter(_req, res);
  },
}));
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(generalLimiter);

app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ success: true, message: 'AI Knowledge Service Platform is running', version: '2.1.0' });
});

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/tools', toolsRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/workflow', workflowRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/integration', integrationRoutes);
app.use('/api/memory', memoryRoutes);
app.use('/api/eval', evalRoutes);
app.use('/api/safety', safetyRoutes);
app.use('/api/cost', costRoutes);
app.use('/api/prompt', promptRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/export', exportRoutes);

app.use(errorHandler);

export default app;

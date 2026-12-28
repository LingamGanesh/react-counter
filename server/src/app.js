import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { businessRouter } from './routes/business.js';
import { procurementRouter } from './routes/procurement.js';
import { salesRouter } from './routes/sales.js';
import { financeRouter } from './routes/finance.js';
import { invoicesRouter } from './routes/invoices.js';
import { notFound, errorHandler } from './middleware/errors.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'founderos-api', timestamp: new Date().toISOString() });
});
app.get('/api/ready', (req, res) => {
  const databaseReady = mongoose.connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({ status: databaseReady ? 'ready' : 'not_ready', database: databaseReady ? 'connected' : 'disconnected' });
});

app.use('/api/auth', authRouter);
app.use('/api', businessRouter);
app.use('/api', procurementRouter);
app.use('/api', salesRouter);
app.use('/api', financeRouter);
app.use('/api', invoicesRouter);
app.use(notFound);
app.use(errorHandler);

import { Router } from 'express';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import giftCardRoutes from './giftCardRoutes.js';
import favoriteRoutes from './favoriteRoutes.js';
import recipientRoutes from './recipientRoutes.js';
import supportRoutes from './supportRoutes.js';
import adminRoutes from './adminRoutes.js';
import validationRoutes from './validationRoutes.js';
import currencyRoutes from './currencyRoutes.js';
import telegramRoutes from './telegramRoutes.js';
import emailRoutes from './emailRoutes.js';
import orderRoutes from './orderRoutes.js';
import localeRoutes from './localeRoutes.js';
import visitorRoutes from './visitorRoutes.js';
import { blockScannerProbes } from '../utils/securityGuard.js';

const apiRouter = Router();

apiRouter.use(blockScannerProbes);

apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/gift-cards', giftCardRoutes);
apiRouter.use('/favorites', favoriteRoutes);
apiRouter.use('/recipients', recipientRoutes);
apiRouter.use('/support', supportRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/validation', validationRoutes);
apiRouter.use('/currency', currencyRoutes);
apiRouter.use('/telegram', telegramRoutes);
apiRouter.use('/email', emailRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/locale', localeRoutes);
apiRouter.use('/visitor', visitorRoutes);

// Health check
apiRouter.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    phase: 2,
    service: 'AllCardStatus REST API',
    timestamp: new Date().toISOString(),
  });
});

// Masked JSON 404 for unknown API routes (prevents raw Express HTML error output)
apiRouter.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'The requested service endpoint was not found.',
      statusCode: 404,
    },
  });
});

export default apiRouter;

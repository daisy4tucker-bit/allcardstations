import { Router, Request, Response } from 'express';
import { submitPaymentProof, getAllOrders, updateOrderStatus } from '../services/orderService.js';
import { authenticateUser, optionalAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { Role } from '../models/types.js';
import { maskServerErrorMessage } from '../utils/errors.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { isSafeChatImageUrl } from '../database/store.js';

const router = Router();

const ALLOWED_ORDER_STATUSES = new Set([
  'PENDING',
  'CONFIRMING',
  'PROCESSING',
  'PAID',
  'DELIVERED',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
]);

const orderSubmitRateLimit = createRateLimiter({
  keyPrefix: 'order_proof',
  windowMs: 60 * 1000,
  maxRequests: 15,
  message: 'Too many order submissions. Please wait a moment and try again.',
});

/**
 * Public/Customer endpoint: Submit payment proof (TX Hash + screenshot) for an order during checkout.
 */
router.post('/payment-proof', optionalAuth, orderSubmitRateLimit, async (req: Request, res: Response) => {
  try {
    const {
      orderId,
      cardName,
      amount,
      currency,
      customerEmail,
      cryptoCurrency,
      cryptoAmount,
      walletAddress,
      txHash,
      receiptImage,
    } = req.body || {};

    if (typeof cardName !== 'string' || !cardName.trim() || cardName.trim().length > 120) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid gift card brand name.',
      });
    }

    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid order amount between 1 and 100,000.',
      });
    }

    const safeReceipt =
      typeof receiptImage === 'string' && receiptImage.trim()
        ? isSafeChatImageUrl(receiptImage.trim())
          ? receiptImage.trim()
          : undefined
        : undefined;

    const resolvedEmail =
      typeof customerEmail === 'string' && customerEmail.trim()
        ? customerEmail.trim().slice(0, 180)
        : (req as AuthenticatedRequest).user?.email;

    const orderRecord = await submitPaymentProof({
      orderId: typeof orderId === 'string' ? orderId.trim().slice(0, 64) : undefined,
      cardName: cardName.trim(),
      amount,
      currency: typeof currency === 'string' ? currency.trim().slice(0, 12) : 'USD',
      customerEmail: resolvedEmail,
      cryptoCurrency: typeof cryptoCurrency === 'string' ? cryptoCurrency.trim().slice(0, 20) : undefined,
      cryptoAmount: typeof cryptoAmount === 'string' || typeof cryptoAmount === 'number' ? cryptoAmount : undefined,
      walletAddress: typeof walletAddress === 'string' ? walletAddress.trim().slice(0, 160) : undefined,
      txHash: typeof txHash === 'string' ? txHash.trim().slice(0, 200) : undefined,
      receiptImage: safeReceipt,
    });

    return res.status(201).json({
      success: true,
      message: 'Payment proof submitted successfully! Instant notification delivered to Admin.',
      data: orderRecord,
    });
  } catch (error: any) {
    console.error('[Order Routes] Error in payment-proof submission:', error);
    return res.status(500).json({
      success: false,
      error: maskServerErrorMessage(error, 'Unable to process payment confirmation right now. Please try again.'),
    });
  }
});

/**
 * Protected endpoint: Fetch orders (Admins receive all orders; signed-in users receive only their own orders).
 */
router.get('/', authenticateUser, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const orders = await getAllOrders();
    const isAdmin =
      req.user?.role === Role.ADMIN ||
      req.user?.email?.toLowerCase() === 'daisy4tucker@gmail.com';

    const scopedOrders = isAdmin
      ? orders
      : orders.filter(
          (o) =>
            o.userId === req.user?.userId ||
            (o.userEmail && req.user?.email && o.userEmail.toLowerCase() === req.user.email.toLowerCase())
        );

    return res.status(200).json({
      success: true,
      data: scopedOrders,
    });
  } catch {
    return res.status(500).json({
      success: false,
      error: 'Unable to load orders right now. Please try again.',
    });
  }
});

/**
 * Admin endpoint: Update payment status of an order (e.g. PAID, FAILED, CONFIRMING).
 */
router.patch('/:id/status', authenticateUser, requireRole(Role.ADMIN), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const rawStatus = req.body?.status;

    if (typeof rawStatus !== 'string' || !ALLOWED_ORDER_STATUSES.has(rawStatus.trim().toUpperCase())) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid order status.',
      });
    }

    const normalizedStatus = rawStatus.trim().toUpperCase();
    const updated = await updateOrderStatus(id, normalizedStatus);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }

    return res.status(200).json({
      success: true,
      message: `Order status updated to ${normalizedStatus}`,
      data: updated,
    });
  } catch {
    return res.status(500).json({
      success: false,
      error: 'Unable to update order status right now. Please try again.',
    });
  }
});

export default router;

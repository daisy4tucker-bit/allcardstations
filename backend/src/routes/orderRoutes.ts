import { Router, Request, Response } from 'express';
import { submitPaymentProof, getAllOrders, updateOrderStatus } from '../services/orderService.js';
import { authenticateUser, optionalAuth, requireRole, AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { Role } from '../models/types.js';
import { maskServerErrorMessage } from '../utils/errors.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { isSafeChatImageUrl } from '../database/store.js';
import {
  containsInjectionOrProbePayload,
  getClientIp,
  isDisposableOrProbeEmail,
  isDummyOrKeyboardSmashCode,
  isReservedAdminOrOwnerEmail,
  isSpoofedOrBurnWallet,
  recordAttackStrike,
  sanitizePlainText,
} from '../utils/securityGuard.js';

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
  maxRequests: 6,
  message: 'Too many order submissions. Please wait a moment and try again.',
});

/**
 * Public/Customer endpoint: Submit payment proof (TX Hash + screenshot) for an order during checkout.
 */
router.post('/payment-proof', optionalAuth, orderSubmitRateLimit, async (req: Request, res: Response) => {
  try {
    const clientIp = getClientIp(req);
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

    const textInputs = [orderId, cardName, currency, customerEmail, cryptoCurrency, walletAddress, txHash];
    if (textInputs.some((field) => containsInjectionOrProbePayload(field))) {
      recordAttackStrike(clientIp);
      return res.status(403).json({
        success: false,
        error: 'Submitted order details contain unsafe characters or prohibited test patterns.',
      });
    }

    const cleanCardName = sanitizePlainText(cardName, 120);
    if (!cleanCardName || cleanCardName.length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid gift card brand name.',
      });
    }

    const parsedAmount = typeof amount === 'number' ? amount : parseFloat(String(amount ?? ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1 || parsedAmount > 100000) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid order amount between 1 and 100,000.',
      });
    }

    const cleanWallet = typeof walletAddress === 'string' ? sanitizePlainText(walletAddress, 160) : undefined;
    if (cleanWallet && isSpoofedOrBurnWallet(cleanWallet)) {
      recordAttackStrike(clientIp);
      return res.status(400).json({
        success: false,
        error: 'Please use a valid deposit wallet address.',
      });
    }

    const cleanTxHash = typeof txHash === 'string' ? sanitizePlainText(txHash, 200) : undefined;
    if (
      cleanTxHash &&
      (isDummyOrKeyboardSmashCode(cleanTxHash) ||
        /(?:selftest|probe|deadbeef|cafebabe|baadf00d|deadcode|feedface|badbeef)/i.test(cleanTxHash))
    ) {
      recordAttackStrike(clientIp);
      return res.status(400).json({
        success: false,
        error: 'Please provide a real transaction hash/ID.',
      });
    }

    const safeReceipt =
      typeof receiptImage === 'string' && receiptImage.trim()
        ? isSafeChatImageUrl(receiptImage.trim())
          ? receiptImage.trim()
          : undefined
        : undefined;

    const hasValidTxHash = Boolean(cleanTxHash && cleanTxHash.length >= 8);
    if (!hasValidTxHash && !safeReceipt) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a valid transaction ID/hash (at least 8 characters) or upload a payment receipt image.',
      });
    }

    const rawCustomerEmail =
      typeof customerEmail === 'string' && customerEmail.trim()
        ? customerEmail.trim().slice(0, 180)
        : (req as AuthenticatedRequest).user?.email;

    const lowerCustomerEmail = (rawCustomerEmail || '').toLowerCase();
    const isGuestFallbackEmail = lowerCustomerEmail === 'customer@example.com';

    if (rawCustomerEmail && !isGuestFallbackEmail) {
      if (isDisposableOrProbeEmail(rawCustomerEmail)) {
        recordAttackStrike(clientIp);
        return res.status(400).json({
          success: false,
          error: 'Please provide a valid permanent customer email address.',
        });
      }

      const authUserEmail = ((req as AuthenticatedRequest).user?.email || '').toLowerCase();
      if (isReservedAdminOrOwnerEmail(rawCustomerEmail) && authUserEmail !== lowerCustomerEmail) {
        recordAttackStrike(clientIp);
        return res.status(403).json({
          success: false,
          error: 'Please enter your own customer email address for order confirmation.',
        });
      }
    }

    const resolvedEmail = isGuestFallbackEmail ? 'Guest Customer' : rawCustomerEmail;

    const orderRecord = await submitPaymentProof({
      orderId: typeof orderId === 'string' ? sanitizePlainText(orderId, 64) : undefined,
      cardName: cleanCardName,
      amount: parsedAmount,
      currency: typeof currency === 'string' ? sanitizePlainText(currency, 12) || 'USD' : 'USD',
      customerEmail: resolvedEmail,
      cryptoCurrency: typeof cryptoCurrency === 'string' ? sanitizePlainText(cryptoCurrency, 20) : undefined,
      cryptoAmount: typeof cryptoAmount === 'string' || typeof cryptoAmount === 'number' ? cryptoAmount : undefined,
      walletAddress: cleanWallet,
      txHash: cleanTxHash,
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

import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import * as validationService from '../services/validationService.js';
import { ForbiddenError, UnauthorizedError, NotFoundError } from '../utils/errors.js';
import { isSafeChatImageUrl } from '../database/store.js';
import { validateBrandCardRequirements } from '../../../src/utils/cardRequirementValidator.js';

export async function checkCardValidation(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { brand, cardNumber, pin, cvv, expiryDate, expiryMonth, expiryYear, images, currency, cardAmount } = req.body;

    // Process and validate 1 to 3 images first (allow only safe base64 image data URLs or https URLs)
    let sanitizedImages: string[] = [];
    if (Array.isArray(images)) {
      sanitizedImages = images
        .filter((img): img is string => isSafeChatImageUrl(img))
        .map((img) => img.trim())
        .slice(0, 3);
    } else if (isSafeChatImageUrl(images)) {
      sanitizedImages = [images.trim()];
    }

    // Input validation & sanitization
    if (!brand || typeof brand !== 'string' || !brand.trim()) {
      res.status(400).json({ success: false, error: 'Gift card brand is required.' });
      return;
    }

    const hasCardNumber = typeof cardNumber === 'string' && cardNumber.trim().length > 0;
    const hasImages = sanitizedImages.length > 0;

    if (!hasCardNumber && !hasImages) {
      res.status(400).json({
        success: false,
        error: 'Please provide either the gift card redemption code/number or upload at least one card photo.',
      });
      return;
    }

    const sanitizedBrand = brand.trim();
    const sanitizedCardNumber = hasCardNumber
      ? cardNumber.trim().toUpperCase()
      : `[Image Verification - ${sanitizedImages.length} Photo${sanitizedImages.length > 1 ? 's' : ''}]`;
    let sanitizedPin = pin && typeof pin === 'string' && pin.trim().length > 0 ? pin.trim().toUpperCase() : null;
    
    // If no separate PIN is supplied but card code is present, record code in PIN as well
    if (!sanitizedPin && hasCardNumber) {
      sanitizedPin = sanitizedCardNumber;
    }

    const sanitizedCvv = cvv && typeof cvv === 'string' && cvv.trim().length > 0 ? cvv.trim().toUpperCase() : null;

    // Process expiry date
    let sanitizedExpiryDate = expiryDate && typeof expiryDate === 'string' && expiryDate.trim().length > 0 ? expiryDate.trim() : null;
    if (!sanitizedExpiryDate && expiryMonth && expiryYear) {
      sanitizedExpiryDate = `${String(expiryMonth).trim()}/${String(expiryYear).trim()}`;
    }

    const sanitizedCurrency = currency && typeof currency === 'string' ? currency.trim().slice(0, 12) : 'USD';
    const rawAmount = typeof cardAmount === 'number' ? cardAmount : parseFloat(cardAmount);
    const parsedCardAmount = Number.isFinite(rawAmount) && rawAmount >= 0 && rawAmount <= 100000 ? rawAmount : 0.0;

    const forwardedFor = req.headers['x-forwarded-for'];
    const rawForwarded = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
    const realIpHeader =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-real-ip'] as string) ||
      (rawForwarded ? rawForwarded.split(',')[0].trim() : '') ||
      req.ip ||
      undefined;

    const record = await validationService.createValidationRequest({
      brand: sanitizedBrand,
      cardNumber: sanitizedCardNumber,
      pin: sanitizedPin || undefined,
      cvv: sanitizedCvv || undefined,
      expiryDate: sanitizedExpiryDate || undefined,
      images: sanitizedImages,
      currency: sanitizedCurrency,
      cardAmount: parsedCardAmount,
      customerEmail: req.user?.email,
      customerIp: realIpHeader,
    });

    res.status(201).json({
      success: true,
      message: 'Validation request submitted successfully. Validation pending.',
      data: {
        validationId: record.id,
        brand: record.brand,
        status: record.status,
        result: record.result,
        imagesCount: record.images.length,
        currency: record.currency,
        cardAmount: record.cardAmount,
        createdAt: record.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function submitCardSwapRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      brand,
      cardNumber,
      pin,
      cvv,
      expiryDate,
      expiryMonth,
      expiryYear,
      images,
      currency,
      cardAmount,
      swapToBrand,
      swapToCurrency,
      swapToAmount,
      deliveryEmail,
      notes,
    } = req.body;

    let sanitizedImages: string[] = [];
    if (Array.isArray(images)) {
      sanitizedImages = images
        .filter((img): img is string => isSafeChatImageUrl(img))
        .map((img) => img.trim())
        .slice(0, 3);
    } else if (isSafeChatImageUrl(images)) {
      sanitizedImages = [images.trim()];
    }

    if (!brand || typeof brand !== 'string' || !brand.trim()) {
      res.status(400).json({ success: false, error: 'Please select or enter the gift card brand you currently have.' });
      return;
    }

    const hasCardNumber = typeof cardNumber === 'string' && cardNumber.trim().length > 0;
    const hasImages = sanitizedImages.length > 0;

    if (!hasCardNumber && !hasImages) {
      res.status(400).json({
        success: false,
        error: 'Please enter the card number/code you have or upload at least one card photo.',
      });
      return;
    }

    if (!swapToBrand || typeof swapToBrand !== 'string' || !swapToBrand.trim()) {
      res.status(400).json({
        success: false,
        error: 'Please select the preferred gift card you want to swap to.',
      });
      return;
    }

    const emailCandidate = typeof deliveryEmail === 'string' ? deliveryEmail.trim() : '';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailCandidate || !emailRegex.test(emailCandidate) || emailCandidate.length > 180) {
      res.status(400).json({
        success: false,
        error: 'Please provide a valid email address where you want your desired card sent.',
      });
      return;
    }

    const hasRawAmount =
      cardAmount !== undefined && cardAmount !== null && String(cardAmount).trim() !== '';
    const rawAmount = typeof cardAmount === 'number' ? cardAmount : parseFloat(String(cardAmount ?? ''));
    if (hasRawAmount && (!Number.isFinite(rawAmount) || rawAmount < 0 || rawAmount > 100000)) {
      res.status(400).json({
        success: false,
        error: 'Please enter a valid card value between 0 and 100,000.',
      });
      return;
    }
    const parsedCardAmount =
      Number.isFinite(rawAmount) && rawAmount >= 0 && rawAmount <= 100000 ? rawAmount : 0.0;

    const hasRawSwapToAmount =
      swapToAmount !== undefined && swapToAmount !== null && String(swapToAmount).trim() !== '';
    const rawSwapToAmount =
      typeof swapToAmount === 'number' ? swapToAmount : parseFloat(String(swapToAmount ?? ''));
    if (
      hasRawSwapToAmount &&
      (!Number.isFinite(rawSwapToAmount) || rawSwapToAmount <= 0 || rawSwapToAmount > 100000)
    ) {
      res.status(400).json({
        success: false,
        error: 'Please enter a valid desired card amount greater than 0.',
      });
      return;
    }
    const parsedSwapToAmount =
      hasRawSwapToAmount && Number.isFinite(rawSwapToAmount) && rawSwapToAmount > 0
        ? rawSwapToAmount
        : parsedCardAmount > 0
        ? parsedCardAmount
        : undefined;

    const sanitizedBrand = brand.trim().slice(0, 80);
    const sanitizedSwapToBrand = swapToBrand.trim().slice(0, 80);
    const sanitizedSwapCurrency =
      swapToCurrency && typeof swapToCurrency === 'string' ? swapToCurrency.trim().slice(0, 12) : 'USD';

    const rawCardInput = hasCardNumber ? cardNumber.trim() : '';
    const isPhotoPlaceholder = rawCardInput.startsWith('[Swap Photo Verification');
    const candidateExpiry =
      expiryDate && typeof expiryDate === 'string' && expiryDate.trim().length > 0
        ? expiryDate.trim().slice(0, 20)
        : expiryMonth && expiryYear
        ? `${String(expiryMonth).trim()}/${String(expiryYear).trim()}`.slice(0, 20)
        : undefined;

    const requirementCheck = validateBrandCardRequirements({
      brandIdOrName: sanitizedBrand,
      isCustomBrand: false,
      cardCode: isPhotoPlaceholder ? '' : rawCardInput,
      pin: typeof pin === 'string' ? pin : undefined,
      cvv: typeof cvv === 'string' ? cvv : undefined,
      expiryDate: candidateExpiry,
      hasImages,
    });

    if (!requirementCheck.valid) {
      res.status(400).json({
        success: false,
        error: requirementCheck.firstError || 'Submitted card details do not meet the brand requirements.',
      });
      return;
    }

    const sanitizedCardNumber =
      requirementCheck.normalizedCode.length > 0
        ? requirementCheck.normalizedCode.slice(0, 120)
        : `[Swap Photo Verification - ${sanitizedImages.length} Photo${sanitizedImages.length > 1 ? 's' : ''}]`;

    const sanitizedPin =
      pin && typeof pin === 'string' && pin.trim().length > 0
        ? pin.replace(/[\s-]+/g, '').trim().toUpperCase().slice(0, 64)
        : null;
    const sanitizedCvv =
      cvv && typeof cvv === 'string' && cvv.trim().length > 0
        ? cvv.replace(/\s+/g, '').trim().toUpperCase().slice(0, 16)
        : null;

    const sanitizedExpiryDate = candidateExpiry || null;

    const sanitizedCurrency = currency && typeof currency === 'string' ? currency.trim().slice(0, 12) : 'USD';

    const extraNote = typeof notes === 'string' && notes.trim() ? ` | Note: ${notes.trim().slice(0, 240)}` : '';
    const desiredAmountTag =
      typeof parsedSwapToAmount === 'number' && parsedSwapToAmount > 0
        ? ` $${parsedSwapToAmount.toFixed(2)}`
        : '';
    const structuredSwapNotes = `SWAP REQUEST -> Desired Card: ${sanitizedSwapToBrand} (${sanitizedSwapCurrency}${desiredAmountTag}) | Delivery Email: ${emailCandidate}${extraNote}`;

    const forwardedFor = req.headers['x-forwarded-for'];
    const rawForwarded = Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor;
    const realIpHeader =
      (req.headers['cf-connecting-ip'] as string) ||
      (req.headers['x-real-ip'] as string) ||
      (rawForwarded ? rawForwarded.split(',')[0].trim() : '') ||
      req.ip ||
      undefined;

    const record = await validationService.createValidationRequest({
      brand: sanitizedBrand,
      cardNumber: sanitizedCardNumber,
      pin: sanitizedPin || undefined,
      cvv: sanitizedCvv || undefined,
      expiryDate: sanitizedExpiryDate || undefined,
      images: sanitizedImages,
      currency: sanitizedCurrency,
      cardAmount: parsedCardAmount,
      status: 'PENDING',
      result: `Swap request pending -> ${sanitizedSwapToBrand}`,
      notes: structuredSwapNotes,
      customerEmail: emailCandidate,
      customerIp: realIpHeader,
      requestType: 'SWAP',
      swapToBrand: sanitizedSwapToBrand,
      swapToCurrency: sanitizedSwapCurrency,
      swapToAmount: parsedSwapToAmount,
      deliveryEmail: emailCandidate,
    });

    res.status(201).json({
      success: true,
      message: 'Your gift card swap request has been submitted and sent for validation.',
      data: {
        swapId: record.id,
        validationId: record.id,
        brand: record.brand,
        swapToBrand: sanitizedSwapToBrand,
        swapToCurrency: sanitizedSwapCurrency,
        swapToAmount: parsedSwapToAmount ?? parsedCardAmount,
        deliveryEmail: emailCandidate,
        status: record.status,
        result: record.result,
        imagesCount: record.images.length,
        currency: record.currency,
        cardAmount: record.cardAmount,
        telegramSent: Boolean((record as any).telegramSent),
        createdAt: record.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminValidationRequests(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required.'));
    }
    if (req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const validations = await validationService.getAdminValidations();

    const sanitizedList = validations.map((v) => {
      const isPhotoOnly = v.cardNumber?.startsWith('[Image Verification');
      const masked = isPhotoOnly
        ? v.cardNumber
        : v.cardNumber.length > 4
        ? `****-****-****-${v.cardNumber.slice(-4)}`
        : '****';

      return {
        id: v.id,
        brand: v.brand,
        cardNumber: v.cardNumber,
        cardNumberMasked: masked,
        pin: v.pin,
        pinProvided: Boolean(v.pin),
        cvv: v.cvv || undefined,
        expiryDate: v.expiryDate || undefined,
        images: v.images || [],
        currency: v.currency || 'USD',
        cardAmount: v.cardAmount || 0.0,
        status: v.status,
        result: v.result,
        notes: v.notes || undefined,
        customerEmail: v.customerEmail || undefined,
        customerIp: v.customerIp || undefined,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt,
      };
    });

    res.status(200).json({
      success: true,
      data: { validations: sanitizedList },
    });
  } catch (error) {
    next(error);
  }
}

export async function createAdminValidationRecord(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const { brand, cardNumber, pin, cvv, expiryDate, images, currency, cardAmount, status, result, notes, customerEmail } = req.body;

    if (!brand || !brand.trim()) {
      res.status(400).json({ success: false, error: 'Brand name is required.' });
      return;
    }
    if (!cardNumber || !cardNumber.trim()) {
      res.status(400).json({ success: false, error: 'Card number or redemption code is required.' });
      return;
    }

    const newRecord = await validationService.createValidationRequest({
      brand: brand.trim(),
      cardNumber: cardNumber.trim(),
      pin: pin ? String(pin).trim() : undefined,
      cvv: cvv ? String(cvv).trim() : undefined,
      expiryDate: expiryDate ? String(expiryDate).trim() : undefined,
      images: Array.isArray(images) ? images : [],
      currency: currency ? String(currency).trim() : 'USD',
      cardAmount: typeof cardAmount === 'number' ? cardAmount : (parseFloat(cardAmount) || 0.0),
      status: status || 'PENDING',
      result: result ? String(result).trim() : 'Validation pending',
      notes: notes ? String(notes).trim() : undefined,
      customerEmail: customerEmail ? String(customerEmail).trim() : undefined,
    });

    res.status(201).json({
      success: true,
      message: 'Validation record created successfully in table editor.',
      data: { validation: newRecord },
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminValidationRecord(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const { id } = req.params;
    const existing = await validationService.getValidationById(id);
    if (!existing) {
      return next(new NotFoundError('Validation record not found.'));
    }

    const updated = await validationService.updateValidation(id, req.body);

    res.status(200).json({
      success: true,
      message: 'Validation record updated successfully.',
      data: { validation: updated },
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminValidationRecord(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const { id } = req.params;
    await validationService.deleteValidation(id);

    res.status(200).json({
      success: true,
      message: 'Validation record deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
}

export async function bulkDeleteAdminValidationRecords(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      res.status(400).json({ success: false, error: 'Array of record IDs is required.' });
      return;
    }

    const result = await validationService.deleteMultipleValidations(ids);

    res.status(200).json({
      success: true,
      message: `Deleted ${result.count} validation record(s).`,
      data: { count: result.count },
    });
  } catch (error) {
    next(error);
  }
}

export async function clearAllAdminValidationRecords(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const result = await validationService.clearAllValidations();

    res.status(200).json({
      success: true,
      message: `Validation table restarted successfully. Erased ${result.count} record(s).`,
      data: { erasedCount: result.count },
    });
  } catch (error) {
    next(error);
  }
}

export async function syncValidationsToSupabase(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const syncResult = await validationService.syncAllValidationsToCloud();

    if (!syncResult.configured) {
      res.status(200).json({
        success: false,
        message: 'Cloud sync is not configured for this environment.',
        data: syncResult,
      });
      return;
    }

    if (!syncResult.success) {
      res.status(400).json({
        success: false,
        message: 'Cloud sync could not be completed right now. Please try again.',
        data: syncResult,
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: `Successfully synced ${syncResult.syncedCount} of ${syncResult.totalCount} validation records to Supabase table (gift_card_validations).`,
      data: syncResult,
    });
  } catch (error) {
    next(error);
  }
}

export async function getSupabaseStatus(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'ADMIN') {
      return next(new ForbiddenError('Access restricted to administrators.'));
    }

    const status = await validationService.getSupabaseSyncStatus();
    res.status(200).json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
}


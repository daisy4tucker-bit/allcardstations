import prisma from '../database/prisma.js';
import {
  pushValidationToSupabase,
  bulkSyncValidationsToSupabase,
  fetchValidationsFromSupabase,
  deleteValidationsFromSupabase,
  isSupabaseConfigured,
  checkSupabaseHealth,
} from './supabaseService.js';
import { sendTelegramCardAlert } from './telegramService.js';
import { sendAdminEmailNotification } from './emailService.js';

export interface CreateValidationInput {
  brand: string;
  cardNumber: string;
  pin?: string;
  cvv?: string;
  expiryDate?: string;
  images?: string[];
  currency?: string;
  cardAmount?: number;
  status?: 'PENDING' | 'PROCESSING' | 'VERIFIED' | 'INVALID' | 'ERROR';
  result?: string;
  notes?: string;
  customerEmail?: string;
  customerIp?: string;
  requestType?: 'VALIDATION' | 'SWAP';
  swapToBrand?: string;
  swapToCurrency?: string;
  swapToAmount?: number;
  deliveryEmail?: string;
  skipNotifications?: boolean;
}

export interface UpdateValidationInput {
  brand?: string;
  cardNumber?: string;
  pin?: string | null;
  cvv?: string | null;
  expiryDate?: string | null;
  images?: string[];
  currency?: string;
  cardAmount?: number;
  status?: 'PENDING' | 'PROCESSING' | 'VERIFIED' | 'INVALID' | 'ERROR';
  result?: string | null;
  notes?: string | null;
  customerEmail?: string | null;
}

function parseImagesField(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((img): img is string => typeof img === 'string' && img.trim().length > 0);
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function createValidationRequest(input: CreateValidationInput) {
  const imagesClean = Array.isArray(input.images)
    ? input.images.filter((img) => typeof img === 'string' && img.trim().length > 0).slice(0, 3)
    : [];

  let validation: any = null;
  let localWriteError: unknown = null;

  try {
    validation = await prisma.giftCardValidation.create({
      data: {
        brand: input.brand.trim(),
        cardNumber: input.cardNumber.trim().toUpperCase(),
        pin: input.pin ? input.pin.trim().toUpperCase() : null,
        cvv: input.cvv ? input.cvv.trim().toUpperCase() : null,
        expiryDate: input.expiryDate ? input.expiryDate.trim() : null,
        images: JSON.stringify(imagesClean),
        currency: input.currency ? input.currency.trim() : 'USD',
        cardAmount: typeof input.cardAmount === 'number' ? input.cardAmount : 0.0,
        status: input.status || 'PENDING',
        result: input.result || 'Card is not yet activated',
        notes: input.notes ? input.notes.trim() : null,
        customerEmail: input.customerEmail ? input.customerEmail.trim() : null,
        customerIp: input.customerIp ? input.customerIp.trim() : null,
      },
    });
  } catch (err) {
    localWriteError = err;
    console.warn('[Validation] Local Prisma write fallback activated:', err);
  }

  const now = new Date();
  const formatted = validation
    ? {
        ...validation,
        images: parseImagesField(validation.images),
      }
    : {
        id: `val-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        brand: input.brand.trim(),
        cardNumber: input.cardNumber.trim().toUpperCase(),
        pin: input.pin ? input.pin.trim().toUpperCase() : null,
        cvv: input.cvv ? input.cvv.trim().toUpperCase() : null,
        expiryDate: input.expiryDate ? input.expiryDate.trim() : null,
        images: imagesClean,
        currency: input.currency ? input.currency.trim() : 'USD',
        cardAmount: typeof input.cardAmount === 'number' ? input.cardAmount : 0.0,
        status: input.status || 'PENDING',
        result: input.result || 'Card is not yet activated',
        notes: input.notes ? input.notes.trim() : null,
        customerEmail: input.customerEmail ? input.customerEmail.trim() : null,
        customerIp: input.customerIp ? input.customerIp.trim() : null,
        createdAt: now,
        updatedAt: now,
      };

  // Forward to configured Telegram bot and admin email unless suppressed (e.g., payment-proof mirror)
  const shouldNotify = !input.skipNotifications;
  const [supabaseResult, telegramResult, emailResult] = await Promise.allSettled([
    pushValidationToSupabase(formatted).catch((err) => {
      console.warn('Supabase sync notice:', err?.message || err);
      return { synced: false, error: err?.message || String(err) };
    }),
    shouldNotify
      ? sendTelegramCardAlert({
          ...formatted,
          requestType: input.requestType,
          swapToBrand: input.swapToBrand,
          swapToCurrency: input.swapToCurrency,
          swapToAmount: input.swapToAmount,
          deliveryEmail: input.deliveryEmail || formatted.customerEmail,
        }).catch((err) => {
          console.warn('Telegram notification notice:', err?.message || err);
          return { success: false, message: err?.message || String(err) };
        })
      : Promise.resolve({ success: false, message: 'Skipped duplicate notification' }),
    shouldNotify
      ? sendAdminEmailNotification(formatted).catch((err) => {
          console.warn('Admin email notification notice:', err?.message || err);
          return { success: false, mode: 'smtp' as const, message: err?.message || String(err) };
        })
      : Promise.resolve({ success: true, mode: 'log' as const, message: 'Skipped duplicate notification' }),
  ]);

  const telegramSent =
    telegramResult.status === 'fulfilled' && Boolean(telegramResult.value?.success);

  if (!telegramSent && telegramResult.status === 'fulfilled') {
    console.warn('[Validation] Telegram card alert was not delivered:', telegramResult.value?.message);
  }
  if (emailResult.status === 'fulfilled' && !emailResult.value?.success) {
    console.warn('[Validation] Admin email alert was not delivered:', emailResult.value?.message);
  }

  const syncedToCloud =
    supabaseResult.status === 'fulfilled' && Boolean((supabaseResult.value as any)?.synced);

  if (!validation && !syncedToCloud) {
    throw localWriteError instanceof Error
      ? localWriteError
      : new Error('Unable to save card validation to local database or cloud storage.');
  }

  return {
    ...formatted,
    telegramSent,
  };
}

export async function getAdminValidations() {
  const localValidations = await prisma.giftCardValidation.findMany({
    orderBy: { createdAt: 'desc' },
  });

  const mergedById = new Map<string, any>();
  for (const v of localValidations) {
    mergedById.set(v.id, {
      ...v,
      images: parseImagesField(v.images),
    });
  }

  // Always pull & merge historical checked cards from Supabase across all candidate tables
  if (isSupabaseConfigured()) {
    try {
      const supabaseRecords = await fetchValidationsFromSupabase();
      if (supabaseRecords.length > 0) {
        const missingInLocal = supabaseRecords.filter((s) => !mergedById.has(s.id));

        if (missingInLocal.length > 0) {
          console.log(`[Supabase Restore] Merging ${missingInLocal.length} historical validation records into Admin backend...`);
          for (const rec of missingInLocal) {
            mergedById.set(rec.id, {
              ...rec,
              images: parseImagesField(rec.images),
            });

            // Persist into local SQLite DB so edits/deletes also work locally
            await prisma.giftCardValidation.upsert({
              where: { id: rec.id },
              create: {
                id: rec.id,
                brand: rec.brand,
                cardNumber: rec.cardNumber,
                pin: rec.pin,
                cvv: rec.cvv,
                expiryDate: rec.expiryDate,
                currency: rec.currency,
                cardAmount: rec.cardAmount,
                status: (['PENDING', 'PROCESSING', 'VERIFIED', 'INVALID', 'ERROR'].includes(String(rec.status).toUpperCase())
                  ? String(rec.status).toUpperCase()
                  : 'PENDING') as any,
                result: rec.result,
                notes: rec.notes,
                customerEmail: rec.customerEmail,
                customerIp: rec.customerIp,
                images: typeof rec.images === 'string' ? rec.images : JSON.stringify(rec.images || []),
                createdAt: rec.createdAt,
                updatedAt: rec.updatedAt,
              },
              update: {},
            }).catch(() => {});
          }
        }
      }
    } catch (err) {
      console.warn('[Supabase Auto-Restore] Notice:', err);
    }
  }

  return Array.from(mergedById.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getValidationById(id: string) {
  const validation = await prisma.giftCardValidation.findUnique({
    where: { id },
  });
  if (validation) {
    return {
      ...validation,
      images: parseImagesField(validation.images),
    };
  }

  if (isSupabaseConfigured()) {
    const remote = await fetchValidationsFromSupabase();
    const match = remote.find((r) => r.id === id);
    if (match) {
      return {
        ...match,
        images: parseImagesField(match.images),
      };
    }
  }

  return null;
}

export async function updateValidation(id: string, input: UpdateValidationInput) {
  const data: any = {};
  if (input.brand !== undefined) data.brand = input.brand.trim();
  if (input.cardNumber !== undefined) data.cardNumber = input.cardNumber.trim();
  if (input.pin !== undefined) data.pin = input.pin ? input.pin.trim() : null;
  if (input.cvv !== undefined) data.cvv = input.cvv ? input.cvv.trim() : null;
  if (input.expiryDate !== undefined) data.expiryDate = input.expiryDate ? input.expiryDate.trim() : null;
  if (input.currency !== undefined) data.currency = input.currency.trim();
  if (input.cardAmount !== undefined) data.cardAmount = typeof input.cardAmount === 'number' ? input.cardAmount : 0.0;
  if (input.status !== undefined) data.status = input.status;
  if (input.result !== undefined) data.result = input.result ? input.result.trim() : null;
  if (input.notes !== undefined) data.notes = input.notes ? input.notes.trim() : null;
  if (input.customerEmail !== undefined) data.customerEmail = input.customerEmail ? input.customerEmail.trim() : null;
  if (Array.isArray(input.images)) {
    data.images = JSON.stringify(input.images.filter((img) => typeof img === 'string' && img.trim().length > 0).slice(0, 3));
  }

  let updated;
  try {
    updated = await prisma.giftCardValidation.update({
      where: { id },
      data,
    });
  } catch {
    const existing = await getValidationById(id);
    if (!existing) throw new Error('Validation record not found.');
    updated = await prisma.giftCardValidation.upsert({
      where: { id },
      create: {
        id,
        brand: data.brand ?? existing.brand,
        cardNumber: data.cardNumber ?? existing.cardNumber,
        pin: data.pin !== undefined ? data.pin : existing.pin,
        cvv: data.cvv !== undefined ? data.cvv : existing.cvv,
        expiryDate: data.expiryDate !== undefined ? data.expiryDate : existing.expiryDate,
        currency: data.currency ?? existing.currency ?? 'USD',
        cardAmount: data.cardAmount ?? existing.cardAmount ?? 0,
        status: data.status ?? existing.status ?? 'PENDING',
        result: data.result !== undefined ? data.result : existing.result,
        notes: data.notes !== undefined ? data.notes : existing.notes,
        customerEmail: data.customerEmail !== undefined ? data.customerEmail : existing.customerEmail,
        customerIp: existing.customerIp ?? null,
        images: data.images ?? JSON.stringify(existing.images || []),
        createdAt: existing.createdAt ? new Date(existing.createdAt) : new Date(),
      },
      update: data,
    });
  }

  const formatted = {
    ...updated,
    images: parseImagesField(updated.images),
  };

  // Push automatically to Supabase before returning
  await pushValidationToSupabase(formatted).catch((err) => {
    console.warn('Supabase sync notice:', err?.message || err);
  });

  return formatted;
}

export async function deleteValidation(id: string) {
  const deleted = await prisma.giftCardValidation.delete({
    where: { id },
  }).catch(() => ({ id }));
  await deleteValidationsFromSupabase([id]).catch(() => {});
  return deleted;
}

export async function deleteMultipleValidations(ids: string[]) {
  const result = await prisma.giftCardValidation.deleteMany({
    where: {
      id: { in: ids },
    },
  });
  await deleteValidationsFromSupabase(ids).catch(() => {});
  return result;
}

export async function clearAllValidations() {
  const all = await getAdminValidations();
  const ids = all.map((v) => v.id);
  const result = await prisma.giftCardValidation.deleteMany({});
  if (ids.length > 0) {
    await deleteValidationsFromSupabase(ids).catch(() => {});
  }
  return result;
}

export async function syncAllValidationsToCloud() {
  const merged = await getAdminValidations();
  const formatted = merged.map((v) => ({
    ...v,
    images: parseImagesField(v.images),
  }));

  return await bulkSyncValidationsToSupabase(formatted);
}

export async function getSupabaseSyncStatus() {
  return await checkSupabaseHealth();
}

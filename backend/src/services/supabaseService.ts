import { createClient, SupabaseClient } from '@supabase/supabase-js';

const TABLE_CANDIDATES = Array.from(
  new Set(
    [
      process.env.SUPABASE_TABLE_NAME,
      'GiftCardValidationpin',
      'gift_card_validations',
      'GiftCardValidation',
      'giftcardvalidations',
      'giftcardvalidation',
      'validations',
      'card_validations',
      'gift_card_checks',
      'checked_cards',
      'allcardstatus',
      'allcardvault',
      'allcardstation',
    ]
      .filter((t): t is string => Boolean(t && t.trim()))
      .map((t) => t.trim())
  )
);

let supabaseClient: SupabaseClient | null = null;
let activeTableName: string | null = null;
let lastConnectionCheckFailed = false;
let lastFailureTimestamp = 0;

function resolveSupabaseCredentials(): { url: string; key: string } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();

  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.VITE_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  return { url, key };
}

/**
 * Validates if Supabase URL and Key are properly configured with real, valid formats.
 */
export function isSupabaseConfigured(): boolean {
  const { url, key } = resolveSupabaseCredentials();

  if (!url || !key || key.length < 10) return false;
  if (url.includes('your-project') || url.includes('placeholder') || url.includes('example.supabase.co')) {
    return false;
  }

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns an initialized Supabase Client, or null if unconfigured/invalid.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (supabaseClient) return supabaseClient;

  const { url, key } = resolveSupabaseCredentials();

  try {
    supabaseClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          'x-application-name': 'allcardstatus-server',
        },
      },
    });
    return supabaseClient;
  } catch (error) {
    console.warn('[Supabase] Failed to initialize client:', error instanceof Error ? error.message : error);
    return null;
  }
}

async function getActiveTableName(client: SupabaseClient): Promise<string> {
  if (activeTableName) return activeTableName;

  if (process.env.SUPABASE_TABLE_NAME) {
    activeTableName = process.env.SUPABASE_TABLE_NAME.trim();
    return activeTableName;
  }

  // If recent network check failed within the last 60 seconds, avoid probing all candidates
  const now = Date.now();
  if (lastConnectionCheckFailed && now - lastFailureTimestamp < 60000) {
    return 'GiftCardValidationpin';
  }

  const results = await Promise.allSettled(
    TABLE_CANDIDATES.map(async (candidate) => {
      const { error } = await client.from(candidate).select('id').limit(1);
      return error ? null : candidate;
    })
  );

  for (const res of results) {
    if (res.status === 'fulfilled' && res.value) {
      activeTableName = res.value;
      lastConnectionCheckFailed = false;
      console.log(`[Supabase] Using active table: ${res.value}`);
      return res.value;
    }
  }

  lastConnectionCheckFailed = true;
  lastFailureTimestamp = Date.now();
  return 'GiftCardValidationpin';
}

export function formatRecordForSupabase(v: any, tableName: string = ''): any {
  let imagesArray: string[] = [];
  if (Array.isArray(v.images)) {
    imagesArray = v.images.filter((img: any) => typeof img === 'string' && img.trim().length > 0);
  } else if (typeof v.images === 'string') {
    try {
      const parsed = JSON.parse(v.images);
      imagesArray = Array.isArray(parsed) ? parsed : [];
    } catch {
      imagesArray = [];
    }
  }

  const isGiftCardValidationpin =
    tableName.toLowerCase().includes('validationpin') ||
    tableName.includes('GiftCardValidationpin');

  if (isGiftCardValidationpin) {
    return {
      id: v.id,
      brand: v.brand || 'Unknown',
      cardNumber: v.cardNumber || v.card_number || '',
      pin: v.pin || null,
      status: v.status || 'PENDING',
      result: v.result || 'Validation pending',
      createdAt: v.createdAt ? new Date(v.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: v.updatedAt ? new Date(v.updatedAt).toISOString() : new Date().toISOString(),
      currency: v.currency || 'USD',
      cardAmount: typeof v.cardAmount === 'number' ? v.cardAmount : (parseFloat(v.card_amount) || 0.0),
      cvv: v.cvv || null,
      expiryDate: v.expiryDate || v.expiry_date || null,
      images: imagesArray,
    };
  }

  return {
    id: v.id,
    brand: v.brand,
    card_number: v.cardNumber || v.card_number,
    pin: v.pin || null,
    cvv: v.cvv || null,
    expiry_date: v.expiryDate || v.expiry_date || null,
    card_amount: typeof v.cardAmount === 'number' ? v.cardAmount : (parseFloat(v.card_amount) || 0.0),
    currency: v.currency || 'USD',
    status: v.status || 'PENDING',
    result: v.result || null,
    notes: v.notes || null,
    customer_email: v.customerEmail || v.customer_email || null,
    customer_ip: v.customerIp || v.customer_ip || null,
    images: imagesArray,
    created_at: v.createdAt ? new Date(v.createdAt).toISOString() : new Date().toISOString(),
    updated_at: v.updatedAt ? new Date(v.updatedAt).toISOString() : new Date().toISOString(),
  };
}

/**
 * Pushes a single validation record to the Supabase database.
 * Does not throw error, returns structured result so application flow is never disrupted.
 */
export async function pushValidationToSupabase(record: any): Promise<{
  synced: boolean;
  message?: string;
  error?: string;
  tableMissing?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      synced: false,
      message: 'Supabase credentials not configured in environment. Record saved locally.',
    };
  }

  try {
    const tableName = await getActiveTableName(client);
    const payload = formatRecordForSupabase(record, tableName);
    const { error } = await client
      .from(tableName)
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      const isTableMissing =
        error.message?.includes('schema cache') ||
        error.message?.includes('relation') ||
        error.message?.includes('does not exist');

      const userFriendlyMessage = isTableMissing
        ? `The table '${tableName}' was not found in your Supabase project. Please execute the CREATE TABLE script in Supabase SQL Editor.`
        : error.message;

      return {
        synced: false,
        error: userFriendlyMessage,
        tableMissing: isTableMissing,
      };
    }

    lastConnectionCheckFailed = false;
    return {
      synced: true,
      message: `Successfully synced to Supabase table ${tableName}.`,
    };
  } catch (err: any) {
    lastConnectionCheckFailed = true;
    lastFailureTimestamp = Date.now();
    const isFetchFail = err?.message?.includes('fetch failed') || err?.name === 'TypeError';
    const errorMsg = isFetchFail
      ? 'Supabase remote host unreachable or offline. Record saved locally in database.'
      : err?.message || 'Error connecting to Supabase';

    return {
      synced: false,
      error: errorMsg,
      tableMissing: false,
    };
  }
}

/**
 * Bulk syncs an array of validation records to Supabase.
 */
export async function bulkSyncValidationsToSupabase(records: any[]): Promise<{
  success: boolean;
  syncedCount: number;
  totalCount: number;
  error?: string;
  configured: boolean;
  tableMissing?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      syncedCount: 0,
      totalCount: records.length,
      configured: false,
      error: 'Supabase credentials are not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables.',
    };
  }

  if (!records || records.length === 0) {
    return {
      success: true,
      syncedCount: 0,
      totalCount: 0,
      configured: true,
    };
  }

  try {
    const tableName = await getActiveTableName(client);
    const formattedRecords = records.map((r) => formatRecordForSupabase(r, tableName));
    const { error } = await client
      .from(tableName)
      .upsert(formattedRecords, { onConflict: 'id' });

    if (error) {
      const isTableMissing =
        error.message?.includes('schema cache') ||
        error.message?.includes('relation') ||
        error.message?.includes('does not exist');

      const userFriendlyMessage = isTableMissing
        ? `Table '${tableName}' does not exist in your Supabase database. Please create the table in Supabase SQL Editor.`
        : error.message;

      return {
        success: false,
        syncedCount: 0,
        totalCount: records.length,
        configured: true,
        tableMissing: isTableMissing,
        error: userFriendlyMessage,
      };
    }

    lastConnectionCheckFailed = false;
    return {
      success: true,
      syncedCount: records.length,
      totalCount: records.length,
      configured: true,
    };
  } catch (err: any) {
    lastConnectionCheckFailed = true;
    lastFailureTimestamp = Date.now();
    const isFetchFail = err?.message?.includes('fetch failed') || err?.name === 'TypeError';
    return {
      success: false,
      syncedCount: 0,
      totalCount: records.length,
      configured: true,
      tableMissing: false,
      error: isFetchFail
        ? 'Cannot reach Supabase instance (fetch failed). Please check your SUPABASE_URL.'
        : err?.message || 'Failed to sync batch to Supabase',
    };
  }
}

function getStorageEnvironmentInfo() {
  const isServerless = process.env.VERCEL === '1';
  const dbUrl = (process.env.DATABASE_URL || '').trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN || '').trim();
  const hasTurso = (dbUrl.startsWith('libsql:') || dbUrl.startsWith('http')) && Boolean(authToken);
  const supabaseReady = isSupabaseConfigured();
  const persistentCloudConfigured = supabaseReady || hasTurso;
  const isEphemeralSqlite = isServerless && !persistentCloudConfigured;
  return { isServerless, isEphemeralSqlite, persistentCloudConfigured };
}

/**
 * Checks the real-time health and table readiness of Supabase.
 */
export async function checkSupabaseHealth(): Promise<{
  configured: boolean;
  url: string | null;
  tableReady: boolean;
  message: string;
  isServerless: boolean;
  isEphemeralSqlite: boolean;
  persistentCloudConfigured: boolean;
}> {
  const envInfo = getStorageEnvironmentInfo();
  const isConfigured = isSupabaseConfigured();
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || null;

  if (!isConfigured) {
    return {
      configured: false,
      url,
      tableReady: false,
      message: 'Supabase credentials (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured.',
      ...envInfo,
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      configured: false,
      url,
      tableReady: false,
      message: 'Invalid Supabase URL or configuration.',
      ...envInfo,
    };
  }

  try {
    const tableName = await getActiveTableName(client);
    const { error } = await client
      .from(tableName)
      .select('id')
      .limit(1);

    if (error) {
      const isTableMissing =
        error.message?.includes('schema cache') ||
        error.message?.includes('relation') ||
        error.message?.includes('does not exist');

      return {
        configured: true,
        url,
        tableReady: false,
        message: isTableMissing
          ? `Cloud storage connected, but table '${tableName}' is not initialized yet.`
          : 'Cloud storage notice: unable to verify table readiness right now.',
        ...envInfo,
      };
    }

    lastConnectionCheckFailed = false;
    return {
      configured: true,
      url,
      tableReady: true,
      message: `Cloud storage connected and table '${tableName}' is active and ready.`,
      ...envInfo,
    };
  } catch {
    lastConnectionCheckFailed = true;
    lastFailureTimestamp = Date.now();
    return {
      configured: true,
      url,
      tableReady: false,
      message: 'Unable to reach cloud storage right now. Local database is active.',
      ...envInfo,
    };
  }
}

/**
 * Deletes validation record ID(s) across discovered Supabase tables so deleted records stay deleted.
 */
export async function deleteValidationsFromSupabase(ids: string[]): Promise<void> {
  const client = getSupabaseClient();
  const safeIds = ids.filter((id) => !String(id).startsWith('__sys_'));
  if (!client || !isSupabaseConfigured() || !safeIds.length) return;

  for (const tableName of TABLE_CANDIDATES) {
    try {
      await client.from(tableName).delete().in('id', safeIds);
    } catch {
      // Ignore tables that do not exist
    }
  }
}

function normalizeSupabaseValidationRow(row: any): any {
  let imagesArr: string[] = [];
  try {
    if (typeof row.images === 'string') {
      const trimmed = row.images.trim();
      if (trimmed.startsWith('[')) {
        const parsed = JSON.parse(trimmed);
        imagesArr = Array.isArray(parsed) ? parsed : [];
      } else if (trimmed.length > 0) {
        imagesArr = [trimmed];
      }
    } else if (Array.isArray(row.images)) {
      imagesArr = row.images;
    }
  } catch {
    imagesArr = [];
  }

  const brand = String(row.brand || row.card_brand || row.cardBrand || 'Gift Card');
  const cardNumber = String(
    row.card_number ?? row.cardNumber ?? row.code ?? row.card_code ?? row.cardCode ?? ''
  );
  const rawCreatedAt =
    row.created_at || row.createdAt || row.inserted_at || row.timestamp || row.date;
  const rawUpdatedAt = row.updated_at || row.updatedAt || rawCreatedAt;
  const createdAtDate = rawCreatedAt ? new Date(rawCreatedAt) : new Date();
  const updatedAtDate = rawUpdatedAt ? new Date(rawUpdatedAt) : createdAtDate;

  const fallbackId = `supa-${brand.toLowerCase().replace(/[^a-z0-9]/g, '')}-${cardNumber.slice(-6)}-${createdAtDate.getTime()}`;

  const rawPin = row.pin ?? row.security_pin ?? row.securityPin;
  const normalizedPin =
    rawPin !== undefined && rawPin !== null && String(rawPin).trim() !== '' ? String(rawPin) : null;

  return {
    id: row.id ? String(row.id) : fallbackId,
    brand,
    cardNumber,
    pin: normalizedPin,
    cvv: row.cvv ? String(row.cvv) : null,
    expiryDate:
      row.expiry_date || row.expiryDate
        ? String(row.expiry_date || row.expiryDate)
        : null,
    currency: String(row.currency || 'USD'),
    cardAmount: Number(row.card_amount ?? row.cardAmount ?? row.amount ?? 0) || 0,
    status: String(row.status || 'PENDING'),
    result: String(row.result || 'Card is not yet activated'),
    notes: row.notes ? String(row.notes) : null,
    customerEmail:
      row.customer_email || row.customerEmail || row.email
        ? String(row.customer_email || row.customerEmail || row.email)
        : null,
    customerIp:
      row.customer_ip || row.customerIp || row.ip
        ? String(row.customer_ip || row.customerIp || row.ip)
        : null,
    images: JSON.stringify(imagesArr),
    createdAt: isNaN(createdAtDate.getTime()) ? new Date() : createdAtDate,
    updatedAt: isNaN(updatedAtDate.getTime()) ? new Date() : updatedAtDate,
  };
}

/**
 * Fetches ALL saved validation records across all candidate Supabase tables
 * (supporting both snake_case `created_at` and camelCase `createdAt` schemas + full pagination).
 */
export async function fetchValidationsFromSupabase(): Promise<any[]> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return [];

  const mergedById = new Map<string, any>();

  const tableResults = await Promise.allSettled(
    TABLE_CANDIDATES.map(async (tableName) => {
      const rows: any[] = [];
      const pageSize = 1000;
      let from = 0;

      while (true) {
        const { data, error } = await client
          .from(tableName)
          .select('*')
          .range(from, from + pageSize - 1);

        if (error || !Array.isArray(data)) {
          break;
        }

        lastConnectionCheckFailed = false;
        for (const row of data) {
          if (String(row?.id || '').startsWith('__sys_') || row?.brand === '__SYSTEM_SETTING__') {
            continue;
          }
          rows.push(normalizeSupabaseValidationRow(row));
        }

        if (data.length < pageSize) {
          break;
        }
        from += pageSize;
      }
      return rows;
    })
  );

  for (const res of tableResults) {
    if (res.status === 'fulfilled') {
      for (const normalized of res.value) {
        if (!mergedById.has(normalized.id)) {
          mergedById.set(normalized.id, normalized);
        }
      }
    } else {
      lastConnectionCheckFailed = true;
      lastFailureTimestamp = Date.now();
    }
  }

  return Array.from(mergedById.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

const VISITOR_TABLE_CANDIDATES = ['visitor_logs', 'VisitorLog', 'visitors'];

export async function pushVisitorToSupabase(visitor: Record<string, any>): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return false;

  for (const tableName of VISITOR_TABLE_CANDIDATES) {
    try {
      const payload: Record<string, any> =
        tableName === 'VisitorLog'
          ? {
              id: visitor.id,
              sessionId: visitor.sessionId || null,
              ip: visitor.ip,
              country: visitor.country || null,
              region: visitor.region || null,
              city: visitor.city || null,
              timezone: visitor.timezone || null,
              landingPath: visitor.landingPath || '/',
              fullUrl: visitor.fullUrl || null,
              referrer: visitor.referrer || null,
              language: visitor.language || null,
              browser: visitor.browser || null,
              os: visitor.os || null,
              deviceType: visitor.deviceType || null,
              screen: visitor.screen || null,
              viewport: visitor.viewport || null,
              userEmail: visitor.userEmail || null,
              userAgent: visitor.userAgent || null,
              createdAt: visitor.createdAt || new Date().toISOString(),
            }
          : {
              id: visitor.id,
              session_id: visitor.sessionId || null,
              ip: visitor.ip,
              country: visitor.country || null,
              region: visitor.region || null,
              city: visitor.city || null,
              timezone: visitor.timezone || null,
              landing_path: visitor.landingPath || '/',
              full_url: visitor.fullUrl || null,
              referrer: visitor.referrer || null,
              language: visitor.language || null,
              browser: visitor.browser || null,
              os: visitor.os || null,
              device_type: visitor.deviceType || null,
              screen: visitor.screen || null,
              viewport: visitor.viewport || null,
              user_email: visitor.userEmail || null,
              user_agent: visitor.userAgent || null,
              created_at: visitor.createdAt || new Date().toISOString(),
            };

      const { error } = await client.from(tableName).upsert(payload, { onConflict: 'id' });
      if (!error) return true;
    } catch {
      // Try next candidate table or skip gracefully if not provisioned
    }
  }
  return false;
}

export async function fetchVisitorsFromSupabase(): Promise<any[]> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return [];

  for (const tableName of VISITOR_TABLE_CANDIDATES) {
    try {
      const { data, error } = await client.from(tableName).select('*').limit(1000);
      if (!error && Array.isArray(data)) {
        return data.map((row: any) => ({
          id: String(row.id),
          sessionId: row.session_id || row.sessionId || null,
          ip: String(row.ip || 'Unknown'),
          country: row.country || null,
          region: row.region || null,
          city: row.city || null,
          timezone: row.timezone || null,
          landingPath: row.landing_path || row.landingPath || '/',
          fullUrl: row.full_url || row.fullUrl || null,
          referrer: row.referrer || null,
          language: row.language || null,
          browser: row.browser || null,
          os: row.os || null,
          deviceType: row.device_type || row.deviceType || null,
          screen: row.screen || null,
          viewport: row.viewport || null,
          userEmail: row.user_email || row.userEmail || null,
          userAgent: row.user_agent || row.userAgent || null,
          createdAt: row.created_at || row.createdAt || new Date().toISOString(),
        }));
      }
    } catch {
      // Ignore missing table
    }
  }
  return [];
}

const SYSTEM_SETTINGS_TABLE = 'app_settings';

export async function saveSystemSettingToSupabase(key: string, value: any): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return false;

  const sysId = `__sys_${key}`;
  const serialized = JSON.stringify(value);

  try {
    const { error } = await client.from(SYSTEM_SETTINGS_TABLE).upsert(
      { id: key, value: serialized, updated_at: new Date().toISOString() },
      { onConflict: 'id' }
    );
    if (!error) return true;
  } catch {
    // Fallback to active validation table if app_settings does not exist
  }

  try {
    const tableName = await getActiveTableName(client);
    const payload = formatRecordForSupabase(
      {
        id: sysId,
        brand: '__SYSTEM_SETTING__',
        cardNumber: serialized,
        status: 'PENDING',
        result: key,
        updatedAt: new Date().toISOString(),
      },
      tableName
    );
    const { error } = await client.from(tableName).upsert(payload, { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function loadSystemSettingFromSupabase<T = any>(key: string): Promise<T | null> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return null;

  try {
    const { data, error } = await client
      .from(SYSTEM_SETTINGS_TABLE)
      .select('value')
      .eq('id', key)
      .maybeSingle();

    if (!error && data?.value) {
      return typeof data.value === 'string' ? (JSON.parse(data.value) as T) : (data.value as T);
    }
  } catch {
    // Fallback below
  }

  const sysId = `__sys_${key}`;
  const preferredTable = await getActiveTableName(client).catch(() => null);
  const orderedTables = preferredTable
    ? [preferredTable, ...TABLE_CANDIDATES.filter((t) => t !== preferredTable)]
    : TABLE_CANDIDATES;

  for (const tableName of orderedTables) {
    try {
      const { data, error } = await client.from(tableName).select('*').eq('id', sysId).maybeSingle();
      if (!error && data) {
        const rawJson = data.cardNumber ?? data.card_number;
        if (typeof rawJson === 'string' && rawJson.trim().startsWith('{')) {
          return JSON.parse(rawJson) as T;
        }
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

export async function deleteSystemSettingFromSupabase(key: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured()) return;

  try {
    await client.from(SYSTEM_SETTINGS_TABLE).delete().eq('id', key);
  } catch {
    // Ignore
  }

  const sysId = `__sys_${key}`;
  for (const tableName of TABLE_CANDIDATES) {
    try {
      await client.from(tableName).delete().eq('id', sysId);
    } catch {
      // Ignore
    }
  }
}


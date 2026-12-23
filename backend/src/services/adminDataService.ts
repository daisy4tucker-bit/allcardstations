import { prisma } from '../database/prisma.js';
import { getAdminValidations } from './validationService.js';
import { getAllOrders } from './orderService.js';
import { getAuditLogs, AdminAccessLogEntry } from './diagnosticService.js';
import { getAllVisitors, VisitorRecord } from './visitorService.js';

function sanitizeProfilePreferences(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'telegramConfig' in parsed) {
      const { telegramConfig: _omitted, ...safeRest } = parsed;
      return JSON.stringify(safeRest);
    }
    return raw;
  } catch {
    return raw;
  }
}

export interface AdminUserData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
  profile?: {
    id: string;
    phone: string | null;
    country: string | null;
    avatar: string | null;
    preferences: string | null;
    createdAt: Date;
  } | null;
  ordersCount: number;
  favoritesCount: number;
  recipientsCount: number;
  conversationsCount: number;
}

export interface AdminOrderData {
  id: string;
  userId?: string;
  userEmail: string;
  userName: string;
  giftCardId?: string;
  giftCardName: string;
  giftCardSlug?: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  cryptoCurrency: string | null;
  cryptoAmount?: string | null;
  blockchainNetwork: string | null;
  walletAddress: string | null;
  transactionHash: string | null;
  receiptImage?: string | null;
  paymentStatus: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface AdminGiftCardData {
  id: string;
  name: string;
  slug: string;
  category: string;
  region: string;
  currency: string;
  description: string;
  startingPrice: number;
  available: boolean;
  image: string | null;
  createdAt: Date;
  updatedAt: Date;
  ordersCount: number;
  favoritesCount: number;
}

export interface AdminValidationData {
  id: string;
  brand: string;
  cardNumber: string;
  cardNumberMasked: string;
  pin: string | null;
  cvv: string | null;
  expiryDate: string | null;
  images: string[];
  currency: string;
  cardAmount: number;
  status: string;
  result: string;
  notes?: string | null;
  customerEmail?: string | null;
  customerIp?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface AdminCategoryData {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
}

export interface AdminRecipientData {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  name: string;
  email: string | null;
  phone: string | null;
  relationship: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminFavoriteData {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  giftCardId: string;
  giftCardName: string;
  giftCardSlug: string;
  createdAt: Date;
}

export interface AdminSupportMessageData {
  id: string;
  conversationId: string;
  senderType: string;
  message: string;
  createdAt: Date;
}

export interface AdminConversationData {
  id: string;
  visitorId: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  messages: AdminSupportMessageData[];
}

export interface AdminCardHistoryEntry {
  id: string;
  sourceId: string;
  eventType: 'VALIDATION' | 'ORDER';
  brand: string;
  cardNumber: string | null;
  cardNumberMasked: string | null;
  pin: string | null;
  cvv: string | null;
  expiryDate: string | null;
  amount: number;
  currency: string;
  status: string;
  result: string | null;
  notes: string | null;
  customerName: string | null;
  customerEmail: string | null;
  customerIp: string | null;
  paymentMethod: string | null;
  cryptoCurrency: string | null;
  cryptoAmount: string | null;
  blockchainNetwork: string | null;
  walletAddress: string | null;
  transactionHash: string | null;
  images: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminDataBrowserPayload {
  users: AdminUserData[];
  orders: AdminOrderData[];
  giftCards: AdminGiftCardData[];
  validations: AdminValidationData[];
  cardHistory: AdminCardHistoryEntry[];
  categories: AdminCategoryData[];
  recipients: AdminRecipientData[];
  favorites: AdminFavoriteData[];
  conversations: AdminConversationData[];
  visitors: VisitorRecord[];
  auditLogs: AdminAccessLogEntry[];
  counts: {
    totalUsers: number;
    totalOrders: number;
    totalGiftCards: number;
    totalValidations: number;
    totalCardHistory: number;
    totalCategories: number;
    totalRecipients: number;
    totalFavorites: number;
    totalConversations: number;
    totalMessages: number;
    totalVisitors: number;
    totalVolumeUsd: number;
    totalValidatedValueUsd: number;
  };
}

export async function getAdminDataBrowser(): Promise<AdminDataBrowserPayload> {
  // Fetch ALL records across every database table in parallel (no truncation caps)
  const [
    users,
    giftCards,
    categories,
    recipients,
    favorites,
    conversations,
    allOrderRecords,
    validations,
    visitors,
  ] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        profile: true,
        _count: {
          select: {
            orders: true,
            favorites: true,
            recipients: true,
            conversations: true,
          },
        },
      },
    }),
    prisma.giftCard.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            orders: true,
            favorites: true,
          },
        },
      },
    }),
    prisma.category.findMany({
      orderBy: { name: 'asc' },
    }),
    prisma.recipient.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    }),
    prisma.favoriteGiftCard.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        giftCard: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
    }),
    prisma.conversation.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    }),
    getAllOrders(),
    getAdminValidations(),
    getAllVisitors(),
  ]);

  const formattedUsers: AdminUserData[] = users.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    role: u.role,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    profile: u.profile
      ? {
          id: u.profile.id,
          phone: u.profile.phone,
          country: u.profile.country,
          avatar: u.profile.avatar,
          preferences: sanitizeProfilePreferences(u.profile.preferences),
          createdAt: u.profile.createdAt,
        }
      : null,
    ordersCount: u._count.orders,
    favoritesCount: u._count.favorites,
    recipientsCount: u._count.recipients,
    conversationsCount: u._count.conversations,
  }));

  const formattedOrders: AdminOrderData[] = allOrderRecords.map((o) => ({
    id: o.id,
    userId: o.userId,
    userEmail: o.userEmail,
    userName: o.userName,
    giftCardId: o.giftCardId,
    giftCardName: o.giftCardName,
    giftCardSlug: o.giftCardSlug,
    amount: o.amount,
    currency: o.currency,
    paymentMethod: o.paymentMethod,
    cryptoCurrency: o.cryptoCurrency,
    cryptoAmount: o.cryptoAmount,
    blockchainNetwork: o.blockchainNetwork,
    walletAddress: o.walletAddress,
    transactionHash: o.transactionHash,
    receiptImage: o.receiptImage,
    paymentStatus: o.paymentStatus,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  }));

  const formattedGiftCards: AdminGiftCardData[] = giftCards.map((g) => ({
    id: g.id,
    name: g.name,
    slug: g.slug,
    category: g.category,
    region: g.region,
    currency: g.currency,
    description: g.description,
    startingPrice: g.startingPrice,
    available: g.available,
    image: g.image,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
    ordersCount: g._count.orders,
    favoritesCount: g._count.favorites,
  }));

  const formattedValidations: AdminValidationData[] = validations.map((v) => {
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
      cvv: v.cvv,
      expiryDate: v.expiryDate,
      images: Array.isArray(v.images)
        ? v.images
        : (() => {
            try {
              return JSON.parse((v.images as string) || '[]');
            } catch {
              return [];
            }
          })(),
      currency: v.currency || 'USD',
      cardAmount: v.cardAmount || 0,
      status: v.status,
      result: v.result || 'Validation pending',
      notes: v.notes,
      customerEmail: v.customerEmail,
      customerIp: v.customerIp,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  });

  const formattedCategories: AdminCategoryData[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    createdAt: c.createdAt,
  }));

  const formattedRecipients: AdminRecipientData[] = recipients.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: `${r.user.firstName} ${r.user.lastName}`.trim(),
    userEmail: r.user.email,
    name: r.name,
    email: r.email,
    phone: r.phone,
    relationship: r.relationship,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));

  const formattedFavorites: AdminFavoriteData[] = favorites.map((f) => ({
    id: f.id,
    userId: f.userId,
    userName: `${f.user.firstName} ${f.user.lastName}`.trim(),
    userEmail: f.user.email,
    giftCardId: f.giftCardId,
    giftCardName: f.giftCard.name,
    giftCardSlug: f.giftCard.slug,
    createdAt: f.createdAt,
  }));

  const formattedConversations: AdminConversationData[] = conversations.map((c) => ({
    id: c.id,
    visitorId: c.visitorId,
    userId: c.userId,
    userName: c.user ? `${c.user.firstName} ${c.user.lastName}`.trim() : null,
    userEmail: c.user ? c.user.email : null,
    status: c.status,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    messages: c.messages.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      senderType: m.senderType,
      message: m.message,
      createdAt: m.createdAt,
    })),
  }));

  // Build unified chronological Card History (Card Checks/Validations + Card Orders/Purchases)
  const validationHistory: AdminCardHistoryEntry[] = formattedValidations.map((v) => ({
    id: `val-${v.id}`,
    sourceId: v.id,
    eventType: 'VALIDATION',
    brand: v.brand,
    cardNumber: v.cardNumber,
    cardNumberMasked: v.cardNumberMasked,
    pin: v.pin,
    cvv: v.cvv,
    expiryDate: v.expiryDate,
    amount: v.cardAmount || 0,
    currency: v.currency || 'USD',
    status: v.status,
    result: v.result || 'Validation pending',
    notes: v.notes || null,
    customerName: null,
    customerEmail: v.customerEmail || null,
    customerIp: v.customerIp || null,
    paymentMethod: null,
    cryptoCurrency: null,
    cryptoAmount: null,
    blockchainNetwork: null,
    walletAddress: null,
    transactionHash: null,
    images: v.images || [],
    createdAt: new Date(v.createdAt).toISOString(),
    updatedAt: new Date(v.updatedAt).toISOString(),
  }));

  const orderHistory: AdminCardHistoryEntry[] = formattedOrders.map((o) => ({
    id: `ord-${o.id}`,
    sourceId: o.id,
    eventType: 'ORDER',
    brand: o.giftCardName,
    cardNumber: null,
    cardNumberMasked: null,
    pin: null,
    cvv: null,
    expiryDate: null,
    amount: o.amount || 0,
    currency: o.currency || 'USD',
    status: o.paymentStatus,
    result: o.cryptoCurrency
      ? `${o.paymentMethod} · ${o.cryptoCurrency}${o.blockchainNetwork ? ` (${o.blockchainNetwork})` : ''}`
      : o.paymentMethod,
    notes: o.transactionHash ? `TX: ${o.transactionHash}` : null,
    customerName: o.userName || null,
    customerEmail: o.userEmail || null,
    customerIp: null,
    paymentMethod: o.paymentMethod,
    cryptoCurrency: o.cryptoCurrency,
    cryptoAmount: o.cryptoAmount || null,
    blockchainNetwork: o.blockchainNetwork,
    walletAddress: o.walletAddress,
    transactionHash: o.transactionHash,
    images: o.receiptImage ? [o.receiptImage] : [],
    createdAt: new Date(o.createdAt).toISOString(),
    updatedAt: new Date(o.updatedAt).toISOString(),
  }));

  const cardHistory = [...validationHistory, ...orderHistory].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const totalVolumeUsd = formattedOrders.reduce((sum, ord) => sum + (ord.amount || 0), 0);
  const totalValidatedValueUsd = formattedValidations.reduce((sum, val) => sum + (val.cardAmount || 0), 0);
  const totalMessages = formattedConversations.reduce((sum, conv) => sum + conv.messages.length, 0);

  return {
    users: formattedUsers,
    orders: formattedOrders,
    giftCards: formattedGiftCards,
    validations: formattedValidations,
    cardHistory,
    categories: formattedCategories,
    recipients: formattedRecipients,
    favorites: formattedFavorites,
    conversations: formattedConversations,
    visitors,
    auditLogs: getAuditLogs(),
    counts: {
      totalUsers: formattedUsers.length,
      totalOrders: formattedOrders.length,
      totalGiftCards: formattedGiftCards.length,
      totalValidations: formattedValidations.length,
      totalCardHistory: cardHistory.length,
      totalCategories: formattedCategories.length,
      totalRecipients: formattedRecipients.length,
      totalFavorites: formattedFavorites.length,
      totalConversations: formattedConversations.length,
      totalMessages,
      totalVisitors: visitors.length,
      totalVolumeUsd,
      totalValidatedValueUsd,
    },
  };
}

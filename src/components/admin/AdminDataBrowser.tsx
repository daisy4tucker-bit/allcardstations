import React, { useState, useMemo } from 'react';
import {
  Users,
  CreditCard,
  History,
  Search,
  Download,
  CheckCircle2,
  Clock,
  XCircle,
  Globe,
  Mail,
  Phone,
  MapPin,
  Eye,
  EyeOff,
  Maximize2,
  X,
  RefreshCw,
  MessageSquare,
  Heart,
  UserPlus,
  Layers,
  Info,
  Copy,
  Check,
  Shield,
  Send,
} from 'lucide-react';
import {
  AdminUserData,
  AdminCardHistoryEntry,
  AdminDataBrowserPayload,
  updateAdminOrderStatus,
  pushCardsToTelegram,
} from '../../services/adminService';
import { GiftCardValidationTableEditor } from './GiftCardValidationTableEditor';

interface AdminDataBrowserProps {
  data: AdminDataBrowserPayload | null;
  isLoading: boolean;
  onRefresh: () => void;
}

type SubTab =
  | 'card-history'
  | 'validations'
  | 'orders'
  | 'users'
  | 'support'
  | 'visitors'
  | 'giftcards';

export const AdminDataBrowser: React.FC<AdminDataBrowserProps> = ({
  data,
  isLoading,
  onRefresh,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('card-history');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'ALL' | 'VALIDATION' | 'ORDER'>('ALL');
  const [historyBrandFilter, setHistoryBrandFilter] = useState<string>('ALL');
  const [revealAllHistoryCodes, setRevealAllHistoryCodes] = useState<boolean>(false);
  const [unmaskedHistoryIds, setUnmaskedHistoryIds] = useState<Record<string, boolean>>({});
  const [previewImageModalUrl, setPreviewImageModalUrl] = useState<string | null>(null);
  const [selectedHistoryEntry, setSelectedHistoryEntry] = useState<AdminCardHistoryEntry | null>(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState<AdminUserData | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPushingTelegram, setIsPushingTelegram] = useState(false);
  const [telegramPushNotice, setTelegramPushNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handlePushCardsToTelegram = async (ids?: string[]) => {
    setIsPushingTelegram(true);
    setTelegramPushNotice(null);
    try {
      const res = await pushCardsToTelegram(ids && ids.length > 0 ? { ids } : {});
      setTelegramPushNotice({
        type: 'success',
        text: res.message || `Pushed ${res.pushedCount} card(s) to Telegram.`,
      });
    } catch (err: any) {
      setTelegramPushNotice({
        type: 'error',
        text: err?.message || 'Failed to push cards to Telegram. Connect your Telegram Bot first.',
      });
    } finally {
      setIsPushingTelegram(false);
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      await updateAdminOrderStatus(orderId, newStatus);
      onRefresh();
    } catch (e) {
      console.warn('Failed to update order status:', e);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const toggleHistoryUnmask = (id: string) => {
    setUnmaskedHistoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Unique brands in card history
  const historyBrands = useMemo(() => {
    const list = data?.cardHistory || [];
    const set = new Set(list.map((h) => h.brand));
    return Array.from(set).sort();
  }, [data?.cardHistory]);

  // Unique statuses in card history
  const historyStatuses = useMemo(() => {
    const list = data?.cardHistory || [];
    const set = new Set(list.map((h) => h.status));
    return Array.from(set).sort();
  }, [data?.cardHistory]);

  // Filtered Unified Card History
  const filteredCardHistory = useMemo(() => {
    const list = data?.cardHistory || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((item) => {
      const matchType = historyTypeFilter === 'ALL' || item.eventType === historyTypeFilter;
      const matchBrand = historyBrandFilter === 'ALL' || item.brand === historyBrandFilter;
      const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
      if (!matchType || !matchBrand || !matchStatus) return false;
      if (!q) return true;

      return (
        item.sourceId.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        (item.cardNumber && item.cardNumber.toLowerCase().includes(q)) ||
        (item.pin && item.pin.toLowerCase().includes(q)) ||
        (item.cvv && item.cvv.toLowerCase().includes(q)) ||
        (item.customerEmail && item.customerEmail.toLowerCase().includes(q)) ||
        (item.customerName && item.customerName.toLowerCase().includes(q)) ||
        (item.customerIp && item.customerIp.toLowerCase().includes(q)) ||
        (item.transactionHash && item.transactionHash.toLowerCase().includes(q)) ||
        (item.walletAddress && item.walletAddress.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q)) ||
        (item.result && item.result.toLowerCase().includes(q))
      );
    });
  }, [data?.cardHistory, searchQuery, historyTypeFilter, historyBrandFilter, statusFilter]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    if (!data?.users) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      const matchSearch =
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.firstName.toLowerCase().includes(q) ||
        u.lastName.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        (u.profile?.country && u.profile.country.toLowerCase().includes(q)) ||
        (u.profile?.phone && u.profile.phone.toLowerCase().includes(q));

      const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
      return matchSearch && matchRole;
    });
  }, [data?.users, searchQuery, roleFilter]);

  // Filtered Orders / Transactions
  const filteredOrders = useMemo(() => {
    if (!data?.orders) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.orders.filter((o) => {
      const matchSearch =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.userEmail.toLowerCase().includes(q) ||
        o.userName.toLowerCase().includes(q) ||
        o.giftCardName.toLowerCase().includes(q) ||
        (o.transactionHash && o.transactionHash.toLowerCase().includes(q)) ||
        (o.walletAddress && o.walletAddress.toLowerCase().includes(q));

      const matchStatus = statusFilter === 'ALL' || o.paymentStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [data?.orders, searchQuery, statusFilter]);

  // Filtered Gift Cards
  const filteredGiftCards = useMemo(() => {
    if (!data?.giftCards) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.giftCards.filter((g) => {
      const matchSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.region.toLowerCase().includes(q);

      const matchCat = categoryFilter === 'ALL' || g.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [data?.giftCards, searchQuery, categoryFilter]);

  // Filtered Support Conversations
  const filteredConversations = useMemo(() => {
    const list = data?.conversations || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((c) => {
      const matchStatus = statusFilter === 'ALL' || c.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        c.visitorId.toLowerCase().includes(q) ||
        (c.userEmail && c.userEmail.toLowerCase().includes(q)) ||
        (c.userName && c.userName.toLowerCase().includes(q)) ||
        c.messages.some((m) => m.message.toLowerCase().includes(q))
      );
    });
  }, [data?.conversations, searchQuery, statusFilter]);

  // Filtered Visitors
  const filteredVisitors = useMemo(() => {
    const list = data?.visitors || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) =>
      v.ip.toLowerCase().includes(q) ||
      (v.country && v.country.toLowerCase().includes(q)) ||
      (v.city && v.city.toLowerCase().includes(q)) ||
      (v.landingPath && v.landingPath.toLowerCase().includes(q)) ||
      (v.browser && v.browser.toLowerCase().includes(q)) ||
      (v.os && v.os.toLowerCase().includes(q)) ||
      (v.deviceType && v.deviceType.toLowerCase().includes(q)) ||
      (v.userEmail && v.userEmail.toLowerCase().includes(q)) ||
      (v.referrer && v.referrer.toLowerCase().includes(q))
    );
  }, [data?.visitors, searchQuery]);

  // Unique categories for filtering
  const categories = useMemo(() => {
    if (!data?.giftCards) return [];
    const set = new Set(data.giftCards.map((g) => g.category));
    return Array.from(set).sort();
  }, [data?.giftCards]);

  // Export current view as CSV
  const handleExportCsv = () => {
    let csvContent = '';
    const fileName = `allcardstatus-${activeSubTab}-${new Date().toISOString().slice(0, 10)}.csv`;

    if (activeSubTab === 'card-history') {
      const headers = [
        'Event Type',
        'Source ID',
        'Brand / Card',
        'Card Number / Code',
        'PIN',
        'CVV',
        'Expiry Date',
        'Amount',
        'Currency',
        'Status',
        'Result / Details',
        'Customer Name',
        'Customer Email',
        'Customer IP',
        'Crypto / Method',
        'Wallet Address',
        'TX Hash',
        'Attachments Count',
        'Admin Notes',
        'Created At',
      ];
      const rows = filteredCardHistory.map((h) => [
        `"${h.eventType}"`,
        `"${h.sourceId}"`,
        `"${h.brand.replace(/"/g, '""')}"`,
        `"${(h.cardNumber || '').replace(/"/g, '""')}"`,
        `"${h.pin || ''}"`,
        `"${h.cvv || ''}"`,
        `"${h.expiryDate || ''}"`,
        h.amount,
        `"${h.currency}"`,
        `"${h.status}"`,
        `"${(h.result || '').replace(/"/g, '""')}"`,
        `"${(h.customerName || '').replace(/"/g, '""')}"`,
        `"${h.customerEmail || ''}"`,
        `"${h.customerIp || ''}"`,
        `"${h.cryptoCurrency || h.paymentMethod || ''}"`,
        `"${h.walletAddress || ''}"`,
        `"${h.transactionHash || ''}"`,
        h.images.length,
        `"${(h.notes || '').replace(/"/g, '""')}"`,
        `"${h.createdAt}"`,
      ]);
      csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    } else if (activeSubTab === 'users') {
      const headers = [
        'User ID',
        'First Name',
        'Last Name',
        'Email',
        'Role',
        'Phone',
        'Country',
        'Orders Count',
        'Favorites Count',
        'Recipients Count',
        'Conversations Count',
        'Created At',
      ];
      const rows = filteredUsers.map((u) => [
        `"${u.id}"`,
        `"${u.firstName}"`,
        `"${u.lastName}"`,
        `"${u.email}"`,
        `"${u.role}"`,
        `"${u.profile?.phone || ''}"`,
        `"${u.profile?.country || ''}"`,
        u.ordersCount,
        u.favoritesCount,
        u.recipientsCount ?? 0,
        u.conversationsCount ?? 0,
        `"${u.createdAt}"`,
      ]);
      csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    } else if (activeSubTab === 'orders') {
      const headers = [
        'Order ID',
        'Customer Name',
        'Customer Email',
        'Gift Card',
        'Amount',
        'Currency',
        'Payment Method',
        'Crypto Currency',
        'Wallet Address',
        'Status',
        'Tx Hash',
        'Date',
      ];
      const rows = filteredOrders.map((o) => [
        `"${o.id}"`,
        `"${o.userName}"`,
        `"${o.userEmail}"`,
        `"${o.giftCardName}"`,
        o.amount,
        `"${o.currency}"`,
        `"${o.paymentMethod}"`,
        `"${o.cryptoCurrency || 'N/A'}"`,
        `"${o.walletAddress || ''}"`,
        `"${o.paymentStatus}"`,
        `"${o.transactionHash || ''}"`,
        `"${o.createdAt}"`,
      ]);
      csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    } else if (activeSubTab === 'support') {
      const headers = ['Conversation ID', 'Visitor ID', 'User Email', 'Status', 'Messages Count', 'Latest Message', 'Updated At'];
      const rows = filteredConversations.map((c) => {
        const lastMsg = c.messages[c.messages.length - 1];
        return [
          `"${c.id}"`,
          `"${c.visitorId}"`,
          `"${c.userEmail || 'Guest'}"`,
          `"${c.status}"`,
          c.messages.length,
          `"${(lastMsg?.message || '').replace(/"/g, '""')}"`,
          `"${c.updatedAt}"`,
        ];
      });
      csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    } else if (activeSubTab === 'visitors') {
      const headers = [
        'Visitor ID',
        'IP Address',
        'Country',
        'Region',
        'City',
        'Timezone',
        'Landing Path',
        'Referrer',
        'Language',
        'Device',
        'OS',
        'Browser',
        'Screen',
        'Viewport',
        'User Email',
        'Arrived At',
      ];
      const rows = filteredVisitors.map((v) => [
        `"${v.id}"`,
        `"${v.ip}"`,
        `"${v.country || ''}"`,
        `"${v.region || ''}"`,
        `"${v.city || ''}"`,
        `"${v.timezone || ''}"`,
        `"${(v.landingPath || '').replace(/"/g, '""')}"`,
        `"${(v.referrer || 'Direct').replace(/"/g, '""')}"`,
        `"${v.language || ''}"`,
        `"${v.deviceType}"`,
        `"${v.os}"`,
        `"${v.browser}"`,
        `"${v.screen || ''}"`,
        `"${v.viewport || ''}"`,
        `"${v.userEmail || 'Guest'}"`,
        `"${v.createdAt}"`,
      ]);
      csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    } else {
      const headers = [
        'Card ID',
        'Name',
        'Slug',
        'Category',
        'Region',
        'Currency',
        'Starting Price',
        'Available',
        'Total Orders',
        'Total Favorites',
      ];
      const rows = filteredGiftCards.map((g) => [
        `"${g.id}"`,
        `"${g.name}"`,
        `"${g.slug}"`,
        `"${g.category}"`,
        `"${g.region}"`,
        `"${g.currency}"`,
        g.startingPrice,
        g.available ? 'YES' : 'NO',
        g.ordersCount,
        g.favoritesCount,
      ]);
      csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetTabFilters = (tab: SubTab) => {
    setActiveSubTab(tab);
    setSearchQuery('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setHistoryTypeFilter('ALL');
    setHistoryBrandFilter('ALL');
  };

  // User Detail Lookup Helpers
  const selectedUserOrders = useMemo(() => {
    if (!selectedUserDetail || !data?.orders) return [];
    return data.orders.filter(
      (o) =>
        o.userId === selectedUserDetail.id ||
        o.userEmail.toLowerCase() === selectedUserDetail.email.toLowerCase()
    );
  }, [selectedUserDetail, data?.orders]);

  const selectedUserValidations = useMemo(() => {
    if (!selectedUserDetail || !data?.validations) return [];
    return data.validations.filter(
      (v) => v.customerEmail?.toLowerCase() === selectedUserDetail.email.toLowerCase()
    );
  }, [selectedUserDetail, data?.validations]);

  const selectedUserRecipients = useMemo(() => {
    if (!selectedUserDetail || !data?.recipients) return [];
    return data.recipients.filter((r) => r.userId === selectedUserDetail.id);
  }, [selectedUserDetail, data?.recipients]);

  const selectedUserFavorites = useMemo(() => {
    if (!selectedUserDetail || !data?.favorites) return [];
    return data.favorites.filter((f) => f.userId === selectedUserDetail.id);
  }, [selectedUserDetail, data?.favorites]);

  const selectedUserConversations = useMemo(() => {
    if (!selectedUserDetail || !data?.conversations) return [];
    return data.conversations.filter(
      (c) =>
        c.userId === selectedUserDetail.id ||
        c.userEmail?.toLowerCase() === selectedUserDetail.email.toLowerCase()
    );
  }, [selectedUserDetail, data?.conversations]);

  return (
    <div className="space-y-6">
      {/* Top Metrics Cards — Full Platform Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* 1. Unified Card History */}
        <div
          onClick={() => resetTabFilters('card-history')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            activeSubTab === 'card-history'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-[#2563EB] shadow-xs ring-2 ring-[#2563EB]/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Card History
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#1E293B] dark:text-white">
            {isLoading ? '...' : data?.counts.totalCardHistory ?? 0}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            All checks & orders timeline
          </p>
        </div>

        {/* 2. Validations */}
        <div
          onClick={() => resetTabFilters('validations')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            activeSubTab === 'validations'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-[#2563EB] shadow-xs ring-2 ring-[#2563EB]/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Card Checks
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#1E293B] dark:text-white">
            {isLoading ? '...' : data?.counts.totalValidations ?? 0}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            <span className="font-semibold text-[#2563EB] dark:text-blue-400">
              ${(data?.counts.totalValidatedValueUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>{' '}
            submitted value
          </p>
        </div>

        {/* 3. Transactions */}
        <div
          onClick={() => resetTabFilters('orders')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            activeSubTab === 'orders'
              ? 'bg-[#86A98D]/15 border-[#86A98D] shadow-xs ring-2 ring-[#86A98D]/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Orders
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#86A98D]/20 text-[#86A98D] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#1E293B] dark:text-white">
            {isLoading ? '...' : data?.counts.totalOrders ?? 0}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            <span className="font-semibold text-[#86A98D]">
              ${(data?.counts.totalVolumeUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>{' '}
            order volume
          </p>
        </div>

        {/* 4. Users */}
        <div
          onClick={() => resetTabFilters('users')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            activeSubTab === 'users'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-[#2563EB] shadow-xs ring-2 ring-[#2563EB]/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Users & Profiles
            </span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-[#1E293B] dark:text-slate-300 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#1E293B] dark:text-white">
            {isLoading ? '...' : data?.counts.totalUsers ?? 0}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {data?.counts.totalRecipients ?? 0} recipients · {data?.counts.totalFavorites ?? 0} favs
          </p>
        </div>

        {/* 5. Support & Activity */}
        <div
          onClick={() => resetTabFilters('support')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            activeSubTab === 'support'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-[#2563EB] shadow-xs ring-2 ring-[#2563EB]/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Support & Saved
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#1E293B] dark:text-white">
            {isLoading ? '...' : data?.counts.totalConversations ?? 0}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {data?.counts.totalMessages ?? 0} messages · {data?.counts.totalRecipients ?? 0} recipients
          </p>
        </div>

        {/* 6. Gift Cards & Categories */}
        <div
          onClick={() => resetTabFilters('giftcards')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            activeSubTab === 'giftcards'
              ? 'bg-blue-50/80 dark:bg-blue-950/40 border-[#2563EB] shadow-xs ring-2 ring-[#2563EB]/20'
              : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Catalog & Cats
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950 text-[#2563EB] dark:text-blue-400 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#1E293B] dark:text-white">
            {isLoading ? '...' : data?.counts.totalGiftCards ?? 0}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {data?.counts.totalCategories ?? 0} categories active
          </p>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        {/* Table Header Controls */}
        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            {/* Sub-tabs Selector */}
            <div className="flex items-center gap-1.5 p-1 bg-[#F5F7FA] dark:bg-slate-800/80 rounded-2xl w-fit flex-wrap">
              <button
                type="button"
                onClick={() => resetTabFilters('card-history')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'card-history'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <History className="w-4 h-4" />
                <span>Card History ({data?.cardHistory?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => resetTabFilters('validations')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'validations'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Validation Editor ({data?.validations?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => resetTabFilters('orders')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'orders'
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Transactions ({data?.orders.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => resetTabFilters('users')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'users'
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Users ({data?.users.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => resetTabFilters('support')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'support'
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Support & Saved ({data?.conversations?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => resetTabFilters('visitors')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'visitors'
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Visitors ({data?.visitors?.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => resetTabFilters('giftcards')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'giftcards'
                    ? 'bg-white dark:bg-slate-900 text-[#2563EB] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Catalog ({data?.giftCards.length || 0})</span>
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {activeSubTab === 'card-history' && (
                <button
                  type="button"
                  onClick={() => setRevealAllHistoryCodes((prev) => !prev)}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    revealAllHistoryCodes
                      ? 'bg-blue-50 border-blue-300 text-[#2563EB] dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {revealAllHistoryCodes ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{revealAllHistoryCodes ? 'Mask Codes' : 'Reveal All Codes'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-[#2563EB] dark:text-blue-400 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Refresh Data</span>
              </button>

              {activeSubTab === 'card-history' && (
                <button
                  type="button"
                  onClick={() => handlePushCardsToTelegram()}
                  disabled={isPushingTelegram || (data?.validations?.length || 0) === 0}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                  title="Push all saved checked cards to your connected Telegram app"
                >
                  {isPushingTelegram ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{isPushingTelegram ? 'Pushing...' : 'Push Cards to Telegram'}</span>
                </button>
              )}

              {activeSubTab !== 'validations' && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
          </div>

          {telegramPushNotice && activeSubTab === 'card-history' && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                telegramPushNotice.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span>{telegramPushNotice.text}</span>
              <button
                type="button"
                onClick={() => setTelegramPushNotice(null)}
                className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Search and Filters Bar */}
          {activeSubTab !== 'validations' && (
            <div className="flex flex-col sm:flex-row items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[240px] w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder={
                    activeSubTab === 'card-history'
                      ? 'Search card history by brand, full card code, PIN, CVV, TX hash, email, IP, notes...'
                      : activeSubTab === 'users'
                      ? 'Search users by name, email, country, phone, or ID...'
                      : activeSubTab === 'orders'
                      ? 'Search transactions by order ID, email, gift card, hash, wallet address...'
                      : activeSubTab === 'support'
                      ? 'Search support conversations by visitor ID, email, or message text...'
                      : 'Search gift cards by name, category, region, description...'
                  }
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/50 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>

              {activeSubTab === 'card-history' && (
                <>
                  <select
                    value={historyTypeFilter}
                    onChange={(e) => setHistoryTypeFilter(e.target.value as 'ALL' | 'VALIDATION' | 'ORDER')}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <option value="ALL">All Events (Checks + Orders)</option>
                    <option value="VALIDATION">Card Validations / Checks</option>
                    <option value="ORDER">Purchases / Orders</option>
                  </select>

                  <select
                    value={historyBrandFilter}
                    onChange={(e) => setHistoryBrandFilter(e.target.value)}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <option value="ALL">All Brands ({historyBrands.length})</option>
                    {historyBrands.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                  >
                    <option value="ALL">All Statuses</option>
                    {historyStatuses.map((s) => (
                      <option key={s} value={s}>
                        Status: {s}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {activeSubTab === 'users' && (
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <option value="ALL">All Roles</option>
                  <option value="CUSTOMER">Role: CUSTOMER</option>
                  <option value="ADMIN">Role: ADMIN</option>
                  <option value="SUPPORT_AGENT">Role: SUPPORT_AGENT</option>
                </select>
              )}

              {activeSubTab === 'orders' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <option value="ALL">All Payment Statuses</option>
                  <option value="PAID">Status: PAID</option>
                  <option value="CONFIRMING">Status: CONFIRMING</option>
                  <option value="WAITING_PAYMENT">Status: WAITING_PAYMENT</option>
                  <option value="PENDING">Status: PENDING</option>
                  <option value="FAILED">Status: FAILED</option>
                  <option value="EXPIRED">Status: EXPIRED</option>
                </select>
              )}

              {activeSubTab === 'support' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <option value="ALL">All Conversation Statuses</option>
                  <option value="OPEN">OPEN</option>
                  <option value="WAITING">WAITING</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              )}

              {activeSubTab === 'giftcards' && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      Category: {c}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {/* ================= VIEW 0: UNIFIED CARD HISTORY TIMELINE ================= */}
        {activeSubTab === 'card-history' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Type & Time</th>
                  <th className="py-3.5 px-4">Brand</th>
                  <th className="py-3.5 px-4">Card / Payment Details</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Customer / IP</th>
                  <th className="py-3.5 px-4">Photos / Proofs</th>
                  <th className="py-3.5 px-4">Status & Result</th>
                  <th className="py-3.5 px-4 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCardHistory.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 text-center text-slate-400">
                      {data?.cardHistory?.length === 0
                        ? 'No card validations or card purchase orders have been recorded yet.'
                        : 'No card history entries match your search or filter criteria.'}
                    </td>
                  </tr>
                ) : (
                  filteredCardHistory.map((item) => {
                    const isUnmasked = revealAllHistoryCodes || Boolean(unmaskedHistoryIds[item.id]);
                    const isValidation = item.eventType === 'VALIDATION';
                    const isPhotoOnly = item.cardNumber?.startsWith('[Image Verification');

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono font-bold text-[10px] border ${
                              isValidation
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            }`}
                          >
                            {isValidation ? 'CARD CHECK' : 'CARD ORDER'}
                          </span>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-medium">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {new Date(item.createdAt).toLocaleTimeString()}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 dark:text-white">{item.brand}</div>
                          <div className="text-[10px] font-mono text-slate-400">ID: {item.sourceId.slice(0, 12)}</div>
                        </td>

                        <td className="py-3.5 px-4 font-mono">
                          {isValidation ? (
                            <div className="space-y-1">
                              {isPhotoOnly ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-bold">
                                  Photo Verification
                                </span>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {isUnmasked ? item.cardNumber : item.cardNumberMasked}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => toggleHistoryUnmask(item.id)}
                                    className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 cursor-pointer"
                                    title={isUnmasked ? 'Mask code' : 'Reveal code'}
                                  >
                                    {isUnmasked ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                                {item.pin && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold">
                                    PIN: {isUnmasked ? item.pin : '••••'}
                                  </span>
                                )}
                                {item.cvv && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                                    CVV: {isUnmasked ? item.cvv : '•••'}
                                  </span>
                                )}
                                {item.expiryDate && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                    Exp: {item.expiryDate}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1 text-[11px]">
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {item.paymentMethod} {item.cryptoCurrency ? `(${item.cryptoCurrency})` : ''}
                              </div>
                              {item.transactionHash && (
                                <div className="text-[10px] text-[#2563EB] dark:text-blue-400 max-w-[200px] truncate" title={item.transactionHash}>
                                  TX: {item.transactionHash}
                                </div>
                              )}
                              {item.walletAddress && (
                                <div className="text-[10px] text-slate-400 max-w-[200px] truncate" title={item.walletAddress}>
                                  Wallet: {item.walletAddress}
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-black text-slate-900 dark:text-white text-sm">
                            ${(item.amount || 0).toFixed(2)}
                          </div>
                          <div className="text-[10px] font-mono uppercase text-slate-400">{item.currency}</div>
                        </td>

                        <td className="py-3.5 px-4 text-[11px]">
                          {item.customerName && (
                            <div className="font-bold text-slate-900 dark:text-white">{item.customerName}</div>
                          )}
                          <div className="text-slate-600 dark:text-slate-300 font-mono truncate max-w-[170px]" title={item.customerEmail || ''}>
                            {item.customerEmail || <span className="text-slate-400 italic">Guest</span>}
                          </div>
                          {item.customerIp && (
                            <div className="text-[10px] font-mono text-slate-400">IP: {item.customerIp}</div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          {item.images.length > 0 ? (
                            <div className="flex items-center gap-1.5">
                              {item.images.map((img, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setPreviewImageModalUrl(img)}
                                  className="relative group w-8 h-8 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                                  title="View attached image"
                                >
                                  <img src={img} alt={`Attachment ${idx + 1}`} className="w-full h-full object-cover" />
                                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center">
                                    <Maximize2 className="w-3 h-3 text-white" />
                                  </div>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">None</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 max-w-[210px]">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono font-bold text-[10px] border ${
                              item.status === 'VERIFIED' || item.status === 'PAID'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : item.status === 'PENDING' || item.status === 'PROCESSING' || item.status === 'CONFIRMING' || item.status === 'WAITING_PAYMENT'
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            {item.status}
                          </span>
                          {item.result && (
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-1" title={item.result}>
                              {item.result}
                            </div>
                          )}
                          {item.notes && (
                            <div className="text-[10px] text-slate-400 italic truncate" title={item.notes}>
                              {item.notes}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {isValidation && (
                              <button
                                type="button"
                                onClick={() => handlePushCardsToTelegram([item.sourceId])}
                                disabled={isPushingTelegram}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                                title="Push this card to your Telegram app"
                              >
                                <Send className="w-3 h-3" />
                                <span>Push</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedHistoryEntry(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/60 text-slate-700 hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-blue-300 text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              <Info className="w-3.5 h-3.5" />
                              <span>Details</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ================= VIEW 1: GIFT CARD VALIDATION TABLE EDITOR ================= */}
        {activeSubTab === 'validations' && (
          <div className="p-4 sm:p-6">
            <GiftCardValidationTableEditor
              validations={data?.validations || []}
              onRefresh={onRefresh}
            />
          </div>
        )}

        {/* ================= VIEW 2: USER PROFILES TABLE ================= */}
        {activeSubTab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Contact & Location</th>
                  <th className="py-3.5 px-4">Activity</th>
                  <th className="py-3.5 px-4">User ID (UUID)</th>
                  <th className="py-3.5 px-4">Registered</th>
                  <th className="py-3.5 px-4 text-right">History & Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      No user records match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-[#2563EB] dark:text-blue-300 font-bold flex items-center justify-center text-xs">
                            {u.firstName ? u.firstName.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {u.firstName} {u.lastName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-mono">
                              <Mail className="w-3 h-3 text-slate-400" />
                              <span>{u.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono font-bold text-[10.5px] border ${
                            u.role === 'ADMIN'
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              : u.role === 'SUPPORT_AGENT'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                              : 'bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5 text-[11px]">
                          {u.profile?.phone ? (
                            <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300 font-mono">
                              <Phone className="w-3 h-3 text-slate-400" />
                              <span>{u.profile.phone}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">No phone set</span>
                          )}
                          {u.profile?.country && (
                            <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              <span>{u.profile.country}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {u.ordersCount} Orders
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {u.favoritesCount} Favs
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {u.recipientsCount ?? 0} Recs
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {u.id}
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px]">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedUserDetail(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/60 text-slate-700 hover:text-[#2563EB] dark:text-slate-200 dark:hover:text-blue-300 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ================= VIEW 3: TRANSACTIONS / ORDERS TABLE ================= */}
        {activeSubTab === 'orders' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/75 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Gift Card</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Payment Method / Wallet</th>
                  <th className="py-3.5 px-4">TX ID & Proof Image</th>
                  <th className="py-3.5 px-4">Status & Action</th>
                  <th className="py-3.5 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      No transaction records match your search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#2563EB] dark:text-blue-400">
                        #{o.id.slice(0, 12)}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{o.userName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{o.userEmail}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{o.giftCardName}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 dark:text-white text-sm">
                          ${o.amount.toFixed(2)}
                        </div>
                        <div className="text-[10.5px] text-slate-400 uppercase font-mono">{o.currency}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-700 dark:text-slate-300">
                          {o.paymentMethod} {o.cryptoCurrency ? `(${o.cryptoCurrency})` : ''}
                        </div>
                        {o.blockchainNetwork && (
                          <div className="text-[10.5px] text-slate-500 dark:text-slate-400 font-mono">
                            Net: {o.blockchainNetwork}
                          </div>
                        )}
                        {o.walletAddress && (
                          <div className="text-[10px] text-slate-400 font-mono truncate max-w-[170px]" title={o.walletAddress}>
                            Addr: {o.walletAddress}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          {o.transactionHash ? (
                            <div
                              className="flex items-center gap-1 font-mono text-[10.5px] text-[#2563EB] dark:text-blue-400 font-bold bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800 max-w-[180px] truncate"
                              title={o.transactionHash}
                            >
                              <span>tx:</span>
                              <span className="truncate">{o.transactionHash}</span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">No TX Hash</span>
                          )}

                          {o.receiptImage && (
                            <button
                              type="button"
                              onClick={() => setPreviewImageModalUrl(o.receiptImage || null)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-200 transition-colors cursor-pointer"
                            >
                              View Payment Proof
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1.5 items-start">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono font-bold text-[10.5px] border ${
                              o.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : o.paymentStatus === 'CONFIRMING'
                                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                : o.paymentStatus === 'WAITING_PAYMENT' || o.paymentStatus === 'PENDING'
                                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            {o.paymentStatus === 'PAID' && <CheckCircle2 className="w-3 h-3 text-emerald-500" />}
                            {o.paymentStatus === 'PENDING' && <Clock className="w-3 h-3 text-amber-500" />}
                            {o.paymentStatus === 'FAILED' && <XCircle className="w-3 h-3 text-rose-500" />}
                            <span>{o.paymentStatus}</span>
                          </span>

                          <div className="flex items-center gap-1">
                            {o.paymentStatus !== 'PAID' && (
                              <button
                                type="button"
                                disabled={updatingOrderId === o.id}
                                onClick={() => handleUpdateOrderStatus(o.id, 'PAID')}
                                className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {o.paymentStatus !== 'FAILED' && (
                              <button
                                type="button"
                                disabled={updatingOrderId === o.id}
                                onClick={() => handleUpdateOrderStatus(o.id, 'FAILED')}
                                className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px]">
                        {new Date(o.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ================= VIEW 4: SUPPORT CONVERSATIONS, RECIPIENTS & FAVORITES ================= */}
        {activeSubTab === 'support' && (
          <div className="p-5 sm:p-6 space-y-8">
            {/* Support Conversations & Message History */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#2563EB]" />
                  <span>Support Conversations & Chat Transcripts ({filteredConversations.length})</span>
                </h3>
              </div>

              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
                  No support conversations found.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredConversations.map((conv) => (
                    <div
                      key={conv.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {conv.userName || 'Anonymous Visitor'}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {conv.userEmail || conv.visitorId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border ${
                              conv.status === 'OPEN'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                                : conv.status === 'WAITING'
                                ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            }`}
                          >
                            {conv.status}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono">
                          Updated: {new Date(conv.updatedAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                        {conv.messages.map((msg) => (
                          <div
                            key={msg.id}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span
                                className={`font-mono font-bold ${
                                  msg.senderType === 'CUSTOMER'
                                    ? 'text-[#2563EB] dark:text-blue-400'
                                    : msg.senderType === 'SUPPORT_AGENT'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-indigo-600 dark:text-indigo-400'
                                }`}
                              >
                                {msg.senderType}
                              </span>
                              <span className="text-slate-400 font-mono">
                                {new Date(msg.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{msg.message}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Recipients & Saved Favorites Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
              {/* Saved Recipients */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#2563EB]" />
                  <span>Saved Gift Recipients ({data?.recipients?.length || 0})</span>
                </h3>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase text-[10.5px]">
                        <th className="py-2.5 px-3">Recipient</th>
                        <th className="py-2.5 px-3">Owner</th>
                        <th className="py-2.5 px-3">Relation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(data?.recipients || []).length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-slate-400">
                            No saved recipients.
                          </td>
                        </tr>
                      ) : (
                        (data?.recipients || []).map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900 dark:text-white">{r.name}</div>
                              <div className="text-[10.5px] font-mono text-slate-400">{r.email || r.phone || '—'}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="text-slate-700 dark:text-slate-300">{r.userName}</div>
                              <div className="text-[10.5px] font-mono text-slate-400">{r.userEmail}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                              {r.relationship || '—'}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Saved Favorites */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Heart className="w-4 h-4 text-rose-500" />
                  <span>User Saved Favorites ({data?.favorites?.length || 0})</span>
                </h3>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold uppercase text-[10.5px]">
                        <th className="py-2.5 px-3">User</th>
                        <th className="py-2.5 px-3">Saved Gift Card</th>
                        <th className="py-2.5 px-3">Saved Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(data?.favorites || []).length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-6 text-center text-slate-400">
                            No saved favorites.
                          </td>
                        </tr>
                      ) : (
                        (data?.favorites || []).map((f) => (
                          <tr key={f.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900 dark:text-white">{f.userName}</div>
                              <div className="text-[10.5px] font-mono text-slate-400">{f.userEmail}</div>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-[#2563EB] dark:text-blue-400">
                              {f.giftCardName}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                              {new Date(f.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= VIEW 5: GIFT CARD CATALOG & CATEGORIES TABLE ================= */}
        {activeSubTab === 'giftcards' && (
          <div className="space-y-6">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-4">Brand / Gift Card</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Region / Currency</th>
                    <th className="py-3.5 px-4">Starting Price</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Orders & Favs</th>
                    <th className="py-3.5 px-4">Identifier Slug</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredGiftCards.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No gift cards match your search or filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredGiftCards.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {g.image ? (
                              <img
                                src={g.image}
                                alt={g.name}
                                className="w-10 h-6 object-cover rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-6 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 font-bold text-[10px]">
                                GC
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">{g.name}</div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 max-w-xs">
                                {g.description}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                            {g.category}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                            <Globe className="w-3 h-3 text-slate-400" />
                            <span>{g.region}</span>
                          </div>
                          <div className="text-[10.5px] text-slate-400 uppercase font-mono">{g.currency}</div>
                        </td>

                        <td className="py-3.5 px-4 font-black text-slate-900 dark:text-white text-sm">
                          ${g.startingPrice.toFixed(2)}
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-mono font-bold text-[10.5px] border ${
                              g.available
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            }`}
                          >
                            {g.available ? 'AVAILABLE' : 'DISABLED'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {g.ordersCount} orders · {g.favoritesCount} favs
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px] text-[#2563EB] dark:text-blue-400">
                          {g.slug}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Categories Table */}
            {(data?.categories?.length || 0) > 0 && (
              <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Database Categories ({data?.categories.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {data?.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs flex items-center gap-2"
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-200">{cat.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">/{cat.slug}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 7. VISITORS LOG VIEW */}
        {activeSubTab === 'visitors' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Visitor & IP</th>
                  <th className="py-3.5 px-4">Location & TZ</th>
                  <th className="py-3.5 px-4">Device & Browser</th>
                  <th className="py-3.5 px-4">Landing Page & Referrer</th>
                  <th className="py-3.5 px-4">Language / Account</th>
                  <th className="py-3.5 px-4">Arrived At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredVisitors.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 dark:text-slate-400">
                      No visitor arrival logs recorded yet. Every new visitor automatically triggers an arrival log &amp; Telegram alert.
                    </td>
                  </tr>
                ) : (
                  filteredVisitors.map((v) => {
                    const loc = [v.city, v.region, v.country].filter(Boolean).join(', ') || 'Unknown Location';
                    return (
                      <tr key={v.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">{v.ip}</div>
                          {v.sessionId && (
                            <div className="text-[10px] font-mono text-slate-400 truncate max-w-[160px]">{v.sessionId}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#2563EB] shrink-0" />
                            <span>{loc}</span>
                          </div>
                          {v.timezone && <div className="text-[10.5px] text-slate-400">{v.timezone}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {v.deviceType} · {v.os}
                          </div>
                          <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                            {v.browser}{v.screen ? ` · ${v.screen}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-mono font-semibold text-[#2563EB] dark:text-blue-400 truncate">
                            {v.landingPath}
                          </div>
                          <div className="text-[10.5px] text-slate-400 truncate">
                            Ref: {v.referrer || 'Direct'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-700 dark:text-slate-300">
                            {v.language || 'en'}
                          </div>
                          <div className="text-[10.5px] text-slate-400 truncate max-w-[160px]">
                            {v.userEmail || 'Guest Visitor'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {new Date(v.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer info banner */}
        <div className="p-4 bg-slate-50/50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2">
          <div>
            Showing{' '}
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {activeSubTab === 'card-history'
                ? filteredCardHistory.length
                : activeSubTab === 'validations'
                ? data?.validations?.length || 0
                : activeSubTab === 'users'
                ? filteredUsers.length
                : activeSubTab === 'orders'
                ? filteredOrders.length
                : activeSubTab === 'support'
                ? filteredConversations.length
                : activeSubTab === 'visitors'
                ? filteredVisitors.length
                : filteredGiftCards.length}
            </span>{' '}
            records
          </div>
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Complete database & card history synchronized</span>
          </div>
        </div>
      </div>

      {/* ================= CARD HISTORY FULL RECORD DETAIL MODAL ================= */}
      {selectedHistoryEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedHistoryEntry(null);
          }}
        >
          <div className="relative max-w-2xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-950 text-[#2563EB] dark:text-blue-300">
                    {selectedHistoryEntry.eventType}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedHistoryEntry.brand} — Full Card Record
                  </h3>
                </div>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  Record ID: {selectedHistoryEntry.sourceId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHistoryEntry(null)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Brand', value: selectedHistoryEntry.brand },
                  { label: 'Status', value: selectedHistoryEntry.status },
                  {
                    label: 'Amount',
                    value: `${selectedHistoryEntry.currency} ${(selectedHistoryEntry.amount || 0).toFixed(2)}`,
                  },
                  {
                    label: 'Submitted At',
                    value: new Date(selectedHistoryEntry.createdAt).toLocaleString(),
                  },
                  { label: 'Card Number / Code', value: selectedHistoryEntry.cardNumber, copyKey: 'code' },
                  { label: 'PIN', value: selectedHistoryEntry.pin, copyKey: 'pin' },
                  { label: 'CVV', value: selectedHistoryEntry.cvv },
                  { label: 'Expiry Date', value: selectedHistoryEntry.expiryDate },
                  { label: 'Customer Name', value: selectedHistoryEntry.customerName },
                  { label: 'Customer Email', value: selectedHistoryEntry.customerEmail },
                  { label: 'Customer IP', value: selectedHistoryEntry.customerIp },
                  { label: 'Payment Method', value: selectedHistoryEntry.paymentMethod },
                  { label: 'Crypto Currency', value: selectedHistoryEntry.cryptoCurrency },
                  { label: 'Crypto Amount', value: selectedHistoryEntry.cryptoAmount },
                  { label: 'Blockchain Network', value: selectedHistoryEntry.blockchainNetwork },
                  { label: 'Wallet Address', value: selectedHistoryEntry.walletAddress, copyKey: 'wallet' },
                  { label: 'Transaction Hash', value: selectedHistoryEntry.transactionHash, copyKey: 'tx' },
                ]
                  .filter((field) => field.value !== null && field.value !== undefined && field.value !== '')
                  .map((field) => (
                    <div
                      key={field.label}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {field.label}
                      </div>
                      <div className="mt-1 font-mono font-bold text-slate-900 dark:text-white break-all flex items-center justify-between gap-2">
                        <span>{field.value}</span>
                        {field.copyKey && (
                          <button
                            type="button"
                            onClick={() => handleCopyText(String(field.value), field.copyKey!)}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-[#2563EB] shrink-0 cursor-pointer"
                            title="Copy value"
                          >
                            {copiedId === field.copyKey ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>

              {(selectedHistoryEntry.result || selectedHistoryEntry.notes) && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 space-y-2">
                  {selectedHistoryEntry.result && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Result / Status Message
                      </span>
                      <p className="text-slate-800 dark:text-slate-200 font-medium mt-0.5">
                        {selectedHistoryEntry.result}
                      </p>
                    </div>
                  )}
                  {selectedHistoryEntry.notes && (
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Admin / Order Notes
                      </span>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{selectedHistoryEntry.notes}</p>
                    </div>
                  )}
                </div>
              )}

              {selectedHistoryEntry.images.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Uploaded Card Images / Payment Proofs ({selectedHistoryEntry.images.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {selectedHistoryEntry.images.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setPreviewImageModalUrl(img)}
                        className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black/5 hover:ring-2 hover:ring-[#2563EB] transition-all cursor-pointer"
                      >
                        <img src={img} alt={`Card attachment ${i + 1}`} className="w-full h-36 object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= USER FULL ACCOUNT & HISTORY MODAL ================= */}
      {selectedUserDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedUserDetail(null);
          }}
        >
          <div className="relative max-w-3xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-950 text-[#2563EB] dark:text-blue-300 font-bold flex items-center justify-center">
                  {selectedUserDetail.firstName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedUserDetail.firstName} {selectedUserDetail.lastName}
                  </h3>
                  <p className="text-xs font-mono text-slate-500">
                    {selectedUserDetail.email} · {selectedUserDetail.role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserDetail(null)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Profile Details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Phone</div>
                  <div className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedUserDetail.profile?.phone || '—'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Country</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedUserDetail.profile?.country || '—'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-slate-400">Joined</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                    {new Date(selectedUserDetail.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
                  <div className="text-[10px] font-bold uppercase text-slate-400">User ID</div>
                  <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 truncate">
                    {selectedUserDetail.id}
                  </div>
                </div>
              </div>

              {/* User's Card Checks & Orders */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#2563EB]" />
                  <span>
                    Card Activity ({selectedUserValidations.length} Checks · {selectedUserOrders.length} Orders)
                  </span>
                </h4>
                {selectedUserValidations.length === 0 && selectedUserOrders.length === 0 ? (
                  <p className="text-slate-400 italic">No card checks or orders linked to this email.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedUserValidations.map((v) => (
                      <div
                        key={v.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white">{v.brand}</span>{' '}
                          <span className="font-mono text-slate-500">({v.cardNumber})</span>
                        </div>
                        <span className="font-bold text-[#2563EB]">
                          {v.currency} {v.cardAmount.toFixed(2)} · {v.status}
                        </span>
                      </div>
                    ))}
                    {selectedUserOrders.map((o) => (
                      <div
                        key={o.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white">{o.giftCardName}</span>{' '}
                          <span className="font-mono text-slate-500">#{o.id.slice(0, 10)}</span>
                        </div>
                        <span className="font-bold text-emerald-600">
                          ${o.amount.toFixed(2)} · {o.paymentStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved Recipients & Favorites */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Saved Recipients ({selectedUserRecipients.length})
                  </h4>
                  {selectedUserRecipients.length === 0 ? (
                    <p className="text-slate-400 italic">None</p>
                  ) : (
                    selectedUserRecipients.map((r) => (
                      <div key={r.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                        <div className="font-bold text-slate-800 dark:text-slate-200">{r.name}</div>
                        <div className="text-[11px] text-slate-500">{r.email || r.phone} · {r.relationship}</div>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1.5">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Saved Favorites ({selectedUserFavorites.length})
                  </h4>
                  {selectedUserFavorites.length === 0 ? (
                    <p className="text-slate-400 italic">None</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedUserFavorites.map((f) => (
                        <span
                          key={f.id}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold"
                        >
                          {f.giftCardName}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Support Threads */}
              {selectedUserConversations.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Support Threads ({selectedUserConversations.length})</span>
                  </h4>
                  {selectedUserConversations.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                      <div className="font-mono text-[11px] text-slate-500">
                        {c.status} · {c.messages.length} messages
                      </div>
                      {c.messages.slice(-2).map((m) => (
                        <div key={m.id} className="text-slate-700 dark:text-slate-300">
                          <span className="font-mono font-bold mr-1">[{m.senderType}]</span>
                          {m.message}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {previewImageModalUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewImageModalUrl(null);
          }}
        >
          <div className="relative max-w-3xl w-full bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl p-4">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                Card Image / Payment Receipt Proof
              </h3>
              <button
                type="button"
                onClick={() => setPreviewImageModalUrl(null)}
                className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto flex items-center justify-center bg-black/50 rounded-xl p-2">
              <img
                src={previewImageModalUrl}
                alt="Attachment Preview"
                className="max-h-[70vh] object-contain rounded-lg shadow-lg"
              />
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewImageModalUrl(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

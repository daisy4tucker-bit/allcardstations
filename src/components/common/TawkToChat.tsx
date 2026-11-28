import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

declare global {
  interface Window {
    __tawkUserClicked?: boolean;
    __tawkLoaded?: boolean;
    Tawk_API?: {
      maximize?: () => void;
      minimize?: () => void;
      toggle?: () => void;
      popup?: () => void;
      showWidget?: () => void;
      hideWidget?: () => void;
      setAttributes?: (attributes: Record<string, string>, callback?: (error?: string) => void) => void;
      onLoad?: () => void;
      onChatMaximized?: () => void;
      onChatMinimized?: () => void;
      onChatHidden?: () => void;
      onChatMessageSystem?: () => void;
      onChatMessageAgent?: () => void;
      onStatusChange?: (status: string) => void;
      isChatMaximized?: () => boolean;
      getStatus?: () => string;
      [key: string]: any;
    };
    Tawk_LoadStart?: Date;
  }
}

let pendingOpenRequest = false;
const TAWK_STATE_EVENT = 'allcardstatus:tawk-state';

function notifyTawkOpenState(isOpen: boolean) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TAWK_STATE_EVENT, { detail: { isOpen } }));
  }
}

function hideTawkWidgetCompletely() {
  if (typeof window === 'undefined' || !window.Tawk_API) return;
  try {
    if (typeof window.Tawk_API.minimize === 'function') {
      window.Tawk_API.minimize();
    }
    if (typeof window.Tawk_API.hideWidget === 'function') {
      window.Tawk_API.hideWidget();
    }
  } catch {
    // Guard against external widget errors
  }
}

/**
 * Global function to trigger and maximize Tawk.to live chatbox only when a user
 * explicitly clicks the green chat icon or a support chat button.
 */
export const openTawkChat = () => {
  if (typeof window === 'undefined') return;

  window.__tawkUserClicked = true;

  if (window.Tawk_API && (window.__tawkLoaded || typeof window.Tawk_API.maximize === 'function')) {
    notifyTawkOpenState(true);
    try {
      if (typeof window.Tawk_API.showWidget === 'function') {
        window.Tawk_API.showWidget();
      }
      if (typeof window.Tawk_API.maximize === 'function') {
        window.Tawk_API.maximize();
      } else if (typeof window.Tawk_API.popup === 'function') {
        window.Tawk_API.popup();
      } else if (typeof window.Tawk_API.toggle === 'function') {
        window.Tawk_API.toggle();
      }
    } catch {
      notifyTawkOpenState(false);
    }
  } else {
    pendingOpenRequest = true;
  }
};

export const TawkToChat: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    const handleStateChange = (event: Event) => {
      const customEvent = event as CustomEvent<{ isOpen: boolean }>;
      if (typeof customEvent.detail?.isOpen === 'boolean') {
        setIsChatOpen(customEvent.detail.isOpen);
      }
    };
    window.addEventListener(TAWK_STATE_EVENT, handleStateChange);
    return () => window.removeEventListener(TAWK_STATE_EVENT, handleStateChange);
  }, []);

  useEffect(() => {
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = window.Tawk_LoadStart || new Date();

    const configureTawk = () => {
      if (!window.Tawk_API) return;
      window.__tawkLoaded = true;

      // Sync authenticated user info if available
      if (user && typeof window.Tawk_API.setAttributes === 'function') {
        const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email.split('@')[0];
        try {
          window.Tawk_API.setAttributes({
            name: userName,
            email: user.email,
          });
        } catch {
          // Ignore
        }
      }

      // Suppress automated proactive popups unless user explicitly clicked the green icon
      window.Tawk_API.onChatMaximized = () => {
        if (!window.__tawkUserClicked) {
          hideTawkWidgetCompletely();
          setIsChatOpen(false);
        } else {
          setIsChatOpen(true);
        }
      };

      const handleMinimizeOrHide = () => {
        window.__tawkUserClicked = false;
        setIsChatOpen(false);
        hideTawkWidgetCompletely();
      };

      window.Tawk_API.onChatMinimized = handleMinimizeOrHide;
      window.Tawk_API.onChatHidden = handleMinimizeOrHide;

      window.Tawk_API.onChatMessageSystem = () => {
        if (!window.__tawkUserClicked) {
          hideTawkWidgetCompletely();
        }
      };

      window.Tawk_API.onChatMessageAgent = () => {
        if (!window.__tawkUserClicked) {
          hideTawkWidgetCompletely();
        }
      };

      // Handle pending open request initiated before widget finished loading
      if (pendingOpenRequest || window.__tawkUserClicked) {
        pendingOpenRequest = false;
        window.__tawkUserClicked = true;
        setIsChatOpen(true);
        try {
          if (typeof window.Tawk_API.showWidget === 'function') {
            window.Tawk_API.showWidget();
          }
          if (typeof window.Tawk_API.maximize === 'function') {
            window.Tawk_API.maximize();
          }
        } catch {
          // Ignore
        }
      } else {
        // Keep Tawk completely hidden until visitor clicks the green icon
        setIsChatOpen(false);
        hideTawkWidgetCompletely();
      }
    };

    if (window.__tawkLoaded || typeof window.Tawk_API.getStatus === 'function') {
      configureTawk();
    } else {
      const existingOnLoad = window.Tawk_API.onLoad;
      window.Tawk_API.onLoad = () => {
        if (typeof existingOnLoad === 'function') existingOnLoad();
        configureTawk();
      };
    }
  }, [user]);

  if (isChatOpen) {
    return null;
  }

  return (
    <button
      type="button"
      id="tawk-green-launcher-btn"
      onClick={openTawkChat}
      aria-label={t('footer.liveChat')}
      title={t('footer.liveChat')}
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 w-14 h-14 rounded-full bg-[#03A84E] hover:bg-[#029444] active:scale-95 text-white shadow-lg shadow-emerald-950/25 flex items-center justify-center transition-transform duration-150 hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#03A84E] focus-visible:ring-offset-2"
    >
      <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
          fill="#FFFFFF"
        />
        <circle cx="9.2" cy="12" r="1.15" fill="#03A84E" />
        <circle cx="12.2" cy="12" r="1.15" fill="#03A84E" />
        <circle cx="15.2" cy="12" r="1.15" fill="#03A84E" />
      </svg>
    </button>
  );
};

export default TawkToChat;

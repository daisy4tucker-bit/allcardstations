import React, { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';

declare global {
  interface Window {
    __tawkUserClicked?: boolean;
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
      onStatusChange?: (status: string) => void;
      isChatMaximized?: () => boolean;
      getStatus?: () => string;
      [key: string]: any;
    };
    Tawk_LoadStart?: Date;
  }
}

let pendingOpenRequest = false;

/**
 * Global function to trigger and maximize Tawk.to live chatbox from any button or link.
 * Marks the open action as user-initiated so suppression guards allow the chatbox to expand.
 */
export const openTawkChat = () => {
  if (typeof window !== 'undefined') {
    window.__tawkUserClicked = true;

    if (window.Tawk_API) {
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
        // Guard against any external widget errors
      }
    } else {
      pendingOpenRequest = true;
    }
  }
};

export const TawkToChat: React.FC = () => {
  const { user } = useAuth();

  useEffect(() => {
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = window.Tawk_LoadStart || new Date();

    const configureTawk = () => {
      if (!window.Tawk_API) return;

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

      // Intercept automated triggers: only expand when visitor explicitly clicked
      window.Tawk_API.onChatMaximized = () => {
        if (!window.__tawkUserClicked) {
          try {
            if (typeof window.Tawk_API?.minimize === 'function') {
              window.Tawk_API.minimize();
            }
          } catch {
            // Ignore
          }
        }
      };

      window.Tawk_API.onChatMinimized = () => {
        window.__tawkUserClicked = false;
      };

      // Handle any pending open request initiated before widget was ready
      if (pendingOpenRequest) {
        pendingOpenRequest = false;
        window.__tawkUserClicked = true;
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
        // Keep widget minimized on load
        try {
          if (typeof window.Tawk_API.minimize === 'function') {
            window.Tawk_API.minimize();
          }
        } catch {
          // Ignore
        }
      }
    };

    if (window.Tawk_API.getStatus) {
      configureTawk();
    } else {
      const existingOnLoad = window.Tawk_API.onLoad;
      window.Tawk_API.onLoad = () => {
        if (typeof existingOnLoad === 'function') existingOnLoad();
        configureTawk();
      };
    }
  }, [user]);

  return null;
};

export default TawkToChat;

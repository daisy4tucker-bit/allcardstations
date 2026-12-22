import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const VISIT_REPORTED_KEY = 'allcardstatus_visit_notified_v1';
const SESSION_ID_KEY = 'allcardstatus_visitor_session_id';

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const generated = `ses-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(SESSION_ID_KEY, generated);
    return generated;
  } catch {
    return `ses-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
}

export const VisitorTracker: React.FC = () => {
  const location = useLocation();
  const { user } = useAuth();
  const dispatchedRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (dispatchedRef.current) return;

    // Do not self-notify when opening admin pages directly
    const currentPath = location.pathname || '/';
    if (currentPath.startsWith('/admin')) return;

    try {
      if (sessionStorage.getItem(VISIT_REPORTED_KEY)) {
        dispatchedRef.current = true;
        return;
      }
      sessionStorage.setItem(VISIT_REPORTED_KEY, new Date().toISOString());
    } catch {
      // Proceed even if sessionStorage is restricted
    }

    dispatchedRef.current = true;

    const sessionId = getOrCreateSessionId();
    const nav = window.navigator as Navigator & { deviceMemory?: number; webdriver?: boolean };
    if (nav.webdriver === true) {
      return;
    }

    let timezone: string | undefined;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      timezone = undefined;
    }

    const payload = {
      sessionId,
      landingPath: `${location.pathname}${location.search}`,
      fullUrl: window.location.href,
      referrer: document.referrer || undefined,
      language: nav.language || undefined,
      languages: Array.isArray(nav.languages) ? Array.from(nav.languages).slice(0, 5) : undefined,
      timezone,
      screen: window.screen ? `${window.screen.width}x${window.screen.height}` : undefined,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      platform: nav.platform || undefined,
      hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
      deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
      touchSupport: (nav.maxTouchPoints || 0) > 0,
      userEmail: user?.email || undefined,
    };

    const token =
      localStorage.getItem('allcardstatus_token') ||
      localStorage.getItem('allcardvault_token') ||
      localStorage.getItem('allcardstation_token');

    fetch('/api/visitor/arrive', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  }, [location.pathname, location.search, user?.email]);

  return null;
};

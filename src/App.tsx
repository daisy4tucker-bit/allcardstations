/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AccentThemeProvider } from './context/AccentThemeContext';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ScrollToTop } from './components/utils/ScrollToTop';
import { CustomerServiceChat } from './components/common/CustomerServiceChat';
import { TranslationBanner } from './components/common/TranslationBanner';
import { SecretAdminLoginModal } from './components/common/SecretAdminLoginModal';
import { VisitorTracker } from './components/common/VisitorTracker';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Pages
import { Home } from './pages/Home';
import { GiftCards } from './pages/GiftCards';
import { GiftCardDetails } from './pages/GiftCardDetails';
import { ValidateCard } from './pages/ValidateCard';
import { SwapCard } from './pages/SwapCard';
import { HowItWorks } from './pages/HowItWorks';
import { About } from './pages/About';
import { FAQ } from './pages/FAQ';
import { Contact } from './pages/Contact';
import { SignIn } from './pages/SignIn';
import { SignUp } from './pages/SignUp';
import { Dashboard } from './pages/Dashboard';
import { Checkout } from './pages/Checkout';
import { AdminSystemTest } from './pages/AdminSystemTest';
import { NotFound } from './pages/NotFound';
import { LegalCenter } from './pages/LegalCenter';
import { Sitemap } from './pages/Sitemap';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AccentThemeProvider>
          <LanguageProvider>
            <AuthProvider>
              <BrowserRouter>
              <ScrollToTop />
              <VisitorTracker />
            <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-indigo-600 selection:text-white transition-colors duration-200">
              <Navbar />
              <TranslationBanner />
              <div className="flex-1 flex flex-col">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/buy" element={<GiftCards />} />
                  <Route path="/buy/:slug" element={<GiftCardDetails />} />
                  <Route path="/gift-cards" element={<GiftCards />} />
                  <Route path="/gift-cards/:slug" element={<GiftCardDetails />} />
                  <Route path="/validate" element={<ValidateCard />} />
                  <Route path="/verify" element={<ValidateCard />} />
                  <Route path="/check" element={<ValidateCard />} />
                  <Route path="/swap" element={<SwapCard />} />
                  <Route path="/how-it-works" element={<HowItWorks />} />
                  <Route path="/about" element={<About />} />
                  <Route path="/faq" element={<FAQ />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/signin" element={<Navigate to="/" replace />} />
                  <Route path="/signup" element={<Navigate to="/" replace />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/checkout/:slug" element={<Checkout />} />
                  
                  {/* Admin Diagnostic Routes */}
                  <Route path="/admin" element={<AdminSystemTest />} />
                  <Route path="/admin/system-test" element={<AdminSystemTest />} />
                  <Route path="/admin-system-test" element={<AdminSystemTest />} />
                  
                  {/* Consolidated Legal & Compliance Center routes */}
                  <Route path="/legal" element={<LegalCenter />} />
                  <Route path="/privacy" element={<LegalCenter />} />
                  <Route path="/terms" element={<LegalCenter />} />
                  <Route path="/security" element={<LegalCenter />} />
                  <Route path="/compliance" element={<LegalCenter />} />
                  <Route path="/sitemap" element={<Sitemap />} />
                  
                  {/* 404 Catch-All */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </div>
              <Footer />
              <SecretAdminLoginModal />
              <CustomerServiceChat />
            </div>
            </BrowserRouter>
          </AuthProvider>
        </LanguageProvider>
      </AccentThemeProvider>
    </ThemeProvider>
    </ErrorBoundary>
  );
}

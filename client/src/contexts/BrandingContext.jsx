import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../utils/api';

const BrandingContext = createContext(null);

export function BrandingProvider({ children }) {
  const [appName, setAppName] = useState(null);
  const [logoUrl, setLogoUrl] = useState(null);

  const refreshBranding = useCallback(async () => {
    try {
      const response = await api.get('/branding');
      setAppName(response.data.appName || null);
      setLogoUrl(response.data.logoUrl || null);
    } catch (error) {
      // Keep default branding if endpoint is unavailable
    }
  }, []);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  useEffect(() => {
    if (appName) {
      document.title = appName;
    }
  }, [appName]);

  const setBranding = useCallback((next) => {
    if (!next) return;
    setAppName(next.appName || null);
    setLogoUrl(next.logoUrl || null);
  }, []);

  return (
    <BrandingContext.Provider value={{ appName, logoUrl, refreshBranding, setBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (!context) {
    return {
      appName: null,
      logoUrl: null,
      refreshBranding: async () => {},
      setBranding: () => {}
    };
  }
  return context;
}

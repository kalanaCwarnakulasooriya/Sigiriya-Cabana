import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { fetchSiteSettings } from '@/api/endpoints';
import type { SiteSettings } from '@/types';

const EMPTY_SETTINGS: SiteSettings = {
  usdToLkrRate: 0,
  whatsappNumber: '',
  whatsappReservations: '',
  whatsappHelp: '',
  whatsappGulf: '',
  contactEmail: '',
  heroTitle: '',
  heroSubtitle: '',
  heroImage: '',
  propertyAddress: '',
  mapCoordinates: '',
  mapPinUrl: '',
  checkInTime: '',
  checkOutTime: '',
  instagramUrl: '',
  facebookUrl: '',
};

interface SettingsContextValue {
  settings: SiteSettings;
  isLoading: boolean;
  refreshSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshSettings = useCallback(async () => {
    try {
      const remoteSettings = await fetchSiteSettings();
      setSettings({
        ...EMPTY_SETTINGS,
        ...remoteSettings,
        whatsappReservations:
          remoteSettings.whatsappReservations?.trim() ||
          remoteSettings.whatsappNumber?.trim() ||
          '',
        whatsappHelp:
          remoteSettings.whatsappHelp?.trim() ||
          remoteSettings.whatsappNumber?.trim() ||
          '',
        whatsappGulf:
          remoteSettings.whatsappGulf?.trim() ||
          remoteSettings.whatsappNumber?.trim() ||
          '',
      });
    } catch {
      // Keep current state cleanly if API is temporarily unreachable
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      isLoading,
      refreshSettings,
    }),
    [settings, isLoading, refreshSettings]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = (): SettingsContextValue => {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider.');
  }
  return ctx;
};

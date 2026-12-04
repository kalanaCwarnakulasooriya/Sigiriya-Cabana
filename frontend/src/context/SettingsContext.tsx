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

const LEGACY_DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1586611292717-f828b167408c?auto=format&fit=crop&w=1920&q=80';

const LEGACY_DEFAULT_HERO_SUBTITLE =
  'Three architectural forest cabanas nestled in Sri Lanka’s Cultural Triangle — where ancient wilderness meets unhurried luxury.';

export const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1705730639696-fa4fda20e008?auto=format&fit=crop&w=2400&q=85';

export const FALLBACK_SETTINGS: SiteSettings = {
  usdToLkrRate: 300,
  whatsappNumber: '+94771234567',
  contactEmail: 'reservations@sigiriyacabana.lk',
  heroTitle: 'Eco-Luxury Sanctuary Beneath Sigiriya Rock',
  heroSubtitle:
    'An intimate forest retreat in Sri Lanka’s Cultural Triangle — our flagship Lion Rock Canopy Cabana is open now for Phase 1 bookings, with two more architectural sanctuaries coming soon.',
  heroImage: DEFAULT_HERO_IMAGE,
  propertyAddress:
    'Sigiriya Sanctuary Road, Kimbissa, Sigiriya 21120, Sri Lanka',
  mapCoordinates: '7.9368356,80.7249723',
  mapPinUrl:
    "https://www.google.com/maps/place/7%C2%B056'12.6%22N+80%C2%B043'29.9%22E/@7.9368356,80.7223974,17z",
  checkInTime: '2:00 PM',
  checkOutTime: '11:00 AM',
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
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SETTINGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshSettings = useCallback(async () => {
    try {
      const remoteSettings = await fetchSiteSettings();
      setSettings((prev) => ({
        ...prev,
        ...remoteSettings,
        heroSubtitle:
          !remoteSettings.heroSubtitle ||
          remoteSettings.heroSubtitle === LEGACY_DEFAULT_HERO_SUBTITLE
            ? FALLBACK_SETTINGS.heroSubtitle
            : remoteSettings.heroSubtitle,
        heroImage:
          !remoteSettings.heroImage ||
          remoteSettings.heroImage === LEGACY_DEFAULT_HERO_IMAGE
            ? FALLBACK_SETTINGS.heroImage
            : remoteSettings.heroImage,
        usdToLkrRate:
          remoteSettings.usdToLkrRate && remoteSettings.usdToLkrRate > 0
            ? remoteSettings.usdToLkrRate
            : FALLBACK_SETTINGS.usdToLkrRate,
      }));
    } catch {
      // Keep fallback settings gracefully when API is unreachable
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

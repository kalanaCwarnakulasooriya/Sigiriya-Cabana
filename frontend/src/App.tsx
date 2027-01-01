import { Suspense, lazy, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { SettingsProvider } from '@/context/SettingsContext';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { BookingModalProvider } from '@/context/BookingModalContext';
import { AdminAuthProvider } from '@/context/AdminAuthContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import {
  ProtectedAdminRoute,
  RoleProtectedRoute,
} from '@/components/admin/ProtectedAdminRoute';
import { Home } from '@/pages/Home';
import { LegalPolicyPage } from '@/pages/LegalPolicyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { BookingModal } from '@/components/BookingModal';

// Code-split admin console so public guests only load the resort experience
const AdminLayout = lazy(() =>
  import('@/components/layout/AdminLayout').then((m) => ({
    default: m.AdminLayout,
  }))
);
const AdminLoginPage = lazy(() =>
  import('@/pages/admin/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  }))
);
const AdminCabanasPage = lazy(() =>
  import('@/pages/admin/AdminCabanasPage').then((m) => ({
    default: m.AdminCabanasPage,
  }))
);
const AdminBookingsPage = lazy(() =>
  import('@/pages/admin/AdminBookingsPage').then((m) => ({
    default: m.AdminBookingsPage,
  }))
);
const AdminExperiencesPage = lazy(() =>
  import('@/pages/admin/AdminExperiencesPage').then((m) => ({
    default: m.AdminExperiencesPage,
  }))
);
const AdminGalleryPage = lazy(() =>
  import('@/pages/admin/AdminGalleryPage').then((m) => ({
    default: m.AdminGalleryPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  }))
);
const AdminUsersSecurityPage = lazy(() =>
  import('@/pages/admin/AdminUsersSecurityPage').then((m) => ({
    default: m.AdminUsersSecurityPage,
  }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream text-forest">
      <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
    </div>
  );
}

const SITE_ORIGIN = 'https://junglelifesigiriya.com';
const PUBLIC_SITE_TITLE =
  'Jungle Life Sigiriya | Eco-Luxury Forest Cabanas in Sigiriya, Sri Lanka';

const ROUTE_TITLES: Record<string, string> = {
  '/': PUBLIC_SITE_TITLE,
  '/book': 'Reserve Your Eco-Luxury Stay | Jungle Life Sigiriya',
  '/terms': 'Terms & Conditions | Jungle Life Sigiriya',
  '/refund-policy': 'Cancellation & Refund Policy | Jungle Life Sigiriya',
  '/privacy-policy': 'Privacy Policy | Jungle Life Sigiriya',
  '/admin/login': 'Admin Sign In | Jungle Life Sigiriya',
  '/admin': 'Dashboard | Jungle Life Admin',
  '/admin/cabanas': 'Cabanas | Jungle Life Admin',
  '/admin/bookings': 'Bookings & Calendar | Jungle Life Admin',
  '/admin/experiences': 'Attractions & Add-ons | Jungle Life Admin',
  '/admin/attractions': 'Attractions & Add-ons | Jungle Life Admin',
  '/admin/gallery': 'Gallery | Jungle Life Admin',
  '/admin/settings': 'Settings | Jungle Life Admin',
  '/admin/security': 'Users & Security | Jungle Life Admin',
};

const PUBLIC_CANONICAL_PATHS = new Set([
  '/',
  '/book',
  '/terms',
  '/refund-policy',
  '/privacy-policy',
]);

function RouteTitleSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    const normalizedPath =
      pathname.length > 1 && pathname.endsWith('/')
        ? pathname.slice(0, -1)
        : pathname;

    document.title =
      ROUTE_TITLES[normalizedPath] ??
      (normalizedPath.startsWith('/admin')
        ? 'Property Console | Jungle Life Admin'
        : 'Page Not Found | Jungle Life Sigiriya');

    const canonicalLink = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]'
    );
    if (canonicalLink && PUBLIC_CANONICAL_PATHS.has(normalizedPath)) {
      canonicalLink.href =
        normalizedPath === '/'
          ? `${SITE_ORIGIN}/`
          : `${SITE_ORIGIN}${normalizedPath}`;
    }

    const robotsMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    if (robotsMeta) {
      robotsMeta.content = normalizedPath.startsWith('/admin')
        ? 'noindex, nofollow'
        : 'index, follow';
    }
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <SettingsProvider>
      <CurrencyProvider>
        <AdminAuthProvider>
          <BookingModalProvider>
            <BrowserRouter>
              <RouteTitleSync />
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  {/* Dedicated Full-Screen Booking Experience */}
                  <Route path="/book" element={<BookingModal standalone />} />

                  {/* Public Eco-Luxury Resort Website */}
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route
                      path="/terms"
                      element={<LegalPolicyPage policy="terms" />}
                    />
                    <Route
                      path="/refund-policy"
                      element={<LegalPolicyPage policy="refund" />}
                    />
                    <Route
                      path="/privacy-policy"
                      element={<LegalPolicyPage policy="privacy" />}
                    />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>

                  {/* Admin Login */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />

                  {/* Protected Admin Panel with Role-Based Access Control */}
                  <Route element={<ProtectedAdminRoute />}>
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route
                        index
                        element={
                          <RoleProtectedRoute
                            allowedRoles={['super_admin', 'reservation_manager']}
                          >
                            <AdminDashboardPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="cabanas"
                        element={
                          <RoleProtectedRoute
                            allowedRoles={['super_admin', 'reservation_manager']}
                          >
                            <AdminCabanasPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="bookings"
                        element={
                          <RoleProtectedRoute
                            allowedRoles={['super_admin', 'reservation_manager']}
                          >
                            <AdminBookingsPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="experiences"
                        element={
                          <RoleProtectedRoute
                            allowedRoles={['super_admin', 'content_editor']}
                          >
                            <AdminExperiencesPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="attractions"
                        element={
                          <RoleProtectedRoute
                            allowedRoles={['super_admin', 'content_editor']}
                          >
                            <AdminExperiencesPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="gallery"
                        element={
                          <RoleProtectedRoute
                            allowedRoles={['super_admin', 'content_editor']}
                          >
                            <AdminGalleryPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="settings"
                        element={
                          <RoleProtectedRoute allowedRoles={['super_admin']}>
                            <AdminSettingsPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="security"
                        element={
                          <RoleProtectedRoute allowedRoles={['super_admin']}>
                            <AdminUsersSecurityPage />
                          </RoleProtectedRoute>
                        }
                      />
                      <Route
                        path="*"
                        element={<Navigate to="/admin" replace />}
                      />
                    </Route>
                  </Route>
                </Routes>
              </Suspense>
            </BrowserRouter>
          </BookingModalProvider>
        </AdminAuthProvider>
      </CurrencyProvider>
    </SettingsProvider>
  );
}

export default App;

import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { SettingsProvider } from '@/context/SettingsContext';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { BookingModalProvider } from '@/context/BookingModalContext';
import { AdminAuthProvider } from '@/context/AdminAuthContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute';
import { Home } from '@/pages/Home';
import { NotFoundPage } from '@/pages/NotFoundPage';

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

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream text-forest">
      <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
    </div>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <CurrencyProvider>
        <AdminAuthProvider>
          <BookingModalProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  {/* Public Eco-Luxury Resort Website */}
                  <Route element={<PublicLayout />}>
                    <Route path="/" element={<Home />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>

                  {/* Admin Login */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />

                  {/* Protected Admin Panel */}
                  <Route element={<ProtectedAdminRoute />}>
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<AdminDashboardPage />} />
                      <Route path="cabanas" element={<AdminCabanasPage />} />
                      <Route path="bookings" element={<AdminBookingsPage />} />
                      <Route
                        path="experiences"
                        element={<AdminExperiencesPage />}
                      />
                      <Route
                        path="attractions"
                        element={<AdminExperiencesPage />}
                      />
                      <Route path="gallery" element={<AdminGalleryPage />} />
                      <Route path="settings" element={<AdminSettingsPage />} />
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

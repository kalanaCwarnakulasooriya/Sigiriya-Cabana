import type { AdminRole } from '@/types';

export interface RoleMeta {
  value: AdminRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  sidebarBadgeClass: string;
}

export const ROLE_META: Record<AdminRole, RoleMeta> = {
  super_admin: {
    value: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description:
      'Full unrestricted access to all tabs, pricing, property settings, user management, and security audit logs.',
    badgeClass: 'border-[#C88A55]/40 bg-forest text-[#F5F2EB]',
    sidebarBadgeClass: 'border-[#C88A55]/45 bg-[#C88A55]/20 text-[#E3CC99]',
  },
  reservation_manager: {
    value: 'reservation_manager',
    label: 'Reservation Manager',
    shortLabel: 'Reservations',
    description:
      'Access to Dashboard, Bookings & Calendar (approve, cancel, manual date blocks), and toggling Cabana availability.',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    sidebarBadgeClass: 'border-emerald-400/35 bg-emerald-400/15 text-emerald-200',
  },
  content_editor: {
    value: 'content_editor',
    label: 'Content Editor',
    shortLabel: 'Content Editor',
    description:
      'Access to Gallery and Attractions & Add-ons only. Restricted from bookings, revenue figures, settings, and users.',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
    sidebarBadgeClass: 'border-sky-400/35 bg-sky-400/15 text-sky-200',
  },
};

export const ADMIN_ROLE_OPTIONS: readonly RoleMeta[] = [
  ROLE_META.super_admin,
  ROLE_META.reservation_manager,
  ROLE_META.content_editor,
];

export const getRoleMeta = (role?: AdminRole): RoleMeta =>
  ROLE_META[role || 'super_admin'] ?? ROLE_META.super_admin;

export const getDefaultAdminRoute = (role?: AdminRole): string => {
  if (role === 'content_editor') {
    return '/admin/gallery';
  }
  return '/admin';
};

export const hasRoleAccess = (
  userRole: AdminRole | undefined,
  allowedRoles: readonly AdminRole[]
): boolean => {
  const effectiveRole: AdminRole = userRole || 'super_admin';
  return allowedRoles.includes(effectiveRole);
};

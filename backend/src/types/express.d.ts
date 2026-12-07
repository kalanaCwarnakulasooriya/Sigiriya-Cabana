import type { AdminRole, AdminStatus } from '../models/Admin';

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: AdminRole;
  status: AdminStatus;
  mustChangePassword: boolean;
  isPrimarySuperAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      admin?: AuthenticatedAdmin;
    }
  }
}

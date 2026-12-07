import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env';
import { Admin, AdminRole } from '../models';
import { AppError } from '../utils/AppError';

export const ACCESS_COOKIE_NAME = 'jl_access_token';
export const REFRESH_COOKIE_NAME = 'jl_refresh_token';

interface AdminAccessTokenPayload extends JwtPayload {
  id: string;
  username: string;
  role?: AdminRole;
  type?: string;
}

export const authenticateAdmin = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const cookieToken =
      typeof req.cookies?.[ACCESS_COOKIE_NAME] === 'string'
        ? req.cookies[ACCESS_COOKIE_NAME].trim()
        : '';

    if (!cookieToken) {
      throw new AppError(
        'Authentication required. Please sign in to continue.',
        401
      );
    }

    const decoded = jwt.verify(
      cookieToken,
      env.jwtSecret
    ) as AdminAccessTokenPayload;

    if (
      !decoded ||
      typeof decoded.id !== 'string' ||
      (decoded.type && decoded.type !== 'access')
    ) {
      throw new AppError('Invalid authentication token.', 401);
    }

    const admin = await Admin.findById(decoded.id)
      .select(
        '_id username fullName email role status mustChangePassword isPrimarySuperAdmin'
      )
      .lean();

    if (!admin) {
      throw new AppError('Admin account no longer exists.', 401);
    }

    if (admin.status === 'suspended') {
      throw new AppError(
        'Your admin account has been suspended. Please contact a Super Admin.',
        403
      );
    }

    req.admin = {
      id: String(admin._id),
      username: admin.username,
      fullName: admin.fullName || admin.username,
      email: admin.email || env.adminDefaultEmail,
      role: (admin.role as AdminRole) || 'super_admin',
      status: admin.status || 'active',
      mustChangePassword: Boolean(admin.mustChangePassword),
      isPrimarySuperAdmin:
        Boolean(admin.isPrimarySuperAdmin) || admin.username === 'admin',
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole = (...allowedRoles: AdminRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.admin) {
      next(new AppError('Authentication required.', 401));
      return;
    }

    if (req.admin.mustChangePassword) {
      next(
        new AppError(
          'Password update required. Please set your personal strong password before continuing.',
          403,
          { mustChangePassword: true }
        )
      );
      return;
    }

    if (!allowedRoles.includes(req.admin.role)) {
      next(
        new AppError(
          'Access denied. Your assigned role does not have permission for this action.',
          403
        )
      );
      return;
    }

    next();
  };
};

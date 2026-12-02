import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env';
import { Admin } from '../models';
import { AppError } from '../utils/AppError';

interface AdminTokenPayload extends JwtPayload {
  id: string;
  username: string;
}

export const authenticateAdmin = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Missing Bearer token.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required. Empty token.', 401);
    }

    const decoded = jwt.verify(token, env.jwtSecret) as AdminTokenPayload;
    if (!decoded || typeof decoded.id !== 'string') {
      throw new AppError('Invalid authentication token.', 401);
    }

    const admin = await Admin.findById(decoded.id).select('_id username').lean();
    if (!admin) {
      throw new AppError('Admin account no longer exists.', 401);
    }

    req.admin = {
      id: String(admin._id),
      username: admin.username,
    };

    next();
  } catch (error) {
    next(error);
  }
};

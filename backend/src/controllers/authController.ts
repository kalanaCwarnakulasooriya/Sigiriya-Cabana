import bcrypt from 'bcryptjs';
import { Request, Response } from 'express';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { Admin } from '../models';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';

const signAdminToken = (id: string, username: string): string => {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign({ id, username }, env.jwtSecret, options);
};

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { username, password } = req.body as {
    username?: string;
    password?: string;
  };

  if (!username || !password) {
    throw new AppError('Username and password are required.', 400);
  }

  const admin = await Admin.findOne({
    username: username.trim().toLowerCase(),
  }).select('+passwordHash');

  if (!admin) {
    throw new AppError('Invalid username or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, admin.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid username or password.', 401);
  }

  const token = signAdminToken(String(admin._id), admin.username);

  res.status(200).json({
    success: true,
    data: {
      token,
      admin: {
        id: String(admin._id),
        username: admin.username,
      },
    },
  });
});

export const getCurrentAdmin = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.admin) {
      throw new AppError('Not authenticated.', 401);
    }

    res.status(200).json({
      success: true,
      data: {
        admin: req.admin,
      },
    });
  }
);

export const changePassword = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.admin) {
      throw new AppError('Not authenticated.', 401);
    }

    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!currentPassword || !newPassword) {
      throw new AppError(
        'Both currentPassword and newPassword are required.',
        400
      );
    }

    if (newPassword.length < 6) {
      throw new AppError(
        'New password must be at least 6 characters long.',
        400
      );
    }

    if (currentPassword === newPassword) {
      throw new AppError(
        'New password must be different from the current password.',
        400
      );
    }

    const admin = await Admin.findById(req.admin.id).select('+passwordHash');
    if (!admin) {
      throw new AppError('Admin account not found.', 404);
    }

    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash
    );
    if (!isCurrentValid) {
      throw new AppError('Current password is incorrect.', 401);
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 12);
    await admin.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  }
);

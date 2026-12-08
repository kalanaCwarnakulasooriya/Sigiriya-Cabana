import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import { Admin, DEFAULT_SETTINGS, Settings } from './models';

/**
 * Safe, idempotent bootstrap seed script.
 * - Preserves the existing Primary Super Admin account (e.g. `kalana` / `support@junglelifesigiriya.com`).
 * - Ensures a singleton Settings document exists without overwriting admin edits.
 * - Never creates fake bookings, fake inquiries, or overwrites live property content.
 * - For initial property content + Cloudinary image migration, run `npm run migrate:initial`.
 */
export const seedDatabase = async (): Promise<void> => {
  // 1. Preserve existing Primary Super Admin (or bootstrap only on an empty Admin collection)
  const existingSuperAdmin = await Admin.findOne({
    $or: [{ isPrimarySuperAdmin: true }, { role: 'super_admin' }],
  }).sort({ isPrimarySuperAdmin: -1, createdAt: 1 });

  if (!existingSuperAdmin) {
    const initialUsername = (process.env.ADMIN_USERNAME || 'kalana')
      .trim()
      .toLowerCase();
    const initialPassword = process.env.ADMIN_INITIAL_PASSWORD || 'ChangeMe123!';
    const passwordHash = await bcrypt.hash(initialPassword, 12);

    await Admin.create({
      fullName: 'Primary Super Admin',
      username: initialUsername,
      email: env.adminDefaultEmail,
      role: 'super_admin',
      status: 'active',
      mustChangePassword: false,
      isPrimarySuperAdmin: true,
      passwordHash,
    });
    console.log(
      `[Seed] Created Primary Super Admin (${initialUsername} / ${env.adminDefaultEmail})`
    );
  } else {
    let adminDirty = false;
    if (!existingSuperAdmin.isPrimarySuperAdmin) {
      existingSuperAdmin.isPrimarySuperAdmin = true;
      adminDirty = true;
    }
    if (!existingSuperAdmin.email) {
      existingSuperAdmin.email = env.adminDefaultEmail;
      adminDirty = true;
    }
    if (!existingSuperAdmin.role) {
      existingSuperAdmin.role = 'super_admin';
      adminDirty = true;
    }
    if (!existingSuperAdmin.status) {
      existingSuperAdmin.status = 'active';
      adminDirty = true;
    }
    if (adminDirty) {
      await existingSuperAdmin.save();
    }
    console.log(
      `[Seed] Preserved existing Super Admin "${existingSuperAdmin.username}" (${existingSuperAdmin.email}) — skipping`
    );
  }

  // 2. Ensure singleton Settings exists without overwriting existing admin edits
  const existingSettings = await Settings.findOne();
  if (!existingSettings) {
    await Settings.create({
      ...DEFAULT_SETTINGS,
      hasSeededAttractions: true,
      hasSeededGallery: true,
    });
    console.log('[Seed] Created initial singleton Site Settings');
  } else {
    console.log('[Seed] Site Settings already exist — skipping');
  }
};

const runSeedScript = async (): Promise<void> => {
  try {
    await connectDatabase();
    await seedDatabase();
    console.log('[Seed] Database bootstrap completed safely (no fake bookings/inquiries created).');
  } catch (error) {
    console.error('[Seed] Error seeding database:', error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
};

if (require.main === module) {
  void runSeedScript();
}

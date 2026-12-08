import { v2 as cloudinary } from 'cloudinary';
import fs from 'fs/promises';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { env } from '../config/env';
import {
  Admin,
  Attraction,
  Booking,
  Cabana,
  DEFAULT_ATTRACTIONS,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_SETTINGS,
  Experience,
  GalleryItem,
  ICabana,
  Settings,
} from '../models';
import {
  CLOUDINARY_FOLDER,
  isCloudinaryConfigured,
} from '../services/cloudinaryService';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const FRONTEND_PUBLIC_DIR = path.join(REPO_ROOT, 'frontend', 'public');

const INITIAL_CABANAS: ICabana[] = [
  {
    name: 'Kumbuk Forest Cabana',
    slug: 'kumbuk-forest-cabana',
    tagline:
      'Secluded ground-level teak and stone sanctuary immersed in Sigiriya’s lush forest wilderness',
    description:
      'Handcrafted from sustainably reclaimed timber and natural stone, Kumbuk Forest Cabana sits peacefully on a secluded woodland plot just minutes from Sigiriya Lion Rock. Wake to birdsong across the forest, relax on your private shaded veranda, and enjoy complimentary single-estate Ceylon bed tea.',
    priceUSD: 240,
    priceLKR: 72000,
    maxGuests: 2,
    amenities: [
      'Private Plunge Pool',
      'Private Forest Veranda',
      'Lush Jungle Garden View',
      'King Four-Poster Organic Linen Bed',
      'Outdoor Monsoon Rain Shower',
      'Solar-Powered Whisper A/C',
      'Complimentary Morning Ceylon Bed Tea',
      'High-Speed Starlink Wi-Fi',
      'Artisanal Ceylon Tea & Espresso Bar',
    ],
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Available',
  },
  {
    name: 'Tusker Trail Cabana',
    slug: 'tusker-trail-cabana',
    tagline:
      'Intimate ground-level woodland sanctuary inspired by Sigiriya’s wild elephant corridors',
    description:
      'Tucked quietly among native kumbuk and ebony trees, this ground-level eco-cabana pairs warm timber interiors with an open-air garden veranda and zero-plastic luxury.',
    priceUSD: 285,
    priceLKR: 85500,
    maxGuests: 2,
    amenities: [
      'Private Forest Veranda',
      'Lush Jungle Garden View',
      'Hand-Carved Outdoor Copper Soaking Tub',
      'King Canopy Bed with Organic Cotton',
      'Woven Rattan Garden Screens',
      'Solar-Powered Whisper A/C',
      'Complimentary Morning Ceylon Bed Tea',
      'Curated Botanical Bath Rituals',
      'Complimentary Bicycles for Village Trails',
    ],
    images: [
      '/images/kandalama-treehouse-interior.jpg',
      'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Coming Soon',
  },
  {
    name: 'Banyan Shade Cabana',
    slug: 'banyan-shade-cabana',
    tagline:
      'Spacious ground-level forest pavilion framed by ancient woodland shade',
    description:
      'Our largest ground-level sanctuary blends tropical Sri Lankan architecture with serene forest seclusion—crafted for unhurried mornings, birdsong, and peaceful woodland evenings.',
    priceUSD: 350,
    priceLKR: 105000,
    maxGuests: 4,
    amenities: [
      'Private Forest Veranda',
      'Lush Jungle Garden View',
      'Infinity-Edge Salt Plunge Pool',
      'Two Ground-Level Sleeping Pavilions (1 King + 2 Daybeds)',
      'Garden Rain Shower & Deep Stone Bath',
      'Solar-Powered Whisper A/C',
      'Complimentary Morning Ceylon Bed Tea',
      'Dedicated Personal Butler Service',
      'High-Speed Starlink Wi-Fi',
    ],
    images: [
      'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80',
      '/images/ceylon-bed-tea-veranda.jpg',
    ],
    status: 'Coming Soon',
  },
];

interface UploadedAssetRecord {
  localRef: string;
  publicId: string;
  secureUrl: string;
}

const uploadedCache = new Map<string, UploadedAssetRecord>();

const isLocalImagePath = (ref: string): boolean => {
  const trimmed = ref.trim();
  return trimmed.startsWith('/images/') || trimmed.startsWith('/uploads/');
};

const resolveLocalFilePath = (ref: string): string | null => {
  const trimmed = ref.trim();
  if (trimmed.startsWith('/images/')) {
    return path.join(FRONTEND_PUBLIC_DIR, trimmed.replace(/^\/+/, ''));
  }
  if (trimmed.startsWith('/uploads/')) {
    return path.join(env.uploadsDir, path.basename(trimmed));
  }
  return null;
};

const toPublicIdSlug = (ref: string): string => {
  const base = path.basename(ref, path.extname(ref));
  return base
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const migrateImageUrlIfLocal = async (imageUrl: string): Promise<string> => {
  const trimmed = (imageUrl || '').trim();
  if (!trimmed || !isLocalImagePath(trimmed)) {
    return trimmed;
  }

  const cached = uploadedCache.get(trimmed);
  if (cached) {
    return cached.secureUrl;
  }

  const diskPath = resolveLocalFilePath(trimmed);
  if (!diskPath) {
    throw new Error(`Unsupported local image path: ${trimmed}`);
  }

  try {
    await fs.access(diskPath);
  } catch {
    throw new Error(`Referenced local image file not found on disk: ${diskPath}`);
  }

  const publicId = toPublicIdSlug(trimmed);
  const result = await cloudinary.uploader.upload(diskPath, {
    folder: CLOUDINARY_FOLDER,
    public_id: publicId,
    overwrite: false,
    unique_filename: false,
    resource_type: 'image',
  });

  const record: UploadedAssetRecord = {
    localRef: trimmed,
    publicId: result.public_id,
    secureUrl: result.secure_url,
  };
  uploadedCache.set(trimmed, record);
  console.log(
    `[Cloudinary] Uploaded ${trimmed} -> public_id="${record.publicId}" url="${record.secureUrl}"`
  );
  return record.secureUrl;
};

const runMigration = async (): Promise<void> => {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary credentials are not configured in backend/.env. Aborting migration.'
    );
  }

  cloudinary.config({
    cloud_name: env.cloudinaryCloudName,
    api_key: env.cloudinaryApiKey,
    api_secret: env.cloudinaryApiSecret,
    secure: true,
  });

  console.log(
    `[Migration] Starting idempotent migration -> Cloudinary (${env.cloudinaryCloudName}/${CLOUDINARY_FOLDER}) & MongoDB`
  );

  await connectDatabase();

  // 1. Consolidate / ensure singleton Site Settings
  const existingSettingsDocs = await Settings.find().sort({ createdAt: 1 });
  let primarySettings = existingSettingsDocs[0];
  if (!primarySettings) {
    const heroImage = await migrateImageUrlIfLocal(DEFAULT_SETTINGS.heroImage);
    primarySettings = await Settings.create({
      ...DEFAULT_SETTINGS,
      heroImage,
      hasSeededAttractions: true,
      hasSeededGallery: true,
    });
    console.log('[Migration] Created initial Settings document.');
  } else {
    let settingsDirty = false;
    const migratedHero = await migrateImageUrlIfLocal(primarySettings.heroImage);
    if (migratedHero !== primarySettings.heroImage) {
      primarySettings.heroImage = migratedHero;
      settingsDirty = true;
    }
    if (!primarySettings.hasSeededAttractions) {
      primarySettings.hasSeededAttractions = true;
      settingsDirty = true;
    }
    if (!primarySettings.hasSeededGallery) {
      primarySettings.hasSeededGallery = true;
      settingsDirty = true;
    }
    if (settingsDirty) {
      await primarySettings.save();
    }

    // Remove accidental duplicate Settings docs (preserving the primary doc)
    if (existingSettingsDocs.length > 1) {
      const duplicateIds = existingSettingsDocs.slice(1).map((doc) => doc._id);
      await Settings.deleteMany({ _id: { $in: duplicateIds } });
      console.log(
        `[Migration] Consolidated ${duplicateIds.length} duplicate Settings document(s) into canonical singleton.`
      );
    }
  }

  // 2. Cabanas — upsert missing initial cabanas & migrate local image URLs on all cabanas
  let cabanasInserted = 0;
  let cabanasUpdated = 0;

  for (const seedCabana of INITIAL_CABANAS) {
    const existing = await Cabana.findOne({ slug: seedCabana.slug });
    if (!existing) {
      const migratedImages: string[] = [];
      for (const img of seedCabana.images) {
        migratedImages.push(await migrateImageUrlIfLocal(img));
      }
      await Cabana.create({
        ...seedCabana,
        images: migratedImages,
      });
      cabanasInserted += 1;
      console.log(`[Migration] Inserted missing cabana: ${seedCabana.name}`);
    }
  }

  const allCabanas = await Cabana.find().sort({ createdAt: 1 });
  for (const cabana of allCabanas) {
    let dirty = false;
    const nextImages: string[] = [];
    for (const img of cabana.images) {
      const migrated = await migrateImageUrlIfLocal(img);
      if (migrated !== img) dirty = true;
      nextImages.push(migrated);
    }
    if (dirty) {
      cabana.images = nextImages;
      await cabana.save();
      cabanasUpdated += 1;
      console.log(
        `[Migration] Migrated local images to Cloudinary on cabana: ${cabana.name}`
      );
    }
  }

  // 3. Nearby Attractions — insert if empty, otherwise preserve edits & migrate any local images
  let attractionsInserted = 0;
  let attractionsUpdated = 0;
  const existingAttractionsCount = await Attraction.countDocuments();
  if (existingAttractionsCount === 0) {
    for (const attr of DEFAULT_ATTRACTIONS) {
      const imageUrl = await migrateImageUrlIfLocal(attr.imageUrl);
      await Attraction.create({ ...attr, imageUrl });
      attractionsInserted += 1;
    }
    console.log(
      `[Migration] Inserted ${attractionsInserted} initial nearby attractions.`
    );
  } else {
    const attractions = await Attraction.find().sort({ sortOrder: 1, createdAt: 1 });
    for (const attr of attractions) {
      const migrated = await migrateImageUrlIfLocal(attr.imageUrl);
      if (migrated !== attr.imageUrl) {
        attr.imageUrl = migrated;
        await attr.save();
        attractionsUpdated += 1;
        console.log(
          `[Migration] Migrated local image on attraction: ${attr.title}`
        );
      }
    }
  }

  // 4. Gallery Items — insert if empty, otherwise preserve edits & migrate any local images
  let galleryInserted = 0;
  let galleryUpdated = 0;
  const existingGalleryCount = await GalleryItem.countDocuments();
  if (existingGalleryCount === 0) {
    for (const item of DEFAULT_GALLERY_ITEMS) {
      const imageUrl = await migrateImageUrlIfLocal(item.imageUrl);
      await GalleryItem.create({ ...item, imageUrl });
      galleryInserted += 1;
    }
    console.log(
      `[Migration] Inserted ${galleryInserted} initial gallery items.`
    );
  } else {
    const galleryItems = await GalleryItem.find().sort({
      sortOrder: 1,
      createdAt: 1,
    });
    for (const item of galleryItems) {
      const migrated = await migrateImageUrlIfLocal(item.imageUrl);
      if (migrated !== item.imageUrl) {
        item.imageUrl = migrated;
        await item.save();
        galleryUpdated += 1;
        console.log(
          `[Migration] Migrated local image on gallery item: ${item.title}`
        );
      }
    }
  }

  // 5. Verification Audit — confirm zero local /images/ or /uploads/ paths remain in MongoDB
  const [
    finalSettings,
    finalCabanas,
    finalAttractions,
    finalGallery,
    finalExperiencesCount,
    finalAdmins,
    finalBookingsCount,
  ] = await Promise.all([
    Settings.find().lean(),
    Cabana.find().lean(),
    Attraction.find().lean(),
    GalleryItem.find().lean(),
    Experience.countDocuments(),
    Admin.find().select('username email role isPrimarySuperAdmin').lean(),
    Booking.countDocuments(),
  ]);

  const remainingLocalRefs: string[] = [];
  for (const s of finalSettings) {
    if (isLocalImagePath(s.heroImage || '')) {
      remainingLocalRefs.push(`settings.heroImage=${s.heroImage}`);
    }
  }
  for (const c of finalCabanas) {
    for (const img of c.images || []) {
      if (isLocalImagePath(img)) {
        remainingLocalRefs.push(`cabana[${c.slug}]=${img}`);
      }
    }
  }
  for (const a of finalAttractions) {
    if (isLocalImagePath(a.imageUrl || '')) {
      remainingLocalRefs.push(`attraction[${a.title}]=${a.imageUrl}`);
    }
  }
  for (const g of finalGallery) {
    if (isLocalImagePath(g.imageUrl || '')) {
      remainingLocalRefs.push(`gallery[${g.title}]=${g.imageUrl}`);
    }
  }

  console.log('\n========== MIGRATION SUMMARY ==========');
  console.log(
    JSON.stringify(
      {
        cloudinaryCloud: env.cloudinaryCloudName,
        cloudinaryFolder: CLOUDINARY_FOLDER,
        uploadedAssetsCount: uploadedCache.size,
        uploadedAssets: Array.from(uploadedCache.values()),
        mongodb: {
          settingsCount: finalSettings.length,
          cabanasCount: finalCabanas.length,
          cabanasInserted,
          cabanasUpdated,
          attractionsCount: finalAttractions.length,
          attractionsInserted,
          attractionsUpdated,
          galleryCount: finalGallery.length,
          galleryInserted,
          galleryUpdated,
          experiencesCount: finalExperiencesCount,
          bookingsCount: finalBookingsCount,
          admins: finalAdmins.map((a) => ({
            username: a.username,
            email: a.email,
            role: a.role,
          })),
        },
        remainingLocalRefs,
      },
      null,
      2
    )
  );
  console.log('=======================================\n');

  if (remainingLocalRefs.length > 0) {
    throw new Error(
      `Migration incomplete — local image paths still present: ${remainingLocalRefs.join(', ')}`
    );
  }
};

const main = async (): Promise<void> => {
  try {
    await runMigration();
    console.log('[Migration] Completed cleanly with 0 local image paths remaining.');
  } catch (error) {
    console.error('[Migration] Failed:', error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
};

if (require.main === module) {
  void main();
}

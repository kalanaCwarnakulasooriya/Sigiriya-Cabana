import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './config/db';
import {
  Admin,
  Cabana,
  DEFAULT_SETTINGS,
  ICabana,
  LEGACY_DEFAULT_HERO_IMAGE,
  LEGACY_DEFAULT_HERO_SUBTITLE,
  Settings,
} from './models';

const LEGACY_OCEAN_VILLA_IMAGE =
  'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=1400&q=80';
const JUNGLE_VILLA_IMAGE =
  'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
const JUNGLE_VILLA_POOL_IMAGE =
  'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80';

const SEED_CABANAS: ICabana[] = [
  {
    name: 'Lion Rock Canopy Cabana',
    slug: 'lion-rock-canopy-cabana',
    tagline: 'Private plunge pool & unobstructed morning views of Sigiriya Rock',
    description:
      'Handcrafted from sustainably reclaimed Burma teak and breathable natural stone, Lion Rock Canopy Cabana floats above a serene wilderness buffer just minutes from the ancient Sigiriya fortress. Wake to peacocks calling across the misty canopy, cool off in your private granite plunge pool, and unwind under an open-air monsoon rain shower framed by native frangipani trees. Includes daily organic Sri Lankan breakfast served on your timber veranda.',
    priceUSD: 240,
    priceLKR: 72000,
    maxGuests: 3,
    amenities: [
      'Private Plunge Pool',
      'Sigiriya Rock View Deck',
      'King Four-Poster Organic Linen Bed',
      'Outdoor Monsoon Rain Shower',
      'Solar-Powered Whisper A/C',
      'Complimentary Organic Ceylon Breakfast',
      'High-Speed Starlink Wi-Fi',
      'Artisanal Ceylon Tea & Espresso Bar',
      'Private Yoga & Meditation Veranda',
    ],
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Available',
  },
  {
    name: 'Kandalama Mist Treehouse',
    slug: 'kandalama-mist-treehouse',
    tagline: 'Elevated timber sanctuary suspended in the jungle treetops',
    description:
      'Designed for couples seeking pure seclusion, Kandalama Mist Treehouse rises gracefully among century-old kumbuk and ebony trees. Floor-to-ceiling woven rattan screens open completely onto a wraparound stargazing deck with a hand-carved copper soaking tub. Engineered with passive cross-ventilation, rainwater harvesting, and zero-plastic eco-luxury details throughout.',
    priceUSD: 285,
    priceLKR: 85500,
    maxGuests: 2,
    amenities: [
      'Elevated Jungle Canopy Deck',
      'Hand-Carved Outdoor Copper Soaking Tub',
      'King Canopy Bed with Organic Cotton',
      '360° Retractable Rattan Screens',
      'Solar-Powered Whisper A/C',
      'Complimentary Organic Ceylon Breakfast',
      'Private Telescope for Stargazing',
      'Curated Botanical Bath Rituals',
      'Complimentary Bicycles for Village Trails',
    ],
    images: [
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Coming Soon',
  },
  {
    name: 'Pidurangala Horizon Villa',
    slug: 'pidurangala-horizon-villa',
    tagline: 'Expansive architectural eco-pavilion overlooking sacred forest ridges',
    description:
      'Our largest sanctuary, Pidurangala Horizon Villa blends Sri Lankan tropical modernism with earthen lime-plaster walls, a shaded infinity-edge salt plunge pool, and dual indoor-outdoor lounging pavilions. Tailored for families or small retreats, it features a dedicated dining deck for private wood-fired Sri Lankan rice & curry dinners beneath a canopy of stars.',
    priceUSD: 350,
    priceLKR: 105000,
    maxGuests: 4,
    amenities: [
      'Infinity-Edge Salt Plunge Pool',
      'Panoramic Pidurangala Ridge Views',
      'Two Sleeping Pavilions (1 King + 2 Daybeds)',
      'Private Outdoor Dining Pavilion',
      'Garden Rain Shower & Deep Stone Bath',
      'Solar-Powered Whisper A/C',
      'Complimentary Organic Ceylon Breakfast',
      'Dedicated Personal Butler Service',
      'High-Speed Starlink Wi-Fi',
    ],
    images: [
      JUNGLE_VILLA_IMAGE,
      JUNGLE_VILLA_POOL_IMAGE,
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Coming Soon',
  },
];

export const seedDatabase = async (): Promise<void> => {
  // 1. Seed default Admin (admin / admin123)
  const existingAdmin = await Admin.findOne({ username: 'admin' });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('admin123', 12);
    await Admin.create({
      username: 'admin',
      passwordHash,
    });
    console.log('[Seed] Created default admin account (admin / admin123)');
  } else {
    console.log('[Seed] Admin account "admin" already exists — skipping');
  }

  // 2. Seed singleton Settings
  const existingSettings = await Settings.findOne();
  if (!existingSettings) {
    await Settings.create(DEFAULT_SETTINGS);
    console.log('[Seed] Created default site settings');
  } else {
    let settingsUpdated = false;
    if (existingSettings.heroImage === LEGACY_DEFAULT_HERO_IMAGE) {
      existingSettings.heroImage = DEFAULT_SETTINGS.heroImage;
      settingsUpdated = true;
    }
    if (existingSettings.heroSubtitle === LEGACY_DEFAULT_HERO_SUBTITLE) {
      existingSettings.heroSubtitle = DEFAULT_SETTINGS.heroSubtitle;
      settingsUpdated = true;
    }
    if (settingsUpdated) {
      await existingSettings.save();
      console.log('[Seed] Upgraded legacy default hero settings');
    } else {
      console.log('[Seed] Site settings already exist — skipping');
    }
  }

  // 3. Seed 3 Sigiriya Cabanas (idempotent by slug)
  for (const cabanaData of SEED_CABANAS) {
    const existing = await Cabana.findOne({ slug: cabanaData.slug });
    if (!existing) {
      await Cabana.create(cabanaData);
      console.log(
        `[Seed] Created cabana: ${cabanaData.name} (${cabanaData.status})`
      );
    } else if (existing.images.includes(LEGACY_OCEAN_VILLA_IMAGE)) {
      existing.images = existing.images.map((img) =>
        img === LEGACY_OCEAN_VILLA_IMAGE ? JUNGLE_VILLA_IMAGE : img
      );
      await existing.save();
      console.log(
        `[Seed] Replaced legacy ocean placeholder photo on "${cabanaData.name}"`
      );
    } else {
      console.log(
        `[Seed] Cabana "${cabanaData.name}" already exists — skipping`
      );
    }
  }
};

const runSeedScript = async (): Promise<void> => {
  try {
    await connectDatabase();
    await seedDatabase();
    console.log('[Seed] Database seeding completed successfully.');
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

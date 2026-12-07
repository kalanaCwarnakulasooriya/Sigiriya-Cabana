import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';
import {
  Admin,
  Attraction,
  Cabana,
  DEFAULT_ATTRACTIONS,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_SETTINGS,
  GalleryItem,
  ICabana,
  LEGACY_DEFAULT_CONTACT_EMAIL,
  LEGACY_DEFAULT_HERO_IMAGE,
  LEGACY_DEFAULT_HERO_SUBTITLES,
  LEGACY_DEFAULT_HERO_TITLES,
  LEGACY_GALLERY_TITLE_MAP,
  Settings,
} from './models';

const LEGACY_OCEAN_VILLA_IMAGE =
  'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=1400&q=80';
const LEGACY_KANDALAMA_COASTAL_IMAGE =
  'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1400&q=80';
const FOREST_TIMBER_INTERIOR_IMAGE =
  '/images/kandalama-treehouse-interior.jpg';
const JUNGLE_VILLA_IMAGE =
  'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
const JUNGLE_VILLA_POOL_IMAGE =
  'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80';

const UPDATED_BED_TEA_AMENITY = 'Complimentary Morning Ceylon Bed Tea';

const LEGACY_AMENITY_MAP: Record<string, string> = {
  'Complimentary Organic Ceylon Breakfast': UPDATED_BED_TEA_AMENITY,
  'Sigiriya Rock View Deck': 'Private Forest Veranda',
  'Direct Lion Rock View': 'Lush Jungle Garden View',
  'Elevated Jungle Canopy Deck': 'Private Forest Veranda',
  '360° Retractable Rattan Screens': 'Woven Rattan Garden Screens',
  'Panoramic Pidurangala Ridge Views': 'Lush Jungle Garden View',
};

interface SeedCabanaEntry extends ICabana {
  legacySlug?: string;
}

const SEED_CABANAS: SeedCabanaEntry[] = [
  {
    name: 'Kumbuk Forest Cabana',
    slug: 'kumbuk-forest-cabana',
    legacySlug: 'lion-rock-canopy-cabana',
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
      UPDATED_BED_TEA_AMENITY,
      'High-Speed Starlink Wi-Fi',
      'Artisanal Ceylon Tea & Espresso Bar',
    ],
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
      JUNGLE_VILLA_POOL_IMAGE,
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Available',
  },
  {
    name: 'Tusker Trail Cabana',
    slug: 'tusker-trail-cabana',
    legacySlug: 'kandalama-mist-treehouse',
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
      UPDATED_BED_TEA_AMENITY,
      'Curated Botanical Bath Rituals',
      'Complimentary Bicycles for Village Trails',
    ],
    images: [
      FOREST_TIMBER_INTERIOR_IMAGE,
      JUNGLE_VILLA_IMAGE,
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Coming Soon',
  },
  {
    name: 'Banyan Shade Cabana',
    slug: 'banyan-shade-cabana',
    legacySlug: 'pidurangala-horizon-villa',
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
      UPDATED_BED_TEA_AMENITY,
      'Dedicated Personal Butler Service',
      'High-Speed Starlink Wi-Fi',
    ],
    images: [
      JUNGLE_VILLA_IMAGE,
      JUNGLE_VILLA_POOL_IMAGE,
      '/images/ceylon-bed-tea-veranda.jpg',
    ],
    status: 'Coming Soon',
  },
];

export interface NearbyAttractionSeed {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  distance: string;
  travelTime: string;
  bestTime: string;
  image: string;
  mapUrl: string;
}

export const SEED_NEARBY_ATTRACTIONS: NearbyAttractionSeed[] = [
  {
    id: 'sigiriya-lion-rock',
    title: 'Sigiriya Lion Rock',
    subtitle: 'UNESCO World Heritage Fortress',
    description:
      'Ascend the 5th-century sky palace of King Kashyapa past royal water gardens, ancient frescoes, and the sculpted Lion’s Paws for sweeping Cultural Triangle views.',
    distance: '3.5 km away',
    travelTime: '~8 min by tuk-tuk',
    bestTime: 'Early Morning • 6:30 AM',
    image: '/images/sigiriya-lion-rock.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Sigiriya+Lion+Rock+Sri+Lanka',
  },
  {
    id: 'pidurangala-rock',
    title: 'Pidurangala Rock',
    subtitle: 'Panoramic Sunrise Summit',
    description:
      'Walk through a tranquil forest monastery and climb weathered granite boulders before dawn to watch golden morning mist lift off Sigiriya Lion Rock.',
    distance: '5.0 km away',
    travelTime: '~12 min by tuk-tuk',
    bestTime: 'Pre-Dawn • 5:00 AM',
    image: '/images/pidurangala-sunrise.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Pidurangala+Rock+Sri+Lanka',
  },
  {
    id: 'hiriwadunna-village-lake',
    title: 'Hiriwadunna Village & Lake',
    subtitle: 'Rural Lake & Village Life',
    description:
      'Stroll past lotus-filled waters, quiet paddy fields, and traditional catamaran landings for an authentic glimpse of unhurried Sri Lankan countryside living.',
    distance: '8.0 km away',
    travelTime: '~15 min drive',
    bestTime: 'Morning • 8:30 AM',
    image: '/images/hiriwadunna-lake.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Hiriwadunna+Lake+Sri+Lanka',
  },
  {
    id: 'kandalama-reservoir',
    title: 'Kandalama Reservoir',
    subtitle: 'Serene Sunset & Birdwatching',
    description:
      'Unwind beside tranquil mirror-like lake waters framed by emerald hills, where egrets, hornbills, and golden sunset skies reflect across the horizon.',
    distance: '9.0 km away',
    travelTime: '~15 min drive',
    bestTime: 'Golden Hour • 5:00 PM',
    image: '/images/kandalama-reservoir.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Kandalama+Reservoir+Sri+Lanka',
  },
  {
    id: 'kaludiya-pokuna',
    title: 'Kaludiya Pokuna Forest Monastery',
    subtitle: 'Ancient Jungle Monastery',
    description:
      'Wander among serene 2nd-century stone ruins and a still dark-water rock pond tucked deep inside a peaceful, uncrowded dry-zone forest reserve.',
    distance: '11 km away',
    travelTime: '~18 min drive',
    bestTime: 'Morning • 8:00 AM',
    image: '/images/kaludiya-pokuna.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Kaludiya+Pokuna+Forest+Monastery',
  },
  {
    id: 'dambulla-cave-temple',
    title: 'Dambulla Cave Temple',
    subtitle: 'UNESCO Golden Rock Temple',
    description:
      'Explore Sri Lanka’s largest and best-preserved cave monastery complex, featuring five sacred rock sanctuaries adorned with centuries-old murals and statues.',
    distance: '17 km away',
    travelTime: '~25 min drive',
    bestTime: 'Morning • 8:30 AM',
    image: '/images/dambulla-cave-temple.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Dambulla+Cave+Temple+Sri+Lanka',
  },
  {
    id: 'hurulu-eco-park',
    title: 'Hurulu Eco Park',
    subtitle: 'Forest Elephant Jeep Safari',
    description:
      'Traverse shaded red-earth tracks through a dry-zone evergreen biosphere reserve renowned for intimate sightings of migrating wild Asian elephant herds.',
    distance: '18 km away',
    travelTime: '~25 min drive',
    bestTime: 'Afternoon • 2:30 PM',
    image: '/images/hurulu-eco-park.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Hurulu+Eco+Park+Sri+Lanka',
  },
  {
    id: 'minneriya-national-park',
    title: 'Minneriya National Park',
    subtitle: 'The Great Elephant Gathering',
    description:
      'Witness one of Asia’s most remarkable seasonal wildlife spectacles as large wild elephant herds gather along the lush grasslands of the ancient reservoir.',
    distance: '22 km away',
    travelTime: '~35 min drive',
    bestTime: 'Afternoon • 2:30 PM',
    image:
      'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=1200&q=80',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Minneriya+National+Park+Sri+Lanka',
  },
  {
    id: 'ritigala-forest-monastery',
    title: 'Ritigala Forest Monastery',
    subtitle: 'Mystical Mountain Ruins',
    description:
      'Follow ancient moss-draped granite stairways and stone bridges through a cool, mist-veiled mountain sanctuary rich in rare medicinal flora and solitude.',
    distance: '34 km away',
    travelTime: '~45 min drive',
    bestTime: 'Morning • 8:00 AM',
    image: '/images/ritigala-monastery.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Ritigala+Forest+Monastery+Sri+Lanka',
  },
];

export const seedDatabase = async (): Promise<void> => {
  // 1. Seed default Primary Super Admin (admin / admin123)
  const existingAdmin = await Admin.findOne({ username: 'admin' });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('admin123', 12);
    await Admin.create({
      fullName: 'Primary Super Admin',
      username: 'admin',
      email: env.adminDefaultEmail,
      role: 'super_admin',
      status: 'active',
      mustChangePassword: false,
      isPrimarySuperAdmin: true,
      passwordHash,
    });
    console.log(
      `[Seed] Created primary Super Admin account (admin / admin123, email: ${env.adminDefaultEmail})`
    );
  } else {
    let adminDirty = false;
    if (!existingAdmin.email) {
      existingAdmin.email = env.adminDefaultEmail;
      adminDirty = true;
    }
    if (!existingAdmin.fullName) {
      existingAdmin.fullName = 'Primary Super Admin';
      adminDirty = true;
    }
    if (!existingAdmin.role) {
      existingAdmin.role = 'super_admin';
      adminDirty = true;
    }
    if (!existingAdmin.status) {
      existingAdmin.status = 'active';
      adminDirty = true;
    }
    if (!existingAdmin.isPrimarySuperAdmin) {
      existingAdmin.isPrimarySuperAdmin = true;
      adminDirty = true;
    }
    if (adminDirty) {
      await existingAdmin.save();
      console.log(
        `[Seed] Upgraded primary Super Admin defaults (${env.adminDefaultEmail})`
      );
    } else {
      console.log('[Seed] Primary Super Admin "admin" already exists — skipping');
    }
  }

  // 2. Seed singleton Settings (Jungle Life — Sigiriya, Sri Lanka)
  const existingSettings = await Settings.findOne();
  if (!existingSettings) {
    await Settings.create(DEFAULT_SETTINGS);
    console.log('[Seed] Created default site settings for Jungle Life (Sigiriya, Sri Lanka)');
  } else {
    let settingsUpdated = false;
    if (!existingSettings.whatsappReservations) {
      existingSettings.whatsappReservations =
        existingSettings.whatsappNumber || DEFAULT_SETTINGS.whatsappReservations;
      settingsUpdated = true;
    }
    if (!existingSettings.whatsappHelp) {
      existingSettings.whatsappHelp =
        existingSettings.whatsappNumber || DEFAULT_SETTINGS.whatsappHelp;
      settingsUpdated = true;
    }
    if (!existingSettings.whatsappGulf) {
      existingSettings.whatsappGulf =
        existingSettings.whatsappNumber || DEFAULT_SETTINGS.whatsappGulf;
      settingsUpdated = true;
    }
    if (
      !existingSettings.contactEmail ||
      existingSettings.contactEmail === LEGACY_DEFAULT_CONTACT_EMAIL
    ) {
      existingSettings.contactEmail = DEFAULT_SETTINGS.contactEmail;
      settingsUpdated = true;
    }
    if (
      !existingSettings.heroTitle ||
      (LEGACY_DEFAULT_HERO_TITLES as readonly string[]).includes(
        existingSettings.heroTitle
      )
    ) {
      existingSettings.heroTitle = DEFAULT_SETTINGS.heroTitle;
      settingsUpdated = true;
    }
    if (existingSettings.heroImage === LEGACY_DEFAULT_HERO_IMAGE) {
      existingSettings.heroImage = DEFAULT_SETTINGS.heroImage;
      settingsUpdated = true;
    }
    if (
      !existingSettings.heroSubtitle ||
      (LEGACY_DEFAULT_HERO_SUBTITLES as readonly string[]).includes(
        existingSettings.heroSubtitle
      )
    ) {
      existingSettings.heroSubtitle = DEFAULT_SETTINGS.heroSubtitle;
      settingsUpdated = true;
    }
    if (settingsUpdated) {
      await existingSettings.save();
      console.log('[Seed] Upgraded legacy default brand & hero settings for Jungle Life');
    } else {
      console.log('[Seed] Site settings already exist — skipping');
    }
  }

  // 3. Seed 3 Jungle Life Ground-Level Forest Cabanas in Sigiriya, Sri Lanka (idempotent by slug)
  for (const { legacySlug, ...cabanaData } of SEED_CABANAS) {
    const slugCandidates = legacySlug
      ? [cabanaData.slug, legacySlug]
      : [cabanaData.slug];
    const existing = await Cabana.findOne({ slug: { $in: slugCandidates } });
    if (!existing) {
      await Cabana.create(cabanaData);
      console.log(
        `[Seed] Created cabana: ${cabanaData.name} (${cabanaData.status})`
      );
    } else {
      let updated = false;
      if (legacySlug && existing.slug === legacySlug) {
        existing.name = cabanaData.name;
        existing.slug = cabanaData.slug;
        existing.tagline = cabanaData.tagline;
        existing.description = cabanaData.description;
        existing.amenities = cabanaData.amenities;
        existing.maxGuests = cabanaData.maxGuests;
        updated = true;
      }
      if (
        existing.slug === 'kumbuk-forest-cabana' &&
        existing.maxGuests === 3
      ) {
        existing.maxGuests = 2;
        updated = true;
      }
      if (existing.images.includes(LEGACY_OCEAN_VILLA_IMAGE)) {
        existing.images = existing.images.map((img) =>
          img === LEGACY_OCEAN_VILLA_IMAGE ? JUNGLE_VILLA_IMAGE : img
        );
        updated = true;
      }
      if (existing.images.includes(LEGACY_KANDALAMA_COASTAL_IMAGE)) {
        existing.images = existing.images.map((img) =>
          img === LEGACY_KANDALAMA_COASTAL_IMAGE
            ? FOREST_TIMBER_INTERIOR_IMAGE
            : img
        );
        updated = true;
      }
      const upgradedAmenities = existing.amenities.map(
        (item) => LEGACY_AMENITY_MAP[item] ?? item
      );
      if (
        upgradedAmenities.some((item, idx) => item !== existing.amenities[idx])
      ) {
        existing.amenities = Array.from(new Set(upgradedAmenities));
        updated = true;
      }

      if (updated) {
        await existing.save();
        console.log(
          `[Seed] Upgraded legacy seed content on "${cabanaData.name}"`
        );
      } else {
        console.log(
          `[Seed] Cabana "${cabanaData.name}" already exists — skipping`
        );
      }
    }
  }

  // 4. Seed default Nearby Attractions (if empty)
  const existingAttractionsCount = await Attraction.countDocuments();
  if (existingAttractionsCount === 0) {
    await Attraction.insertMany(DEFAULT_ATTRACTIONS);
    await Settings.updateOne({}, { $set: { hasSeededAttractions: true } });
    console.log(
      `[Seed] Seeded ${DEFAULT_ATTRACTIONS.length} Sigiriya nearby attractions`
    );
  } else {
    console.log('[Seed] Nearby attractions already exist — skipping');
  }

  // 5. Seed default Gallery items (if empty) or upgrade untouched legacy captions
  const existingGalleryCount = await GalleryItem.countDocuments();
  if (existingGalleryCount === 0) {
    await GalleryItem.insertMany(DEFAULT_GALLERY_ITEMS);
    await Settings.updateOne({}, { $set: { hasSeededGallery: true } });
    console.log(
      `[Seed] Seeded ${DEFAULT_GALLERY_ITEMS.length} curated gallery items`
    );
  } else {
    const existingGallery = await GalleryItem.find();
    let upgradedGalleryCount = 0;
    for (const item of existingGallery) {
      const nextTitle = LEGACY_GALLERY_TITLE_MAP[item.title];
      if (nextTitle && nextTitle !== item.title) {
        item.title = nextTitle;
        await item.save();
        upgradedGalleryCount += 1;
      }
    }
    if (upgradedGalleryCount > 0) {
      console.log(
        `[Seed] Upgraded ${upgradedGalleryCount} legacy gallery captions for Jungle Life`
      );
    } else {
      console.log('[Seed] Gallery items already exist — skipping');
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

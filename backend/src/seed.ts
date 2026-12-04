import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './config/db';
import {
  Admin,
  Attraction,
  Cabana,
  DEFAULT_ATTRACTIONS,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_SETTINGS,
  GalleryItem,
  ICabana,
  LEGACY_DEFAULT_HERO_IMAGE,
  LEGACY_DEFAULT_HERO_SUBTITLE,
  Settings,
} from './models';

const LEGACY_OCEAN_VILLA_IMAGE =
  'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=1400&q=80';
const LEGACY_KANDALAMA_COASTAL_IMAGE =
  'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1400&q=80';
const KANDALAMA_FOREST_INTERIOR_IMAGE =
  '/images/kandalama-treehouse-interior.jpg';
const JUNGLE_VILLA_IMAGE =
  'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
const JUNGLE_VILLA_POOL_IMAGE =
  'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80';

const LEGACY_BREAKFAST_AMENITY = 'Complimentary Organic Ceylon Breakfast';
const UPDATED_BED_TEA_AMENITY = 'Complimentary Morning Ceylon Bed Tea';
const LEGACY_LION_ROCK_BREAKFAST_SENTENCE =
  'Includes daily organic Sri Lankan breakfast served on your timber veranda.';
const UPDATED_LION_ROCK_BED_TEA_SENTENCE =
  'Wake up to complimentary single-estate Ceylon bed tea served on your private timber veranda.';

const LEGACY_UPCOMING_DESCRIPTIONS: Record<string, string> = {
  'kandalama-mist-treehouse':
    'Designed for couples seeking pure seclusion, Kandalama Mist Treehouse rises gracefully among century-old kumbuk and ebony trees. Floor-to-ceiling woven rattan screens open completely onto a wraparound stargazing deck with a hand-carved copper soaking tub. Engineered with passive cross-ventilation, rainwater harvesting, and zero-plastic eco-luxury details throughout.',
  'pidurangala-horizon-villa':
    'Our largest sanctuary, Pidurangala Horizon Villa blends Sri Lankan tropical modernism with earthen lime-plaster walls, a shaded infinity-edge salt plunge pool, and dual indoor-outdoor lounging pavilions. Tailored for families or small retreats, it features a dedicated dining deck for private wood-fired Sri Lankan rice & curry dinners beneath a canopy of stars.',
};

const SEED_CABANAS: ICabana[] = [
  {
    name: 'Lion Rock Canopy Cabana',
    slug: 'lion-rock-canopy-cabana',
    tagline: 'Private plunge pool & unobstructed morning views of Sigiriya Rock',
    description:
      'Handcrafted from sustainably reclaimed Burma teak and breathable natural stone, Lion Rock Canopy Cabana floats above a serene wilderness buffer just minutes from the ancient Sigiriya fortress. Wake to peacocks calling across the misty canopy, cool off in your private granite plunge pool, and unwind under an open-air monsoon rain shower framed by native frangipani trees. Wake up to complimentary single-estate Ceylon bed tea served on your private timber veranda.',
    priceUSD: 240,
    priceLKR: 72000,
    maxGuests: 3,
    amenities: [
      'Private Plunge Pool',
      'Sigiriya Rock View Deck',
      'King Four-Poster Organic Linen Bed',
      'Outdoor Monsoon Rain Shower',
      'Solar-Powered Whisper A/C',
      UPDATED_BED_TEA_AMENITY,
      'High-Speed Starlink Wi-Fi',
      'Artisanal Ceylon Tea & Espresso Bar',
      'Private Yoga & Meditation Veranda',
    ],
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
      JUNGLE_VILLA_POOL_IMAGE,
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Available',
  },
  {
    name: 'Kandalama Mist Treehouse',
    slug: 'kandalama-mist-treehouse',
    tagline: 'Elevated timber sanctuary suspended in the jungle treetops',
    description:
      'Suspended among century-old kumbuk and ebony trees, this secluded treehouse opens via woven rattan screens onto a wraparound stargazing deck. Unwind in a hand-carved copper soaking tub with complimentary morning Ceylon bed tea framed by zero-plastic eco-luxury.',
    priceUSD: 285,
    priceLKR: 85500,
    maxGuests: 2,
    amenities: [
      'Elevated Jungle Canopy Deck',
      'Hand-Carved Outdoor Copper Soaking Tub',
      'King Canopy Bed with Organic Cotton',
      '360° Retractable Rattan Screens',
      'Solar-Powered Whisper A/C',
      UPDATED_BED_TEA_AMENITY,
      'Private Telescope for Stargazing',
      'Curated Botanical Bath Rituals',
      'Complimentary Bicycles for Village Trails',
    ],
    images: [
      KANDALAMA_FOREST_INTERIOR_IMAGE,
      JUNGLE_VILLA_IMAGE,
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=1400&q=80',
    ],
    status: 'Coming Soon',
  },
  {
    name: 'Pidurangala Horizon Villa',
    slug: 'pidurangala-horizon-villa',
    tagline: 'Expansive architectural eco-pavilion overlooking sacred forest ridges',
    description:
      'Our largest sanctuary pairs earthen tropical modernism with an infinity-edge salt plunge pool and dual indoor-outdoor lounging pavilions. Wake to complimentary morning Ceylon bed tea on your shaded veranda overlooking the tranquil Sigiriya forest canopy.',
    priceUSD: 350,
    priceLKR: 105000,
    maxGuests: 4,
    amenities: [
      'Infinity-Edge Salt Plunge Pool',
      'Panoramic Pidurangala Ridge Views',
      'Two Sleeping Pavilions (1 King + 2 Daybeds)',
      'Private Timber Veranda Lounge',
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
    } else {
      let updated = false;
      if (existing.images.includes(LEGACY_OCEAN_VILLA_IMAGE)) {
        existing.images = existing.images.map((img) =>
          img === LEGACY_OCEAN_VILLA_IMAGE ? JUNGLE_VILLA_IMAGE : img
        );
        updated = true;
      }
      if (existing.images.includes(LEGACY_KANDALAMA_COASTAL_IMAGE)) {
        existing.images = existing.images.map((img) =>
          img === LEGACY_KANDALAMA_COASTAL_IMAGE
            ? KANDALAMA_FOREST_INTERIOR_IMAGE
            : img
        );
        updated = true;
      }
      if (
        LEGACY_UPCOMING_DESCRIPTIONS[cabanaData.slug] &&
        existing.description === LEGACY_UPCOMING_DESCRIPTIONS[cabanaData.slug]
      ) {
        existing.description = cabanaData.description;
        updated = true;
      }
      if (existing.description.includes(LEGACY_LION_ROCK_BREAKFAST_SENTENCE)) {
        existing.description = existing.description.replace(
          LEGACY_LION_ROCK_BREAKFAST_SENTENCE,
          UPDATED_LION_ROCK_BED_TEA_SENTENCE
        );
        updated = true;
      }
      if (existing.amenities.includes(LEGACY_BREAKFAST_AMENITY)) {
        existing.amenities = existing.amenities.map((item) =>
          item === LEGACY_BREAKFAST_AMENITY ? UPDATED_BED_TEA_AMENITY : item
        );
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

  // 5. Seed default Gallery items (if empty)
  const existingGalleryCount = await GalleryItem.countDocuments();
  if (existingGalleryCount === 0) {
    await GalleryItem.insertMany(DEFAULT_GALLERY_ITEMS);
    await Settings.updateOne({}, { $set: { hasSeededGallery: true } });
    console.log(
      `[Seed] Seeded ${DEFAULT_GALLERY_ITEMS.length} curated gallery items`
    );
  } else {
    console.log('[Seed] Gallery items already exist — skipping');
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

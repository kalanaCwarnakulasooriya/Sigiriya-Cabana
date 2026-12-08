import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  Booking,
  CABANA_STATUSES,
  Cabana,
  CabanaStatus,
  DEFAULT_SETTINGS,
  Settings,
} from '../models';
import { deleteStoredImage } from '../services/cloudinaryService';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { roundCurrency, slugify } from '../utils/pricingUtils';

const COASTAL_IMAGE_REPLACEMENTS: Record<string, string> = {
  'https://images.unsplash.com/photo-1602002418082-a4443e081dd1?auto=format&fit=crop&w=1400&q=80':
    'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80',
  'https://images.unsplash.com/photo-1596394516093-501ba68a0ba6?auto=format&fit=crop&w=1400&q=80':
    '/images/kandalama-treehouse-interior.jpg',
  'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1400&q=80':
    '/images/kandalama-treehouse-interior.jpg',
  'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=1400&q=80':
    '/images/ceylon-bed-tea-veranda.jpg',
  'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1400&q=80':
    'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80',
};

const LEGACY_AMENITY_REPLACEMENTS: Record<string, string> = {
  'Complimentary Organic Ceylon Breakfast':
    'Complimentary Morning Ceylon Bed Tea',
  'Sigiriya Rock View Deck': 'Private Forest Veranda',
  'Direct Lion Rock View': 'Lush Jungle Garden View',
  'Elevated Jungle Canopy Deck': 'Private Forest Veranda',
  '360° Retractable Rattan Screens': 'Woven Rattan Garden Screens',
  'Panoramic Pidurangala Ridge Views': 'Lush Jungle Garden View',
  'Two Sleeping Pavilions (1 King + 2 Daybeds)':
    'Two Ground-Level Sleeping Pavilions (1 King + 2 Daybeds)',
};

const LEGACY_CABANA_MIGRATIONS: Record<
  string,
  {
    name: string;
    slug: string;
    tagline: string;
    description: string;
    amenities: string[];
    maxGuests?: number;
  }
> = {
  'lion-rock-canopy-cabana': {
    name: 'Kumbuk Forest Cabana',
    slug: 'kumbuk-forest-cabana',
    maxGuests: 2,
    tagline:
      'Secluded ground-level teak and stone sanctuary immersed in Sigiriya’s lush forest wilderness',
    description:
      'Handcrafted from sustainably reclaimed timber and natural stone, Kumbuk Forest Cabana sits peacefully on a secluded woodland plot just minutes from Sigiriya Lion Rock. Wake to birdsong across the forest, relax on your private shaded veranda, and enjoy complimentary single-estate Ceylon bed tea.',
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
  },
  'kandalama-mist-treehouse': {
    name: 'Tusker Trail Cabana',
    slug: 'tusker-trail-cabana',
    tagline:
      'Intimate ground-level woodland sanctuary inspired by Sigiriya’s wild elephant corridors',
    description:
      'Tucked quietly among native kumbuk and ebony trees, this ground-level eco-cabana pairs warm timber interiors with an open-air garden veranda and zero-plastic luxury.',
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
  },
  'pidurangala-horizon-villa': {
    name: 'Banyan Shade Cabana',
    slug: 'banyan-shade-cabana',
    tagline:
      'Spacious ground-level forest pavilion framed by ancient woodland shade',
    description:
      'Our largest ground-level sanctuary blends tropical Sri Lankan architecture with serene forest seclusion—crafted for unhurried mornings, birdsong, and peaceful woodland evenings.',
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
  },
};

const LEGACY_DINNER_SENTENCE =
  'Gather on your private deck for wood-fired Sri Lankan dinners beneath the Sigiriya stars.';
const LEGACY_DINNER_SENTENCE_ALT =
  'Tailored for families or small retreats, it features a dedicated dining deck for private wood-fired Sri Lankan rice & curry dinners beneath a canopy of stars.';
const LEGACY_BREAKFAST_SENTENCE =
  'Includes daily organic Sri Lankan breakfast served on your timber veranda.';
const UPDATED_BED_TEA_SENTENCE =
  'Wake up to complimentary single-estate Ceylon bed tea served on your private forest veranda.';
const UPDATED_VILLA_BED_TEA_SENTENCE =
  'Wake to complimentary morning Ceylon bed tea on your shaded ground-level veranda immersed in Sigiriya’s tranquil woodland.';

const isValidStatus = (status: unknown): status is CabanaStatus => {
  return (
    typeof status === 'string' &&
    (CABANA_STATUSES as readonly string[]).includes(status)
  );
};

const getNextStatus = (current: CabanaStatus): CabanaStatus => {
  const index = CABANA_STATUSES.indexOf(current);
  return CABANA_STATUSES[(index + 1) % CABANA_STATUSES.length];
};

export const getAllCabanas = asyncHandler(
  async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {};
    if (req.query.status) {
      if (!isValidStatus(req.query.status)) {
        throw new AppError(
          `Invalid status filter. Allowed values: ${CABANA_STATUSES.join(', ')}.`,
          400
        );
      }
      filter.status = req.query.status;
    }

    const cabanas = await Cabana.find(filter).sort({ createdAt: 1 });

    // Upgrade legacy cabana names/slugs, coastal placeholder photos & outdated view/treehouse copy if still stored
    for (const cabana of cabanas) {
      let dirty = false;

      const migration = LEGACY_CABANA_MIGRATIONS[cabana.slug];
      if (migration) {
        cabana.name = migration.name;
        cabana.slug = migration.slug;
        cabana.tagline = migration.tagline;
        cabana.description = migration.description;
        cabana.amenities = migration.amenities;
        if (migration.maxGuests !== undefined) {
          cabana.maxGuests = migration.maxGuests;
        }
        dirty = true;
      }

      if (cabana.slug === 'kumbuk-forest-cabana' && cabana.maxGuests === 3) {
        cabana.maxGuests = 2;
        dirty = true;
      }

      const upgradedImages = cabana.images.map(
        (img) => COASTAL_IMAGE_REPLACEMENTS[img] ?? img
      );
      if (
        upgradedImages.some((img, idx) => img !== cabana.images[idx])
      ) {
        cabana.images = Array.from(new Set(upgradedImages));
        dirty = true;
      }

      if (cabana.description.includes(LEGACY_BREAKFAST_SENTENCE)) {
        cabana.description = cabana.description.replace(
          LEGACY_BREAKFAST_SENTENCE,
          UPDATED_BED_TEA_SENTENCE
        );
        dirty = true;
      }
      if (cabana.description.includes(LEGACY_DINNER_SENTENCE)) {
        cabana.description = cabana.description.replace(
          LEGACY_DINNER_SENTENCE,
          UPDATED_VILLA_BED_TEA_SENTENCE
        );
        dirty = true;
      }
      if (cabana.description.includes(LEGACY_DINNER_SENTENCE_ALT)) {
        cabana.description = cabana.description.replace(
          LEGACY_DINNER_SENTENCE_ALT,
          UPDATED_VILLA_BED_TEA_SENTENCE
        );
        dirty = true;
      }
      const upgradedAmenities = cabana.amenities.map(
        (a) => LEGACY_AMENITY_REPLACEMENTS[a] ?? a
      );
      if (
        upgradedAmenities.some((a, idx) => a !== cabana.amenities[idx])
      ) {
        cabana.amenities = Array.from(new Set(upgradedAmenities));
        dirty = true;
      }

      if (dirty) {
        await cabana.save();
      }
    }

    res.status(200).json({
      success: true,
      count: cabanas.length,
      data: cabanas,
    });
  }
);

export const getCabanaByIdOrSlug = asyncHandler(
  async (req: Request, res: Response) => {
    const { idOrSlug } = req.params;

    const query = mongoose.Types.ObjectId.isValid(idOrSlug)
      ? { _id: idOrSlug }
      : { slug: idOrSlug.toLowerCase() };

    const cabana = await Cabana.findOne(query);
    if (!cabana) {
      throw new AppError('Cabana not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: cabana,
    });
  }
);

export const createCabana = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      name,
      slug,
      tagline,
      description,
      priceUSD,
      priceLKR,
      maxGuests,
      amenities,
      images,
      status,
    } = req.body as Record<string, unknown>;

    if (typeof name !== 'string' || !name.trim()) {
      throw new AppError('Cabana name is required.', 400);
    }

    const resolvedSlug =
      typeof slug === 'string' && slug.trim() ? slugify(slug) : slugify(name);

    if (!resolvedSlug) {
      throw new AppError('Unable to derive a valid slug from cabana name.', 400);
    }

    const parsedUsd = Number(priceUSD);
    if (!Number.isFinite(parsedUsd) || parsedUsd < 0) {
      throw new AppError('Valid priceUSD is required.', 400);
    }

    let resolvedLkr: number;
    if (priceLKR !== undefined && priceLKR !== null && priceLKR !== '') {
      const parsedLkr = Number(priceLKR);
      if (!Number.isFinite(parsedLkr) || parsedLkr < 0) {
        throw new AppError('priceLKR must be a valid non-negative number.', 400);
      }
      resolvedLkr = roundCurrency(parsedLkr, 0);
    } else {
      const settings = await Settings.findOne().lean();
      const rate = settings?.usdToLkrRate ?? DEFAULT_SETTINGS.usdToLkrRate;
      resolvedLkr = roundCurrency(parsedUsd * rate, 0);
    }

    if (status !== undefined && !isValidStatus(status)) {
      throw new AppError(
        `Invalid status. Allowed values: ${CABANA_STATUSES.join(', ')}.`,
        400
      );
    }

    const cabana = await Cabana.create({
      name: name.trim(),
      slug: resolvedSlug,
      tagline,
      description,
      priceUSD: roundCurrency(parsedUsd, 2),
      priceLKR: resolvedLkr,
      maxGuests,
      amenities: Array.isArray(amenities) ? amenities : [],
      images: Array.isArray(images) ? images : [],
      status: status ?? 'Available',
    });

    res.status(201).json({
      success: true,
      data: cabana,
    });
  }
);

export const updateCabana = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid cabana ID.', 400);
    }

    const cabana = await Cabana.findById(id);
    if (!cabana) {
      throw new AppError('Cabana not found.', 404);
    }

    const {
      name,
      slug,
      tagline,
      description,
      priceUSD,
      priceLKR,
      maxGuests,
      amenities,
      images,
      status,
    } = req.body as Record<string, unknown>;

    if (typeof name === 'string') cabana.name = name.trim();
    if (typeof slug === 'string' && slug.trim()) cabana.slug = slugify(slug);
    if (typeof tagline === 'string') cabana.tagline = tagline.trim();
    if (typeof description === 'string') cabana.description = description.trim();
    if (priceUSD !== undefined) cabana.priceUSD = roundCurrency(Number(priceUSD), 2);
    if (priceLKR !== undefined) cabana.priceLKR = roundCurrency(Number(priceLKR), 0);
    if (maxGuests !== undefined) cabana.maxGuests = Number(maxGuests);
    if (Array.isArray(amenities)) cabana.amenities = amenities.map(String);
    if (Array.isArray(images)) cabana.images = images.map(String);

    if (status !== undefined) {
      if (!isValidStatus(status)) {
        throw new AppError(
          `Invalid status. Allowed values: ${CABANA_STATUSES.join(', ')}.`,
          400
        );
      }
      cabana.status = status;
    }

    await cabana.save();

    res.status(200).json({
      success: true,
      data: cabana,
    });
  }
);

/**
 * One-click status toggle route:
 * - If `req.body.status` is provided, sets that exact status.
 * - If omitted, cycles: Available -> Coming Soon -> Maintenance -> Available.
 */
export const toggleCabanaStatus = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid cabana ID.', 400);
    }

    const cabana = await Cabana.findById(id);
    if (!cabana) {
      throw new AppError('Cabana not found.', 404);
    }

    const requestedStatus = (req.body as { status?: unknown })?.status;
    let nextStatus: CabanaStatus;

    if (requestedStatus !== undefined) {
      if (!isValidStatus(requestedStatus)) {
        throw new AppError(
          `Invalid status. Allowed values: ${CABANA_STATUSES.join(', ')}.`,
          400
        );
      }
      nextStatus = requestedStatus;
    } else {
      nextStatus = getNextStatus(cabana.status);
    }

    const previousStatus = cabana.status;
    cabana.status = nextStatus;
    await cabana.save();

    res.status(200).json({
      success: true,
      message: `Cabana status changed from "${previousStatus}" to "${nextStatus}".`,
      data: cabana,
    });
  }
);

export const deleteCabana = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid cabana ID.', 400);
    }

    const cabana = await Cabana.findById(id);
    if (!cabana) {
      throw new AppError('Cabana not found.', 404);
    }

    const forceDelete = req.query.force === 'true';
    if (!forceDelete) {
      const activeBookingsCount = await Booking.countDocuments({
        cabanaId: cabana._id,
        status: { $in: ['Pending', 'Confirmed'] },
      });

      if (activeBookingsCount > 0) {
        throw new AppError(
          `Cannot delete cabana with ${activeBookingsCount} active booking(s) or date block(s). Cancel them first or pass ?force=true.`,
          409
        );
      }
    }

    await cabana.deleteOne();

    if (Array.isArray(cabana.images) && cabana.images.length > 0) {
      await Promise.allSettled(
        cabana.images.map((imageUrl) => deleteStoredImage(imageUrl))
      );
    }

    res.status(200).json({
      success: true,
      message: `Cabana "${cabana.name}" deleted successfully.`,
    });
  }
);

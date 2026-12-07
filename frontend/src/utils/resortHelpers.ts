import {
  BedDouble,
  Bike,
  Coffee,
  Droplets,
  Flame,
  Mountain,
  ShieldCheck,
  Sparkles,
  Sun,
  TreePine,
  Utensils,
  Waves,
  Wifi,
  Wind,
  type LucideIcon,
} from 'lucide-react';

export const getAmenityIcon = (amenity: string): LucideIcon => {
  const lower = amenity.toLowerCase();

  if (lower.includes('a/c') || lower.includes('air') || lower.includes('cool')) {
    return Wind;
  }
  if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('starlink')) {
    return Wifi;
  }
  if (lower.includes('hot water') || lower.includes('shower') || lower.includes('bath') || lower.includes('tub')) {
    return Droplets;
  }
  if (lower.includes('pool') || lower.includes('plunge')) {
    return Waves;
  }
  if (
    lower.includes('veranda') ||
    lower.includes('forest') ||
    lower.includes('garden') ||
    lower.includes('jungle') ||
    lower.includes('balcony') ||
    lower.includes('deck') ||
    lower.includes('canopy') ||
    lower.includes('woodland')
  ) {
    return TreePine;
  }
  if (lower.includes('sigiriya') || lower.includes('rock') || lower.includes('view') || lower.includes('ridge')) {
    return Mountain;
  }
  if (lower.includes('king') || lower.includes('bed') || lower.includes('linen') || lower.includes('sleeping')) {
    return BedDouble;
  }
  if (lower.includes('breakfast') || lower.includes('tea') || lower.includes('coffee') || lower.includes('espresso')) {
    return Coffee;
  }
  if (lower.includes('dining') || lower.includes('dinner') || lower.includes('butler')) {
    return Utensils;
  }
  if (lower.includes('bicycle') || lower.includes('bike')) {
    return Bike;
  }
  if (lower.includes('solar') || lower.includes('sun')) {
    return Sun;
  }
  if (lower.includes('fire') || lower.includes('wood')) {
    return Flame;
  }
  if (lower.includes('private') || lower.includes('security')) {
    return ShieldCheck;
  }

  return Sparkles;
};

export const buildWhatsAppUrl = (
  whatsappNumber: string,
  message: string
): string => {
  const digits = whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
};

export const formatInputDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const calculateNights = (checkIn: string, checkOut: string): number => {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
};

const LEGACY_BREAKFAST_SENTENCE =
  'Includes daily organic Sri Lankan breakfast served on your timber veranda.';
const UPDATED_BED_TEA_SENTENCE =
  'Wake up to complimentary single-estate Ceylon bed tea served on your private timber veranda.';
const LEGACY_DINNER_SENTENCE =
  'Gather on your private deck for wood-fired Sri Lankan dinners beneath the Sigiriya stars.';
const LEGACY_DINNER_SENTENCE_ALT =
  'Tailored for families or small retreats, it features a dedicated dining deck for private wood-fired Sri Lankan rice & curry dinners beneath a canopy of stars.';
const UPDATED_VILLA_BED_TEA_SENTENCE =
  'Wake to complimentary morning Ceylon bed tea on your shaded veranda overlooking the tranquil Sigiriya forest canopy.';

export const normalizeAmenityLabel = (amenity: string): string => {
  const normalized = amenity.trim().toLowerCase();
  if (normalized === 'complimentary organic ceylon breakfast') {
    return 'Complimentary Morning Ceylon Bed Tea';
  }
  if (
    normalized === 'sigiriya rock view deck' ||
    normalized === 'elevated jungle canopy deck'
  ) {
    return 'Private Forest Veranda';
  }
  if (
    normalized === 'direct lion rock view' ||
    normalized === 'panoramic pidurangala ridge views'
  ) {
    return 'Lush Jungle Garden View';
  }
  return amenity;
};

export const normalizeCabanaDescription = (description: string): string => {
  let result = description;
  if (result.includes(LEGACY_BREAKFAST_SENTENCE)) {
    result = result.replace(
      LEGACY_BREAKFAST_SENTENCE,
      UPDATED_BED_TEA_SENTENCE
    );
  }
  if (result.includes(LEGACY_DINNER_SENTENCE)) {
    result = result.replace(
      LEGACY_DINNER_SENTENCE,
      UPDATED_VILLA_BED_TEA_SENTENCE
    );
  }
  if (result.includes(LEGACY_DINNER_SENTENCE_ALT)) {
    result = result.replace(
      LEGACY_DINNER_SENTENCE_ALT,
      UPDATED_VILLA_BED_TEA_SENTENCE
    );
  }
  return result;
};

export const sanitizeTropicalCabanaImage = (img: string): string => {
  if (!img) return '/images/kandalama-treehouse-interior.jpg';
  if (img.includes('photo-1602002418082-a4443e081dd1')) {
    return 'https://images.unsplash.com/photo-1728049006339-1cc328a28ab0?auto=format&fit=crop&w=1400&q=80';
  }
  if (
    img.includes('photo-1596394516093-501ba68a0ba6') ||
    img.includes('photo-1520250497591-112f2f40a3f4')
  ) {
    return '/images/kandalama-treehouse-interior.jpg';
  }
  if (img.includes('photo-1584132967334-10e028bd69f7')) {
    return '/images/ceylon-bed-tea-veranda.jpg';
  }
  if (img.includes('photo-1540541338287-41700207dee6')) {
    return 'https://images.unsplash.com/photo-1675657144236-37e527572cae?auto=format&fit=crop&w=1400&q=80';
  }
  return img;
};

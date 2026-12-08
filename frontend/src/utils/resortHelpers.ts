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
  if (
    lower.includes('hot water') ||
    lower.includes('shower') ||
    lower.includes('bath') ||
    lower.includes('tub')
  ) {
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
  if (
    lower.includes('sigiriya') ||
    lower.includes('rock') ||
    lower.includes('view') ||
    lower.includes('ridge')
  ) {
    return Mountain;
  }
  if (
    lower.includes('king') ||
    lower.includes('bed') ||
    lower.includes('linen') ||
    lower.includes('sleeping')
  ) {
    return BedDouble;
  }
  if (
    lower.includes('breakfast') ||
    lower.includes('tea') ||
    lower.includes('coffee') ||
    lower.includes('espresso')
  ) {
    return Coffee;
  }
  if (
    lower.includes('dining') ||
    lower.includes('dinner') ||
    lower.includes('butler')
  ) {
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

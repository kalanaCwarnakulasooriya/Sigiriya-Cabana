import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Binoculars,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Landmark,
  Leaf,
  MapPin,
  Mountain,
  Sunrise,
  Trees,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { fetchAttractions } from '@/api/endpoints';
import { SmartImage } from '@/components/common/SmartImage';
import type { Attraction, AttractionIconKey } from '@/types';

export interface NearbyAttraction {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  distance: string;
  travelTime: string;
  bestTime: string;
  image: string;
  fallbackImage: string;
  mapUrl: string;
  icon: LucideIcon;
}

const ATTRACTION_ICON_MAP: Record<AttractionIconKey, LucideIcon> = {
  mountain: Mountain,
  sunrise: Sunrise,
  waves: Waves,
  leaf: Leaf,
  trees: Trees,
  landmark: Landmark,
  binoculars: Binoculars,
  compass: Compass,
};

const mapRemoteAttraction = (item: Attraction): NearbyAttraction => ({
  id: item._id,
  title: item.title,
  subtitle: item.subtitle || 'Cultural Triangle Landmark',
  description: item.description,
  distance: item.distance,
  travelTime: item.travelTime,
  bestTime: item.bestTime,
  image: item.imageUrl || '/images/sigiriya-lion-rock.jpg',
  fallbackImage: '/images/sigiriya-lion-rock.jpg',
  mapUrl:
    item.mapUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${item.title} Sri Lanka`
    )}`,
  icon: ATTRACTION_ICON_MAP[item.icon] ?? Compass,
});

const DEFAULT_VISIBLE_COUNT = 6;

const NEARBY_ATTRACTIONS: NearbyAttraction[] = [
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
    fallbackImage: '/images/pidurangala-sunrise.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Sigiriya+Lion+Rock+Sri+Lanka',
    icon: Mountain,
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
    fallbackImage: '/images/sigiriya-lion-rock.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Pidurangala+Rock+Sri+Lanka',
    icon: Sunrise,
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
    fallbackImage: '/images/sigiriya-lion-rock.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Hiriwadunna+Lake+Sri+Lanka',
    icon: Waves,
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
    fallbackImage: '/images/pidurangala-sunrise.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Kandalama+Reservoir+Sri+Lanka',
    icon: Leaf,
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
    fallbackImage: '/images/sigiriya-lion-rock.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Kaludiya+Pokuna+Forest+Monastery',
    icon: Trees,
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
    fallbackImage: '/images/sigiriya-lion-rock.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Dambulla+Cave+Temple+Sri+Lanka',
    icon: Landmark,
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
    fallbackImage: '/images/sigiriya-lion-rock.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Hurulu+Eco+Park+Sri+Lanka',
    icon: Binoculars,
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
    fallbackImage: '/images/hurulu-eco-park.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Minneriya+National+Park+Sri+Lanka',
    icon: Binoculars,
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
    fallbackImage: '/images/kaludiya-pokuna.jpg',
    mapUrl:
      'https://www.google.com/maps/search/?api=1&query=Ritigala+Forest+Monastery+Sri+Lanka',
    icon: Trees,
  },
];

export function ExperiencesSection() {
  const [attractions, setAttractions] =
    useState<NearbyAttraction[]>(NEARBY_ATTRACTIONS);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAttractions(true)
      .then((items) => {
        if (!cancelled) {
          setAttractions(items.map(mapRemoteAttraction));
        }
      })
      .catch(() => {
        // Keep curated fallback list gracefully if API is unreachable
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (attractions.length === 0) {
    return null;
  }

  const visibleAttractions = showAll
    ? attractions
    : attractions.slice(0, DEFAULT_VISIBLE_COUNT);

  return (
    <section
      id="experiences"
      className="relative scroll-mt-20 border-y border-forest/10 bg-cream-soft py-20 lg:py-28"
    >
      <div className="container-luxury">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-2xl text-center"
        >
          <span className="eyebrow-label">
            <Compass className="h-3.5 w-3.5" />
            Cultural Triangle Landmarks Guide
          </span>
          <h2 className="mt-3 font-serif text-4xl font-medium text-forest sm:text-5xl">
            Sigiriya &amp; Nearby Attractions
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-charcoal-muted sm:text-base">
            Explore UNESCO world heritage fortresses, ancient monasteries, and
            wildlife sanctuaries just minutes from our forest sanctuary.
          </p>
        </motion.div>

        {/* Clean 3-Column Eco-Luxury Grid */}
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibleAttractions.map((place, idx) => {
            const Icon = place.icon;

            return (
              <motion.article
                key={place.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                transition={{
                  duration: 0.45,
                  delay: (idx % 3) * 0.06,
                }}
                className="card-luxury group flex flex-col overflow-hidden rounded-3xl transition-all duration-300 hover:border-[#C88A55]/50"
              >
                <div className="relative h-56 overflow-hidden bg-forest-900">
                  <SmartImage
                    src={place.image}
                    fallbackSrc={place.fallbackImage}
                    alt={place.title}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 via-forest-950/25 to-transparent" />

                  {/* Distance & Travel Time Pills */}
                  {(place.distance || place.travelTime) && (
                    <div className="absolute left-3.5 top-3.5 flex flex-wrap gap-1.5">
                      {place.distance && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-forest-950/75 px-2.5 py-1 text-[11px] font-medium text-cream backdrop-blur-md">
                          <MapPin className="h-3 w-3 text-gold-light" />
                          {place.distance}
                        </span>
                      )}
                      {place.travelTime && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-cream/90 px-2.5 py-1 text-[11px] font-semibold text-forest backdrop-blur-md">
                          <Clock className="h-3 w-3 text-terracotta" />
                          {place.travelTime}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Bottom Title Overlay */}
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-light">
                        {place.subtitle}
                      </span>
                      <h3 className="mt-0.5 font-serif text-xl font-medium leading-snug text-cream sm:text-2xl">
                        {place.title}
                      </h3>
                    </div>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-forest-950/60 text-gold-light backdrop-blur-md">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <p className="text-sm leading-relaxed text-charcoal-muted">
                    {place.description}
                  </p>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-forest/10 pt-4">
                    <span className="text-[11px] font-medium text-forest/75">
                      {place.bestTime ? (
                        <>
                          Best time:{' '}
                          <strong className="text-forest">
                            {place.bestTime}
                          </strong>
                        </>
                      ) : (
                        <strong className="text-forest">
                          Sigiriya Cultural Triangle
                        </strong>
                      )}
                    </span>
                    <a
                      href={place.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta-700 transition-colors hover:text-forest"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>View on Map</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </a>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* Expandable Toggle Button */}
        {attractions.length > DEFAULT_VISIBLE_COUNT && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="btn-outline gap-2 bg-white px-6 py-3 text-xs font-semibold tracking-wide shadow-luxury-sm sm:text-sm"
            >
              {showAll ? (
                <>
                  <span>Show Fewer</span>
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  <span>View All {attractions.length} Nearby Attractions</span>
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

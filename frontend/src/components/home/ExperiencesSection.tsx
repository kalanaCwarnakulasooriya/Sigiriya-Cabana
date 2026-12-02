import { motion } from 'framer-motion';
import {
  Binoculars,
  Clock,
  Compass,
  MapPin,
  MessageCircle,
  Mountain,
  Sunrise,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import { SmartImage } from '@/components/common/SmartImage';
import { useSettings } from '@/context/SettingsContext';
import { buildWhatsAppUrl } from '@/utils/resortHelpers';

interface ExperienceItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  distance: string;
  travelTime: string;
  bestTime: string;
  image: string;
  icon: LucideIcon;
}

const EXPERIENCES: ExperienceItem[] = [
  {
    id: 'sigiriya-rock',
    title: 'Sigiriya Lion Rock',
    subtitle: 'UNESCO World Heritage Fortress',
    description:
      'Ascend the 5th-century sky palace of King Kashyapa past royal water gardens, ancient frescoes, and the iconic sculpted Lion’s Paws for sweeping views over Sri Lanka’s Cultural Triangle.',
    distance: '2.5 km away',
    travelTime: '~7 min by tuk-tuk',
    bestTime: 'Early Morning · 6:30 AM',
    image:
      'https://images.unsplash.com/photo-1588598198321-9735fd52df55?auto=format&fit=crop&w=1200&q=80',
    icon: Mountain,
  },
  {
    id: 'pidurangala-hike',
    title: 'Pidurangala Rock Sunrise Hike',
    subtitle: 'Golden-Hour Panoramic Summit',
    description:
      'Trek through a tranquil forest monastery before dawn to reach the flat granite summit of Pidurangala — the single finest vantage point to watch golden mist lift off Sigiriya Lion Rock.',
    distance: '3.8 km away',
    travelTime: '~12 min drive',
    bestTime: 'Pre-Dawn · 5:00 AM',
    image:
      'https://images.unsplash.com/photo-1586611292717-f828b167408c?auto=format&fit=crop&w=1200&q=80',
    icon: Sunrise,
  },
  {
    id: 'minneriya-safari',
    title: 'Minneriya National Park Elephant Safari',
    subtitle: 'Private 4x4 Wildlife Expedition',
    description:
      'Journey in a private open-top safari jeep across ancient reservoir grasslands to witness majestic wild Asian elephant herds, spotted deer, and endemic birdlife in their natural sanctuary.',
    distance: '18 km away',
    travelTime: '~30 min by 4x4 Jeep',
    bestTime: 'Afternoon · 2:30 PM',
    image:
      'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?auto=format&fit=crop&w=1200&q=80',
    icon: Binoculars,
  },
  {
    id: 'village-cooking',
    title: 'Authentic Sri Lankan Village Tour & Cooking Class',
    subtitle: 'Farm-to-Hearth Culinary Immersion',
    description:
      'Cycle along lotus-filled village lakes, glide across tranquil waters by catamaran, and cook heirloom clay-pot curries over a wood fire with freshly ground spices alongside local village hosts.',
    distance: '1.5 km away',
    travelTime: '~5 min by bicycle',
    bestTime: 'Mid-Morning · 10:00 AM',
    image:
      'https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=1200&q=80',
    icon: UtensilsCrossed,
  },
];

export function ExperiencesSection() {
  const { settings } = useSettings();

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
            Discover The Cultural Triangle
          </span>
          <h2 className="mt-3 font-serif text-4xl font-medium text-forest sm:text-5xl">
            Sigiriya & Local Experiences
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-charcoal-muted sm:text-base">
            From ancient royal fortresses to wild elephant gatherings and
            wood-fired village kitchens, our concierge curates every excursion
            at your pace.
          </p>
        </motion.div>

        {/* Cards Grid */}
        <div className="mt-14 grid gap-7 md:grid-cols-2">
          {EXPERIENCES.map((exp, idx) => {
            const Icon = exp.icon;
            const conciergeHref = buildWhatsAppUrl(
              settings.whatsappNumber,
              `Ayubowan! I would like to arrange the "${exp.title}" experience during my stay at Sigiriya Cabana.`
            );

            return (
              <motion.article
                key={exp.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.55, delay: idx * 0.08 }}
                className="card-luxury group flex flex-col overflow-hidden rounded-3xl"
              >
                <div className="relative h-64 overflow-hidden bg-forest-900">
                  <SmartImage
                    src={exp.image}
                    alt={exp.title}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-forest-950/80 via-forest-950/20 to-transparent" />

                  {/* Distance & Travel Time Pills */}
                  <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-950/75 px-3 py-1 text-xs font-medium text-cream backdrop-blur-md">
                      <MapPin className="h-3.5 w-3.5 text-gold-light" />
                      {exp.distance}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/90 px-3 py-1 text-xs font-semibold text-forest backdrop-blur-md">
                      <Clock className="h-3.5 w-3.5 text-terracotta" />
                      {exp.travelTime}
                    </span>
                  </div>

                  {/* Bottom Title Overlay */}
                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-light">
                        {exp.subtitle}
                      </span>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-cream sm:text-3xl">
                        {exp.title}
                      </h3>
                    </div>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-forest-950/60 text-gold-light backdrop-blur-md">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                  <p className="text-sm leading-relaxed text-charcoal-muted">
                    {exp.description}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-forest/10 pt-4">
                    <span className="text-xs font-medium text-forest/75">
                      Best time:{' '}
                      <strong className="text-forest">{exp.bestTime}</strong>
                    </span>
                    <a
                      href={conciergeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-terracotta-700 transition-colors hover:text-forest"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Arrange via Concierge
                    </a>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

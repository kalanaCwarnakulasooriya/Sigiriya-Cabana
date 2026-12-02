import { motion } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import { useSettings } from '@/context/SettingsContext';

export function FloatingWhatsApp() {
  const { settings } = useSettings();
  const digits = settings.whatsappNumber.replace(/[^\d]/g, '');

  if (!digits) {
    return null;
  }

  const href = `https://wa.me/${digits}?text=${encodeURIComponent(
    'Ayubowan! I would like to inquire about availability at Sigiriya Cabana.'
  )}`;

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Sigiriya Cabana Concierge on WhatsApp"
      initial={{ opacity: 0, scale: 0.85, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.4, ease: 'easeOut' }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.96 }}
      className="group fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full border border-gold/40 bg-forest px-4 py-3 text-cream shadow-luxury transition-colors hover:bg-forest-700 sm:bottom-7 sm:right-7"
    >
      {/* Subtle live availability pulse */}
      <span className="relative flex h-3 w-3">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
      </span>

      <MessageCircle className="h-5 w-5 text-gold-light" />

      <span className="hidden text-xs font-semibold tracking-wide sm:inline">
        WhatsApp Concierge
      </span>
    </motion.a>
  );
}

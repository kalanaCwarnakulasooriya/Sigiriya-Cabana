import { useCallback, useEffect, useState } from 'react';
import {
  Bird,
  CheckCircle2,
  Flower2,
  Leaf,
  Loader2,
  Mountain,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import { fetchHumanChallenge } from '@/api/adminEndpoints';
import { extractApiErrorMessage } from '@/api/client';
import type { HumanChallengeData, NatureChallengeOption } from '@/types';

const NATURE_ICON_MAP: Record<NatureChallengeOption['id'], LucideIcon> = {
  leaf: Leaf,
  trees: Trees,
  sun: Sun,
  mountain: Mountain,
  bird: Bird,
  flower: Flower2,
};

export interface HumanVerificationValue {
  challengeToken: string;
  challengeAnswer: string;
  honeypot: string;
  isReady: boolean;
}

interface HumanVerificationWidgetProps {
  refreshKey?: number;
  disabled?: boolean;
  onChange: (value: HumanVerificationValue) => void;
}

export function HumanVerificationWidget({
  refreshKey = 0,
  disabled = false,
  onChange,
}: HumanVerificationWidgetProps) {
  const [challenge, setChallenge] = useState<HumanChallengeData | null>(null);
  const [answer, setAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadChallenge = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setAnswer('');
    try {
      const data = await fetchHumanChallenge();
      setChallenge(data);
    } catch (err) {
      setChallenge(null);
      setLoadError(
        extractApiErrorMessage(err, 'Unable to load verification challenge.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge, refreshKey]);

  useEffect(() => {
    onChange({
      challengeToken: challenge?.challengeToken || '',
      challengeAnswer: answer.trim(),
      honeypot,
      isReady: Boolean(challenge?.challengeToken && answer.trim().length > 0),
    });
  }, [challenge, answer, honeypot, onChange]);

  const isAnswered = Boolean(challenge && answer.trim().length > 0);

  return (
    <div className="rounded-2xl border border-forest/15 bg-white p-3.5 shadow-sm">
      {/* Hidden Honeypot Trap — invisible to humans, flags automated bot fills */}
      <div className="sr-only" aria-hidden="true">
        <label>
          Website
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </label>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-forest">
          <ShieldCheck className="h-3.5 w-3.5 text-[#C88A55]" />
          Human Verification
        </span>
        <button
          type="button"
          disabled={isLoading || disabled}
          onClick={() => void loadChallenge()}
          aria-label="Refresh verification challenge"
          title="New challenge"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-charcoal-muted transition-colors hover:bg-cream hover:text-forest disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
          New
        </button>
      </div>

      {/* Challenge Body */}
      {isLoading ? (
        <div className="mt-3 flex items-center justify-center gap-2 py-4 text-xs text-charcoal-muted">
          <Loader2 className="h-4 w-4 animate-spin text-[#C88A55]" />
          Preparing offline security check...
        </div>
      ) : loadError || !challenge ? (
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <span>{loadError || 'Challenge unavailable.'}</span>
          <button
            type="button"
            onClick={() => void loadChallenge()}
            className="shrink-0 font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : challenge.kind === 'math' ? (
        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex-1 rounded-xl border border-forest/10 bg-cream px-3.5 py-2.5 text-sm font-semibold text-forest">
            {challenge.prompt}
          </div>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            required
            disabled={disabled}
            value={answer}
            onChange={(e) =>
              setAnswer(e.target.value.replace(/[^\d-]/g, '').slice(0, 4))
            }
            placeholder="Answer"
            aria-label={challenge.prompt}
            className="w-24 rounded-xl border border-forest/20 bg-white px-3 py-2.5 text-center text-sm font-semibold text-forest focus:border-[#C88A55] focus:outline-none disabled:opacity-60"
          />
        </div>
      ) : (
        <div className="mt-2.5">
          <p className="text-xs font-medium text-forest">{challenge.prompt}</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {(challenge.options || []).map((opt) => {
              const Icon = NATURE_ICON_MAP[opt.id] ?? Leaf;
              const selected = answer === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setAnswer(opt.id)}
                  aria-pressed={selected}
                  aria-label={opt.label}
                  title={opt.label}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 transition-all ${
                    selected
                      ? 'border-[#C88A55] bg-forest text-[#F5F2EB] shadow-sm'
                      : 'border-forest/12 bg-cream text-forest/80 hover:border-[#C88A55]/60 hover:bg-cream-soft hover:text-forest'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      selected ? 'text-[#C88A55]' : 'text-forest'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle status footer */}
      {!isLoading && challenge && (
        <div className="mt-2.5 flex items-center justify-between text-[10.5px] text-charcoal-muted">
          <span>Offline anti-bot check &bull; No tracking</span>
          {isAnswered && (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              Ready
            </span>
          )}
        </div>
      )}
    </div>
  );
}

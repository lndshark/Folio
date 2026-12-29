import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  CornerDownLeft,
  Hand,
  Loader2,
  Plus,
  RefreshCw,
  Shuffle,
  Thermometer,
  Wind,
} from 'lucide-react';
import { CURATED_SENSORY_LEXICON } from '../data/sensoryLexicon';
import type {
  AIProviderId,
  BookProject,
  SensoryCategory,
  SensoryDetailItem,
  SensoryIntensity,
  SeriesContextPayload,
  WritingStylePreset,
} from '../types/studio';
import {
  stripBookImagesForAI,
  stripSeriesImagesForAI,
} from '../utils/manuscript';

type SenseFilter = 'All' | SensoryCategory;
type IntensityFilter = 'Auto' | SensoryIntensity;
type InjectionUnit = 'phrase' | 'sentence';

interface SensoryGeneratorTabProps {
  authToken: string;
  book: BookProject;
  seriesContext?: SeriesContextPayload | null;
  writingStyle: WritingStylePreset | null;
  systemPrompt: string;
  selectedProvider: AIProviderId;
  selectedModel: string;
  adultModeEnabled: boolean;
  onInsertAtCursor: (text: string) => void;
  onAppendToCoWritePrompt: (cue: string) => void;
  onJumpToCoWrite: () => void;
}

const SENSE_FILTERS: Array<{
  id: SenseFilter;
  label: string;
  icon?: React.ReactNode;
}> = [
  { id: 'All', label: 'All' },
  { id: 'Touch', label: 'Touch', icon: <Hand className="w-3 h-3" /> },
  { id: 'Scent', label: 'Scent', icon: <Wind className="w-3 h-3" /> },
  {
    id: 'Temperature',
    label: 'Temp',
    icon: <Thermometer className="w-3 h-3" />,
  },
];

const INTENSITY_FILTERS: IntensityFilter[] = [
  'Auto',
  'Subtle',
  'Visceral',
  'Explicit',
];

function senseIcon(sense: SensoryCategory) {
  if (sense === 'Touch') return <Hand className="w-3 h-3" />;
  if (sense === 'Scent') return <Wind className="w-3 h-3" />;
  return <Thermometer className="w-3 h-3" />;
}

export const SensoryGeneratorTab: React.FC<SensoryGeneratorTabProps> = ({
  authToken,
  book,
  seriesContext,
  writingStyle,
  systemPrompt,
  selectedProvider,
  selectedModel,
  adultModeEnabled,
  onInsertAtCursor,
  onAppendToCoWritePrompt,
  onJumpToCoWrite,
}) => {
  const [senseFilter, setSenseFilter] = useState<SenseFilter>('All');
  const [intensityFilter, setIntensityFilter] =
    useState<IntensityFilter>('Auto');
  const [injectionUnit, setInjectionUnit] = useState<InjectionUnit>('phrase');
  const [focusCue, setFocusCue] = useState('');
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const [aiItems, setAiItems] = useState<SensoryDetailItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [insertedId, setInsertedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [queuedCount, setQueuedCount] = useState(0);

  const curatedItems = useMemo(() => {
    const filtered = CURATED_SENSORY_LEXICON.filter((item) => {
      if (senseFilter !== 'All' && item.sense !== senseFilter) return false;
      if (intensityFilter !== 'Auto') {
        return item.intensity === intensityFilter;
      }
      if (adultModeEnabled) {
        return item.intensity === 'Visceral' || item.intensity === 'Explicit';
      }
      return item.intensity === 'Subtle' || item.intensity === 'Visceral';
    });

    // Deterministic rotation controlled by shuffleSeed so the user can cycle fresh combinations instantly
    if (filtered.length <= 1) return filtered;
    const offset = (shuffleSeed * 5) % filtered.length;
    return [...filtered.slice(offset), ...filtered.slice(0, offset)].slice(0, 9);
  }, [senseFilter, intensityFilter, adultModeEnabled, shuffleSeed]);

  const filteredAiItems = useMemo(() => {
    return aiItems.filter((item) => {
      if (senseFilter !== 'All' && item.sense !== senseFilter) return false;
      if (intensityFilter !== 'Auto' && item.intensity !== intensityFilter) {
        return false;
      }
      return true;
    });
  }, [aiItems, senseFilter, intensityFilter]);

  const handleGenerateForScene = async () => {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/sensory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          provider: selectedProvider,
          model: selectedModel,
          book: stripBookImagesForAI(book),
          writingStyle,
          seriesContext: stripSeriesImagesForAI(seriesContext),
          senseFilter,
          intensityFilter,
          focusPrompt: focusCue.trim(),
          systemPrompt,
        }),
      });
      const data = (await res.json()) as {
        items?: SensoryDetailItem[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setAiItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate sensory vocabulary.'
      );
    } finally {
      setLoading(false);
    }
  };

  const getTextForItem = (item: SensoryDetailItem): string => {
    return injectionUnit === 'sentence' && item.sentenceExample
      ? item.sentenceExample
      : item.phrase;
  };

  const handleInsert = (item: SensoryDetailItem) => {
    const text = getTextForItem(item);
    onInsertAtCursor(text);
    setInsertedId(item.id);
    setTimeout(() => setInsertedId((prev) => (prev === item.id ? null : prev)), 1300);
  };

  const handleQueueToCoWrite = (item: SensoryDetailItem) => {
    onAppendToCoWritePrompt(`[${item.sense}] ${item.phrase}`);
    setQueuedCount((n) => n + 1);
  };

  const handleCopy = (item: SensoryDetailItem) => {
    navigator.clipboard?.writeText(getTextForItem(item));
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1300);
  };

  const renderCard = (item: SensoryDetailItem) => {
    const isInserted = insertedId === item.id;
    const isCopied = copiedId === item.id;
    return (
      <div
        key={item.id}
        className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 space-y-2"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-300">
            {senseIcon(item.sense)}
            <span>{item.sense}</span>
            <span aria-hidden="true">·</span>
            <span className="font-normal text-zinc-500 dark:text-zinc-400">
              {item.intensity}
            </span>
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleInsert(item)}
              title={`Insert ${injectionUnit === 'sentence' ? 'full line' : 'phrase'} at cursor`}
              className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium whitespace-nowrap"
            >
              {isInserted ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Inserted</span>
                </>
              ) : (
                <>
                  <CornerDownLeft className="w-3 h-3" />
                  <span>Insert</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleQueueToCoWrite(item)}
              title="Add this sensory detail to your Co-Write prompt"
              className="inline-flex items-center gap-0.5 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 whitespace-nowrap transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Prompt</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy(item)}
              title="Copy to clipboard"
              className="text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              {isCopied ? (
                <Check className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-snug">
          {item.phrase}
        </p>

        {item.sentenceExample && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed italic">
            “{item.sentenceExample}”
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
          Sensory Vocabulary Generator
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Inject visceral touch, scent, and temperature details directly at your
          cursor or queue them into Co-Write.
        </p>
      </div>

      {/* Sense Category Filter */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900">
        {SENSE_FILTERS.map((sf) => (
          <button
            key={sf.id}
            type="button"
            onClick={() => setSenseFilter(sf.id)}
            className={`py-1.5 px-1.5 inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
              senseFilter === sf.id
                ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {sf.icon}
            <span>{sf.label}</span>
          </button>
        ))}
      </div>

      {/* Intensity & Injection Unit Row */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
            Intensity:
          </span>
          <select
            value={intensityFilter}
            onChange={(e) =>
              setIntensityFilter(e.target.value as IntensityFilter)
            }
            aria-label="Sensory Intensity"
            className="px-2 py-1 text-[11px] rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
          >
            {INTENSITY_FILTERS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl === 'Auto'
                  ? adultModeEnabled
                    ? 'Auto (Adult)'
                    : 'Auto (Match)'
                  : lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 text-[11px] shrink-0">
          <span className="text-zinc-400 mr-0.5">Insert:</span>
          <button
            type="button"
            onClick={() => setInjectionUnit('phrase')}
            className={`px-2 py-1 rounded-md transition-colors ${
              injectionUnit === 'phrase'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Phrase
          </button>
          <button
            type="button"
            onClick={() => setInjectionUnit('sentence')}
            className={`px-2 py-1 rounded-md transition-colors ${
              injectionUnit === 'sentence'
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Line
          </button>
        </div>
      </div>

      {/* Scene-Tailored AI Generation Input */}
      <div className="space-y-2">
        <input
          type="text"
          value={focusCue}
          onChange={(e) => setFocusCue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleGenerateForScene();
            }
          }}
          placeholder="Optional scene cue (e.g. rain-wet skin, oak desk, breath)..."
          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateForScene}
            disabled={loading}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating Details...</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate for Scene</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShuffleSeed((s) => s + 1)}
            title="Shuffle instant curated lexicon"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      {/* Co-Write Queue Indicator */}
      {queuedCount > 0 && (
        <div className="px-3 py-2 rounded-lg bg-blue-600/8 dark:bg-blue-500/10 border border-blue-600/20 flex items-center justify-between gap-2 text-xs">
          <span className="text-zinc-700 dark:text-zinc-300 tabular-nums">
            {queuedCount} sensory {queuedCount === 1 ? 'cue' : 'cues'} queued in
            Co-Write
          </span>
          <button
            type="button"
            onClick={() => {
              setQueuedCount(0);
              onJumpToCoWrite();
            }}
            className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open Co-Write</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* AI-Generated Scene-Specific Details */}
      {filteredAiItems.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Tailored for This Scene
            </span>
            <button
              type="button"
              onClick={() => setAiItems([])}
              className="text-[11px] text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
            >
              Clear
            </button>
          </div>
          <div className="space-y-2.5">
            {filteredAiItems.map((item) => renderCard(item))}
          </div>
        </div>
      )}

      {/* Instant Curated Visceral Lexicon */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Instant Visceral Lexicon
          </span>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
            {curatedItems.length} shown
          </span>
        </div>

        {curatedItems.length === 0 ? (
          <div className="p-4 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No curated entries match this filter—try switching intensity or
            click Generate for Scene.
          </div>
        ) : (
          <div className="space-y-2.5">
            {curatedItems.map((item) => renderCard(item))}
          </div>
        )}
      </div>
    </div>
  );
};

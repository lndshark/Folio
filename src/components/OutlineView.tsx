import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  Chapter,
  CharacterProfile,
  OutlineBeat,
  TensionLevel,
} from '../types/studio';

interface OutlineViewProps {
  outline: OutlineBeat[];
  chapters: Chapter[];
  characters: CharacterProfile[];
  onAddBeat: (act: OutlineBeat['act']) => void;
  onUpdateBeat: (id: string, patch: Partial<OutlineBeat>) => void;
  onDeleteBeat: (id: string) => void;
  onMoveBeat: (id: string, direction: 'up' | 'down') => void;
  onDraftBeatWithAI: (beat: OutlineBeat) => void;
  onOpenPlotTwists: () => void;
}

const ACTS: Array<OutlineBeat['act']> = ['Act I', 'Act II', 'Act III'];
const TENSIONS: TensionLevel[] = ['Calm', 'Rising', 'High', 'Climax'];

const TENSION_BAR_HEIGHT: Record<TensionLevel, string> = {
  Calm: 'h-3 bg-zinc-300 dark:bg-zinc-700',
  Rising: 'h-6 bg-zinc-400 dark:bg-zinc-600',
  High: 'h-9 bg-blue-500/80 dark:bg-blue-500/80',
  Climax: 'h-12 bg-blue-600 dark:bg-blue-400',
};

export const OutlineView: React.FC<OutlineViewProps> = ({
  outline,
  chapters,
  characters,
  onAddBeat,
  onUpdateBeat,
  onDeleteBeat,
  onMoveBeat,
  onDraftBeatWithAI,
  onOpenPlotTwists,
}) => {
  const [actFilter, setActFilter] = useState<'All' | OutlineBeat['act']>('All');

  const visibleBeats =
    actFilter === 'All'
      ? outline
      : outline.filter((beat) => beat.act === actFilter);

  const toggleCharacterOnBeat = (beat: OutlineBeat, charId: string) => {
    const exists = beat.characterIds.includes(charId);
    const nextIds = exists
      ? beat.characterIds.filter((id) => id !== charId)
      : [...beat.characterIds, charId];
    onUpdateBeat(beat.id, { characterIds: nextIds });
  };

  return (
    <div className="flex-1 min-w-0 h-full overflow-y-auto bg-[#FAFAFA] dark:bg-[#0E0E10]">
      <div className="max-w-4xl mx-auto px-8 sm:px-12 py-10 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div>
            <h2 className="font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
              Story Outline & Pacing
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              {outline.length} narrative beats across three acts · fed directly
              into your AI co-writer and twist generator.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenPlotTwists}
              className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
            >
              Generate Plot Twists
            </button>
            <button
              type="button"
              onClick={() => onAddBeat(actFilter === 'All' ? 'Act II' : actFilter)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Beat</span>
            </button>
          </div>
        </div>

        {/* Minimalist Pacing Tension Curve */}
        {outline.length > 0 && (
          <div className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-4">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Pacing Curve
              </span>
              <span>Calm · Rising · High · Climax</span>
            </div>
            <div className="flex items-end gap-2 h-14">
              {outline.map((beat, idx) => (
                <div
                  key={beat.id}
                  title={`${idx + 1}. ${beat.title} (${beat.tension})`}
                  className="flex-1 flex flex-col items-center justify-end gap-1.5 min-w-0"
                >
                  <div
                    className={`w-full rounded-sm transition-all duration-150 ${TENSION_BAR_HEIGHT[beat.tension]}`}
                  />
                  <span className="text-[10px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Act Filter Segmented Bar */}
        <div className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-800/80">
            {(['All', ...ACTS] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActFilter(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  actFilter === tab
                    ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            Showing {visibleBeats.length} of {outline.length}
          </span>
        </div>

        {/* Beats List */}
        {visibleBeats.length === 0 ? (
          <div className="py-16 text-center border border-dashed border-zinc-300 dark:border-zinc-800 rounded-xl">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              No beats in this section yet.
            </p>
            <button
              type="button"
              onClick={() => onAddBeat(actFilter === 'All' ? 'Act I' : actFilter)}
              className="mt-4 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Add First Beat
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleBeats.map((beat) => {
              const globalIndex = outline.findIndex((b) => b.id === beat.id);
              return (
                <div
                  key={beat.id}
                  className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-[240px]">
                      <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                        {String(globalIndex + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        value={beat.title}
                        onChange={(e) =>
                          onUpdateBeat(beat.id, { title: e.target.value })
                        }
                        placeholder="Beat title..."
                        className="flex-1 bg-transparent font-display text-lg font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={beat.act}
                        onChange={(e) =>
                          onUpdateBeat(beat.id, {
                            act: e.target.value as OutlineBeat['act'],
                          })
                        }
                        className="px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none"
                      >
                        {ACTS.map((act) => (
                          <option key={act} value={act}>
                            {act}
                          </option>
                        ))}
                      </select>

                      <select
                        value={beat.tension}
                        onChange={(e) =>
                          onUpdateBeat(beat.id, {
                            tension: e.target.value as TensionLevel,
                          })
                        }
                        className="px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none"
                      >
                        {TENSIONS.map((t) => (
                          <option key={t} value={t}>
                            Tension: {t}
                          </option>
                        ))}
                      </select>

                      <select
                        value={beat.chapterId || ''}
                        onChange={(e) =>
                          onUpdateBeat(beat.id, {
                            chapterId: e.target.value || undefined,
                          })
                        }
                        className="px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none max-w-[160px]"
                      >
                        <option value="">Unlinked chapter</option>
                        {chapters.map((ch, idx) => (
                          <option key={ch.id} value={ch.id}>
                            Ch {idx + 1}: {ch.title}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={globalIndex === 0}
                        onClick={() => onMoveBeat(beat.id, 'up')}
                        title="Move beat up"
                        className="p-1.5 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={globalIndex === outline.length - 1}
                        onClick={() => onMoveBeat(beat.id, 'down')}
                        title="Move beat down"
                        className="p-1.5 rounded text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBeat(beat.id)}
                        title="Delete beat"
                        className="p-1.5 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={beat.summary}
                    onChange={(e) =>
                      onUpdateBeat(beat.id, { summary: e.target.value })
                    }
                    placeholder="What shifts in this beat? What choice or obstacle escalates the stakes?"
                    className="w-full bg-transparent text-sm text-zinc-700 dark:text-zinc-300 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none resize-none"
                  />

                  <div className="pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-zinc-400 dark:text-zinc-500">
                        Characters:
                      </span>
                      {characters.map((c) => {
                        const active = beat.characterIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleCharacterOnBeat(beat, c.id)}
                            className={`px-2 py-0.5 rounded-md transition-colors ${
                              active
                                ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 font-medium'
                                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDraftBeatWithAI(beat)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Draft Beat in AI</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { Check, Copy, Flame, Plus, Trash2 } from 'lucide-react';
import type {
  AdultWritingConfig,
  BookProject,
  EroticaPacingFocus,
  ExplicitVocabularyRegister,
  HeatLevel,
  NarrativePovStyle,
  SeriesContextPayload,
  SystemPromptPreset,
  WritingStylePreset,
} from '../types/studio';
import { DEFAULT_ADULT_CONFIG } from '../data/starterWorkspace';

type StylesStudioTab = 'styles' | 'adult' | 'prompts';

const HEAT_LEVELS: Array<{ id: HeatLevel; note: string }> = [
  {
    id: 'Closed Door',
    note: 'Sensual tension and intimacy that fades discreetly before explicit detail.',
  },
  {
    id: 'Sensual / Slow Burn',
    note: 'Lush, emotionally charged erotic prose focused on touch, breath, and anticipation.',
  },
  {
    id: 'Steamy / Explicit',
    note: 'Full explicit adult erotica with clear physical choreography and vivid sensation.',
  },
  {
    id: 'Unfiltered Explicit',
    note: 'Uninhibited, high-heat explicit erotica with zero euphemisms or hedging.',
  },
];

const VOCAB_REGISTERS: ExplicitVocabularyRegister[] = [
  'Lyrical / Evocative',
  'Direct & Anatomical',
  'Raw / Vernacular',
];

const PACING_FOCUSES: EroticaPacingFocus[] = [
  'Slow Tension & Foreplay',
  'Balanced Build & Release',
  'Immediate High Heat',
];

const POV_STYLES: NarrativePovStyle[] = [
  'Close Third',
  'First Person',
  'Dual / Alternating POV',
  'Second Person',
];

interface PromptLibraryViewProps {
  prompts: SystemPromptPreset[];
  activePromptId: string;
  writingStyles: WritingStylePreset[];
  activeStyleId?: string;
  adultConfig?: AdultWritingConfig;
  activeBook: BookProject;
  seriesContext?: SeriesContextPayload | null;
  onSelectActivePrompt: (promptId: string) => void;
  onAddPrompt: () => string;
  onDuplicatePrompt: (prompt: SystemPromptPreset) => string;
  onUpdatePrompt: (id: string, patch: Partial<SystemPromptPreset>) => void;
  onDeletePrompt: (id: string) => void;
  onSelectActiveStyle: (styleId: string | undefined) => void;
  onAddStyle: () => string;
  onDuplicateStyle: (style: WritingStylePreset) => string;
  onUpdateStyle: (id: string, patch: Partial<WritingStylePreset>) => void;
  onDeleteStyle: (id: string) => void;
  onUpdateAdultConfig: (patch: Partial<AdultWritingConfig>) => void;
  onApplyExplicitStarter: () => void;
}

export const PromptLibraryView: React.FC<PromptLibraryViewProps> = ({
  prompts,
  activePromptId,
  writingStyles,
  activeStyleId,
  adultConfig,
  activeBook,
  seriesContext,
  onSelectActivePrompt,
  onAddPrompt,
  onDuplicatePrompt,
  onUpdatePrompt,
  onDeletePrompt,
  onSelectActiveStyle,
  onAddStyle,
  onDuplicateStyle,
  onUpdateStyle,
  onDeleteStyle,
  onUpdateAdultConfig,
  onApplyExplicitStarter,
}) => {
  const [activeTab, setActiveTab] = useState<StylesStudioTab>('styles');
  const [editingStyleId, setEditingStyleId] = useState<string>(
    activeStyleId || writingStyles[0]?.id || ''
  );
  const [editingPromptId, setEditingPromptId] = useState<string>(
    activePromptId || prompts[0]?.id || ''
  );
  const [starterAppliedNotice, setStarterAppliedNotice] = useState(false);

  const effectiveAdult: AdultWritingConfig = {
    ...DEFAULT_ADULT_CONFIG,
    ...(adultConfig || {}),
  };

  const selectedStyle =
    writingStyles.find((s) => s.id === editingStyleId) ||
    writingStyles[0] ||
    null;

  const selectedPrompt =
    prompts.find((p) => p.id === editingPromptId) || prompts[0] || null;

  const activeStyle = writingStyles.find((s) => s.id === activeStyleId) || null;
  const activeChars = activeBook.characters.filter((c) => c.includeInContext);
  const activeLocations = (activeBook.locations || []).filter(
    (l) => l.includeInContext
  );
  const activeChapter = activeBook.chapters.find(
    (c) => c.id === activeBook.activeChapterId
  );

  return (
    <div className="flex-1 min-w-0 h-full flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E10] overflow-hidden">
      {/* Sub-Navigation Bar */}
      <div className="px-6 py-3 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-6 text-sm">
          {(
            [
              { id: 'styles', label: 'Writing Styles' },
              { id: 'adult', label: 'Adult / Erotica Mode' },
              { id: 'prompts', label: 'System Prompts' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border-blue-600 dark:border-blue-400 text-zinc-900 dark:text-zinc-100 font-medium'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
                {tab.id === 'adult' && effectiveAdult.enabled
                  ? ` · ${effectiveAdult.heatLevel}`
                  : ''}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
          Manuscript:{' '}
          <span className="font-medium text-zinc-800 dark:text-zinc-200">
            {activeBook.metadata.title}
          </span>
        </div>
      </div>

      {/* TAB 1: REUSABLE WRITING STYLES */}
      {activeTab === 'styles' && (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="w-[300px] shrink-0 h-full flex flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
            <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  Style Sheets
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Reusable across all projects
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = onAddStyle();
                  setEditingStyleId(id);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {writingStyles.map((style) => {
                const isEditing = selectedStyle?.id === style.id;
                const isActiveForBook = activeStyleId === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setEditingStyleId(style.id)}
                    className={`w-full text-left px-5 py-3.5 transition-colors ${
                      isEditing
                        ? 'bg-zinc-100/90 dark:bg-zinc-800/70'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {style.name || 'Untitled Style'}
                      </span>
                      {isActiveForBook && (
                        <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {style.genreTag || 'Custom Voice'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-w-0 h-full overflow-y-auto">
            {selectedStyle && (
              <div className="max-w-3xl mx-auto px-8 sm:px-12 py-10 space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
                  <div className="flex-1 min-w-[240px]">
                    <input
                      type="text"
                      value={selectedStyle.name}
                      onChange={(e) =>
                        onUpdateStyle(selectedStyle.id, {
                          name: e.target.value,
                        })
                      }
                      placeholder="Writing Style Name"
                      className="w-full bg-transparent font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    />
                    <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                      <input
                        type="text"
                        value={selectedStyle.genreTag}
                        onChange={(e) =>
                          onUpdateStyle(selectedStyle.id, {
                            genreTag: e.target.value,
                          })
                        }
                        placeholder="Genre / Mood Tag (e.g. Explicit Erotica, Slow Burn)"
                        className="w-full max-w-xs bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none py-0.5"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectActiveStyle(
                          activeStyleId === selectedStyle.id
                            ? undefined
                            : selectedStyle.id
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        activeStyleId === selectedStyle.id
                          ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 border border-blue-600/30'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      {activeStyleId === selectedStyle.id && (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {activeStyleId === selectedStyle.id
                          ? 'Active for Manuscript'
                          : 'Use for Manuscript'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const id = onDuplicateStyle(selectedStyle);
                        setEditingStyleId(id);
                      }}
                      title="Duplicate style"
                      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                    </button>

                    {writingStyles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteStyle(selectedStyle.id)}
                        title="Delete style"
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Summary
                  </label>
                  <input
                    type="text"
                    value={selectedStyle.description}
                    onChange={(e) =>
                      onUpdateStyle(selectedStyle.id, {
                        description: e.target.value,
                      })
                    }
                    placeholder="Short description of this narrative voice..."
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Prose Cadence & Rhythm
                    </label>
                    <textarea
                      rows={3}
                      value={selectedStyle.proseCadence}
                      onChange={(e) =>
                        onUpdateStyle(selectedStyle.id, {
                          proseCadence: e.target.value,
                        })
                      }
                      placeholder="Sentence rhythm, lush vs spare, how intensity shifts sentence length..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Sensory Emphasis
                    </label>
                    <textarea
                      rows={3}
                      value={selectedStyle.sensoryEmphasis}
                      onChange={(e) =>
                        onUpdateStyle(selectedStyle.id, {
                          sensoryEmphasis: e.target.value,
                        })
                      }
                      placeholder="Skin heat, breath, textures, scent, physical choreography, acoustics..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Dialogue & Vocalization Style
                    </label>
                    <textarea
                      rows={3}
                      value={selectedStyle.dialogueStyle}
                      onChange={(e) =>
                        onUpdateStyle(selectedStyle.id, {
                          dialogueStyle: e.target.value,
                        })
                      }
                      placeholder="Subtext vs direct cravings, teasing banter, whispered commands, vocal reactions..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Pacing & Beat Structure
                    </label>
                    <textarea
                      rows={3}
                      value={selectedStyle.pacingNotes}
                      onChange={(e) =>
                        onUpdateStyle(selectedStyle.id, {
                          pacingNotes: e.target.value,
                        })
                      }
                      placeholder="How slowly to escalate, foreplay vs immediate action, spatial clarity..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Avoidances & Anti-Cliché Rules
                  </label>
                  <textarea
                    rows={2}
                    value={selectedStyle.avoidances}
                    onChange={(e) =>
                      onUpdateStyle(selectedStyle.id, {
                        avoidances: e.target.value,
                      })
                    }
                    placeholder="Phrases, euphemisms, fade-to-black habits, or clichés the AI should never use..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Reference Voice Sample (Informs AI Cadence & Tone)
                  </label>
                  <textarea
                    rows={4}
                    value={selectedStyle.exampleExcerpt}
                    onChange={(e) =>
                      onUpdateStyle(selectedStyle.id, {
                        exampleExcerpt: e.target.value,
                      })
                    }
                    placeholder="Paste 1–2 short paragraphs exemplifying the exact voice you want the AI to emulate..."
                    className="w-full px-4 py-3 text-sm leading-relaxed rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ADULT / EROTICA CRAFT OPTIMIZATION */}
      {activeTab === 'adult' && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-3xl mx-auto px-8 sm:px-12 py-10 space-y-8">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
                  Adult / Erotica Writing Mode
                </h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                  Optional per-manuscript craft profile for explicit adult
                  fiction. Guides heat level, anatomical register, scene pacing,
                  character chemistry, and your custom hard limits in every AI
                  request.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAdultConfig({ enabled: !effectiveAdult.enabled })
                  }
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    effectiveAdult.enabled
                      ? 'border-blue-600/30 bg-blue-600 text-white hover:bg-blue-700'
                      : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#141417] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>
                    {effectiveAdult.enabled
                      ? 'Adult Mode Active'
                      : 'Enable Adult Mode'}
                  </span>
                </button>
              </div>
            </div>

            {/* One-click Explicit Erotica Starter */}
            <div className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-lg space-y-1">
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Quick Explicit Erotica Setup
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Enables Adult Mode at{' '}
                  <span className="text-zinc-800 dark:text-zinc-200">
                    Unfiltered Explicit
                  </span>
                  , switches this manuscript to the{' '}
                  <span className="text-zinc-800 dark:text-zinc-200">
                    Explicit Adult Erotica Co-Writer
                  </span>{' '}
                  prompt, and activates the{' '}
                  <span className="text-zinc-800 dark:text-zinc-200">
                    Direct Explicit Heat
                  </span>{' '}
                  style sheet.
                </p>
                {starterAppliedNotice && (
                  <p className="text-xs text-blue-600 dark:text-blue-400 pt-1">
                    Explicit Erotica setup applied to this manuscript.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  onApplyExplicitStarter();
                  setStarterAppliedNotice(true);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                Apply Explicit Setup
              </button>
            </div>

            {/* Heat Level */}
            <div className="space-y-3">
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Heat & Explicitness Level
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {HEAT_LEVELS.map((level) => {
                  const selected = effectiveAdult.heatLevel === level.id;
                  return (
                    <button
                      key={level.id}
                      type="button"
                      onClick={() =>
                        onUpdateAdultConfig({
                          enabled: true,
                          heatLevel: level.id,
                        })
                      }
                      className={`p-4 rounded-xl text-left border transition-colors ${
                        selected
                          ? 'border-blue-600/40 bg-blue-600/8 dark:bg-blue-500/10'
                          : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#141417] hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {level.id}
                        </span>
                        {selected && (
                          <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">
                        {level.note}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Vocabulary Register, Pacing Focus, POV */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Vocabulary Register
                </label>
                <div className="space-y-1.5">
                  {VOCAB_REGISTERS.map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() =>
                        onUpdateAdultConfig({
                          enabled: true,
                          vocabularyRegister: reg,
                        })
                      }
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs font-medium border transition-colors ${
                        effectiveAdult.vocabularyRegister === reg
                          ? 'border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      {reg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Scene Pacing Focus
                </label>
                <div className="space-y-1.5">
                  {PACING_FOCUSES.map((pace) => (
                    <button
                      key={pace}
                      type="button"
                      onClick={() =>
                        onUpdateAdultConfig({
                          enabled: true,
                          pacingFocus: pace,
                        })
                      }
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs font-medium border transition-colors ${
                        effectiveAdult.pacingFocus === pace
                          ? 'border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      {pace}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Point of View
                </label>
                <div className="space-y-1.5">
                  {POV_STYLES.map((pov) => (
                    <button
                      key={pov}
                      type="button"
                      onClick={() =>
                        onUpdateAdultConfig({
                          enabled: true,
                          povStyle: pov,
                        })
                      }
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs font-medium border transition-colors ${
                        effectiveAdult.povStyle === pov
                          ? 'border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141417] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      {pov}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Themes/Tropes & Hard Limits */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Themes, Tropes & Kink Focus
                </label>
                <textarea
                  rows={4}
                  value={effectiveAdult.themesAndTropes}
                  onChange={(e) =>
                    onUpdateAdultConfig({ themesAndTropes: e.target.value })
                  }
                  placeholder="e.g. Rivals-to-lovers, praise/degradation, power exchange, sensory deprivation, exhibitionist tension, lingering aftercare..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Author Hard Limits (Strictly Excluded)
                </label>
                <textarea
                  rows={4}
                  value={effectiveAdult.hardLimits}
                  onChange={(e) =>
                    onUpdateAdultConfig({ hardLimits: e.target.value })
                  }
                  placeholder="Anything you never want introduced into drafts or twists for this project..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>
            </div>

            {/* Local / Provider Note */}
            <div className="p-4 rounded-xl bg-zinc-100/80 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800/80 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                Provider tip for explicit adult fiction:
              </strong>{' '}
              Folio never censors or filters your manuscripts or prompts. Hosted
              commercial APIs enforce their own model-level safety policies, so
              for completely unrestricted explicit erotica, pair Adult Mode with
              a local uncensored model in{' '}
              <span className="text-zinc-800 dark:text-zinc-200 font-medium">
                Settings → Local LLM Endpoint
              </span>{' '}
              (Ollama, LM Studio, or any OpenAI-compatible server) or Grok.
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SYSTEM PROMPTS & COMPILED CONTEXT */}
      {activeTab === 'prompts' && (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left Preset List */}
          <div className="w-[300px] shrink-0 h-full flex flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
            <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  System Prompts
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Voice & editorial personas
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = onAddPrompt();
                  setEditingPromptId(id);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
              {prompts.map((preset) => {
                const isEditing = selectedPrompt?.id === preset.id;
                const isActiveForBook = activePromptId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setEditingPromptId(preset.id)}
                    className={`w-full text-left px-5 py-3.5 transition-colors ${
                      isEditing
                        ? 'bg-zinc-100/90 dark:bg-zinc-800/70'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {preset.name || 'Untitled Prompt'}
                      </span>
                      {isActiveForBook && (
                        <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {preset.category || 'Custom'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Prompt Editor + Live Story Context Inspector */}
          <div className="flex-1 min-w-0 h-full overflow-y-auto">
            {selectedPrompt && (
              <div className="max-w-3xl mx-auto px-8 sm:px-12 py-10 space-y-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
                  <div className="flex-1 min-w-[240px]">
                    <input
                      type="text"
                      value={selectedPrompt.name}
                      onChange={(e) =>
                        onUpdatePrompt(selectedPrompt.id, {
                          name: e.target.value,
                        })
                      }
                      placeholder="Prompt Name"
                      className="w-full bg-transparent font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none"
                    />
                    <div className="mt-2 flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                      <input
                        type="text"
                        value={selectedPrompt.category}
                        onChange={(e) =>
                          onUpdatePrompt(selectedPrompt.id, {
                            category: e.target.value,
                          })
                        }
                        placeholder="Category (e.g. Drafting, Adult / Erotica)"
                        className="bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none py-0.5"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectActivePrompt(selectedPrompt.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        activePromptId === selectedPrompt.id
                          ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300 border border-blue-600/30'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      {activePromptId === selectedPrompt.id && (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {activePromptId === selectedPrompt.id
                          ? 'Active for Manuscript'
                          : 'Set as Active'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const id = onDuplicatePrompt(selectedPrompt);
                        setEditingPromptId(id);
                      }}
                      title="Duplicate prompt"
                      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                    </button>

                    {prompts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeletePrompt(selectedPrompt.id)}
                        title="Delete prompt"
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Description
                  </label>
                  <input
                    type="text"
                    value={selectedPrompt.description}
                    onChange={(e) =>
                      onUpdatePrompt(selectedPrompt.id, {
                        description: e.target.value,
                      })
                    }
                    placeholder="When should you use this editorial persona?"
                    className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    System Instruction
                  </label>
                  <textarea
                    rows={9}
                    value={selectedPrompt.content}
                    onChange={(e) =>
                      onUpdatePrompt(selectedPrompt.id, {
                        content: e.target.value,
                      })
                    }
                    placeholder="Write the exact system prompt sent to Gemini, Local LLM, OpenAI, or Grok..."
                    className="w-full px-4 py-3 text-sm font-mono leading-relaxed rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>

                {/* Live Automatic Story Bible Context Preview */}
                <div className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
                  <div>
                    <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                      Compiled Manuscript Context
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Automatically appended to your system prompt whenever you
                      co-write, draft alternative scenes, or generate plot
                      twists.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 text-xs text-zinc-600 dark:text-zinc-400 space-y-2">
                    <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                      <span>Active Manuscript</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200">
                        {activeBook.metadata.title}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                      <span>Active Chapter</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200">
                        {activeChapter?.title || 'None'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                      <span>Writing Style</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200">
                        {activeStyle ? activeStyle.name : 'None selected'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                      <span>Adult / Erotica Mode</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200">
                        {effectiveAdult.enabled
                          ? `${effectiveAdult.heatLevel} · ${effectiveAdult.vocabularyRegister}`
                          : 'Off'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                      <span>Included Character Sheets</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums truncate max-w-[60%] text-right">
                        {activeChars.length > 0
                          ? activeChars.map((c) => c.name).join(', ')
                          : 'None enabled'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-zinc-100 dark:border-zinc-800/80">
                      <span>Included Locations</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums truncate max-w-[60%] text-right">
                        {activeLocations.length > 0
                          ? activeLocations.map((l) => l.name).join(', ')
                          : 'None enabled'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-1">
                      <span>Story Outline Beats</span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums">
                        {activeBook.outline.length} beats
                      </span>
                    </div>
                    {seriesContext && (
                      <div className="flex items-center justify-between py-1 border-t border-zinc-100 dark:border-zinc-800/80">
                        <span>Series Continuity</span>
                        <span className="font-medium text-zinc-900 dark:text-zinc-200 tabular-nums">
                          {seriesContext.series.title} ·{' '}
                          {
                            seriesContext.series.continuityLedger.filter(
                              (e) => e.includeInContext
                            ).length
                          }{' '}
                          notes · {seriesContext.priorBooks.length} prior vol
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

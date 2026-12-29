import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BookProject,
  CharacterProfile,
  StorySeries,
} from '../types/studio';
import { CharacterVisualGallery } from './CharacterVisualGallery';

interface CharacterBibleViewProps {
  characters: CharacterProfile[];
  reusableCharacters: CharacterProfile[];
  adultModeEnabled: boolean;
  activeBookSeries?: StorySeries | null;
  allBooks: BookProject[];
  activeBookId: string;
  onAddCharacter: () => string;
  onImportCharacter: (
    profile: CharacterProfile,
    sharedSourceId?: string
  ) => string;
  onSaveCharacterToLibrary: (character: CharacterProfile) => void;
  onDeleteLibraryCharacter: (id: string) => void;
  onShareCharacterToSeries?: (character: CharacterProfile) => void;
  onUpdateCharacter: (id: string, patch: Partial<CharacterProfile>) => void;
  onDeleteCharacter: (id: string) => void;
  onGenerateTwistForCharacter: (characterName: string) => void;
}

export const CharacterBibleView: React.FC<CharacterBibleViewProps> = ({
  characters,
  reusableCharacters,
  adultModeEnabled,
  activeBookSeries,
  allBooks,
  activeBookId,
  onAddCharacter,
  onImportCharacter,
  onSaveCharacterToLibrary,
  onDeleteLibraryCharacter,
  onShareCharacterToSeries,
  onUpdateCharacter,
  onDeleteCharacter,
  onGenerateTwistForCharacter,
}) => {
  const [selectedId, setSelectedId] = useState<string>(characters[0]?.id || '');
  const [query, setQuery] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importQuery, setImportQuery] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [showIntimacyFields, setShowIntimacyFields] = useState<boolean>(
    adultModeEnabled
  );

  const filtered = characters.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.role.toLowerCase().includes(q) ||
      c.archetype.toLowerCase().includes(q)
    );
  });

  const activeCharacter =
    characters.find((c) => c.id === selectedId) || characters[0] || null;

  const hasIntimacyContent = Boolean(
    activeCharacter &&
      (activeCharacter.chemistryAndDynamics?.trim() ||
        activeCharacter.sensoryCuesAndKinks?.trim() ||
        activeCharacter.boundariesAndLimits?.trim())
  );

  const intimacyExpanded =
    adultModeEnabled || showIntimacyFields || hasIntimacyContent;

  const otherBooksWithChars = useMemo(
    () =>
      allBooks.filter((b) => b.id !== activeBookId && b.characters.length > 0),
    [allBooks, activeBookId]
  );

  const existingSharedIds = useMemo(
    () => new Set(characters.map((c) => c.sharedSourceId).filter(Boolean)),
    [characters]
  );

  const existingNames = useMemo(
    () => new Set(characters.map((c) => c.name.trim().toLowerCase())),
    [characters]
  );

  const isLinkedToSeries = Boolean(
    activeBookSeries &&
      activeCharacter?.sharedSourceId &&
      activeBookSeries.sharedCharacters.some(
        (sc) => sc.id === activeCharacter.sharedSourceId
      )
  );

  const handleAdd = () => {
    const id = onAddCharacter();
    setSelectedId(id);
    setSavedNotice(null);
  };

  const handleImportSelect = (
    profile: CharacterProfile,
    sharedSourceId?: string
  ) => {
    const newId = onImportCharacter(profile, sharedSourceId);
    setSelectedId(newId);
    setShowImportModal(false);
    setImportQuery('');
    setSavedNotice(null);
  };

  const normalizedImportQuery = importQuery.trim().toLowerCase();

  const filteredLibraryChars = reusableCharacters.filter(
    (c) =>
      !normalizedImportQuery ||
      c.name.toLowerCase().includes(normalizedImportQuery) ||
      c.role.toLowerCase().includes(normalizedImportQuery) ||
      c.archetype.toLowerCase().includes(normalizedImportQuery)
  );

  return (
    <div className="flex-1 min-w-0 h-full flex bg-[#FAFAFA] dark:bg-[#0E0E10] overflow-hidden relative">
      {/* Left Roster Column */}
      <div className="w-[300px] shrink-0 h-full flex flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
        <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                Character Bible
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                {characters.filter((c) => c.includeInContext).length} of{' '}
                {characters.length} active in AI context
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                title="Reuse character from a series or another project"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Reuse</span>
              </button>
              <button
                type="button"
                onClick={handleAdd}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter characters..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No characters match your filter.
            </div>
          ) : (
            filtered.map((char) => {
              const isSelected = activeCharacter?.id === char.id;
              const initial = (char.name || '?').trim().charAt(0).toUpperCase();
              const extraCount = char.galleryImages?.length || 0;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(char.id);
                    setSavedNotice(null);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-center gap-3 ${
                    isSelected
                      ? 'bg-zinc-100/90 dark:bg-zinc-800/70'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/35'
                  }`}
                >
                  {char.portraitUrl ? (
                    <img
                      src={char.portraitUrl}
                      alt={char.name || 'Character'}
                      className="w-9 h-9 rounded-lg object-cover shrink-0 border border-zinc-200/80 dark:border-zinc-700/80"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg shrink-0 border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      {initial}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {char.name || 'Unnamed Character'}
                      </span>
                      <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                        {char.includeInContext ? 'In context' : 'Muted'}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {char.role || 'Supporting'}
                      {char.archetype ? ` · ${char.archetype}` : ''}
                      {char.sharedSourceId ? ' · Shared' : ''}
                      {extraCount > 0 ? ` · +${extraCount} img` : ''}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Character Dossier Editor */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto">
        {!activeCharacter ? (
          <div className="h-full flex flex-col items-center justify-center p-10 text-center">
            <h3 className="font-display text-xl text-zinc-900 dark:text-zinc-100">
              Build Your Character Bible
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mt-2">
              Document motivations, core wounds, and three-stage arcs—or import
              recurring characters from your series and other projects.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={handleAdd}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Create First Character
              </button>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Reuse Existing Character
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-8 sm:px-12 py-10 space-y-8">
            {/* Header & Actions */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div className="flex-1 min-w-[240px]">
                <input
                  type="text"
                  value={activeCharacter.name}
                  onChange={(e) =>
                    onUpdateCharacter(activeCharacter.id, {
                      name: e.target.value,
                    })
                  }
                  placeholder="Character Name"
                  className="w-full bg-transparent font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                  <input
                    type="text"
                    value={activeCharacter.role}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, {
                        role: e.target.value,
                      })
                    }
                    placeholder="Role (e.g. Protagonist)"
                    className="bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none py-0.5"
                  />
                  <span aria-hidden="true">·</span>
                  <input
                    type="text"
                    value={activeCharacter.archetype}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, {
                        archetype: e.target.value,
                      })
                    }
                    placeholder="Archetype"
                    className="bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none py-0.5"
                  />
                </div>

                {(isLinkedToSeries || savedNotice) && (
                  <div className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                    {savedNotice ||
                      (activeBookSeries
                        ? `Linked to ${activeBookSeries.title} shared cast`
                        : '')}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCharacter(activeCharacter.id, {
                      includeInContext: !activeCharacter.includeInContext,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    activeCharacter.includeInContext
                      ? 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {activeCharacter.includeInContext && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {activeCharacter.includeInContext
                      ? 'In AI Context'
                      : 'Excluded from AI'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSaveCharacterToLibrary(activeCharacter);
                    setSavedNotice(
                      `Saved “${activeCharacter.name || 'Character'}” to Reusable Character Library`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save to Library</span>
                </button>

                {activeBookSeries && onShareCharacterToSeries && (
                  <button
                    type="button"
                    onClick={() => {
                      onShareCharacterToSeries(activeCharacter);
                      setSavedNotice(
                        isLinkedToSeries
                          ? `Updated in ${activeBookSeries.title} shared cast`
                          : `Saved to ${activeBookSeries.title} shared cast`
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      {isLinkedToSeries
                        ? 'Update Series Cast'
                        : 'Save to Series Cast'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onGenerateTwistForCharacter(activeCharacter.name)
                  }
                  className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  Suggest Arc Twist
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteCharacter(activeCharacter.id)}
                  title="Delete character"
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Visual References: Portrait + up to 3 Additional Images */}
            <CharacterVisualGallery
              characterName={activeCharacter.name}
              portraitUrl={activeCharacter.portraitUrl}
              galleryImages={activeCharacter.galleryImages || []}
              onUpdatePortrait={(portraitUrl) =>
                onUpdateCharacter(activeCharacter.id, { portraitUrl })
              }
              onUpdateGallery={(galleryImages) =>
                onUpdateCharacter(activeCharacter.id, { galleryImages })
              }
            />

            {/* Core Traits Grid */}
            <div className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Age & Physical Build
                </label>
                <input
                  type="text"
                  value={activeCharacter.ageAndBuild || ''}
                  onChange={(e) =>
                    onUpdateCharacter(activeCharacter.id, {
                      ageAndBuild: e.target.value,
                    })
                  }
                  placeholder="e.g. Late 20s, tall and broad-shouldered, warm olive skin, sharp jawline, quiet physical confidence..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Appearance & Speech Voice
                </label>
                <textarea
                  rows={3}
                  value={activeCharacter.appearanceAndVoice}
                  onChange={(e) =>
                    onUpdateCharacter(activeCharacter.id, {
                      appearanceAndVoice: e.target.value,
                    })
                  }
                  placeholder="Cadence, physical tells, scent, vocabulary, posture..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Relationships & Loyalties
                </label>
                <textarea
                  rows={3}
                  value={activeCharacter.relationships}
                  onChange={(e) =>
                    onUpdateCharacter(activeCharacter.id, {
                      relationships: e.target.value,
                    })
                  }
                  placeholder="Key bonds, rivalries, debts, and unspoken tensions..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Core Motivation / Desire
                </label>
                <textarea
                  rows={3}
                  value={activeCharacter.motivation}
                  onChange={(e) =>
                    onUpdateCharacter(activeCharacter.id, {
                      motivation: e.target.value,
                    })
                  }
                  placeholder="What they pursue relentlessly across the story..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Core Flaw / Emotional Wound
                </label>
                <textarea
                  rows={3}
                  value={activeCharacter.flawOrWound}
                  onChange={(e) =>
                    onUpdateCharacter(activeCharacter.id, {
                      flawOrWound: e.target.value,
                    })
                  }
                  placeholder="The blind spot or misbelief the plot will test..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>
            </div>

            {/* Intimacy, Chemistry & Boundaries Section */}
            <div className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                    Intimacy, Chemistry & Sensory Profile
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Optional adult & romance craft details automatically fed into
                    AI scenes when this character is in context.
                  </p>
                </div>
                {!adultModeEnabled && !hasIntimacyContent && (
                  <button
                    type="button"
                    onClick={() => setShowIntimacyFields((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {intimacyExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Expand</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {intimacyExpanded && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Chemistry & Intimate Dynamics
                    </label>
                    <textarea
                      rows={3}
                      value={activeCharacter.chemistryAndDynamics || ''}
                      onChange={(e) =>
                        onUpdateCharacter(activeCharacter.id, {
                          chemistryAndDynamics: e.target.value,
                        })
                      }
                      placeholder="Dynamic style (dominant, yielding, switch, playful, possessive, tender), how they initiate or respond, power shifts..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Sensory Cues, Turn-Ons & Vocalization
                    </label>
                    <textarea
                      rows={3}
                      value={activeCharacter.sensoryCuesAndKinks || ''}
                      onChange={(e) =>
                        onUpdateCharacter(activeCharacter.id, {
                          sensoryCuesAndKinks: e.target.value,
                        })
                      }
                      placeholder="Sensitive spots, preferred touch/pace, kinks, dirty talk or quiet breathy reactions, eye contact habits..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      Boundaries, Consent Style & Aftercare
                    </label>
                    <textarea
                      rows={3}
                      value={activeCharacter.boundariesAndLimits || ''}
                      onChange={(e) =>
                        onUpdateCharacter(activeCharacter.id, {
                          boundariesAndLimits: e.target.value,
                        })
                      }
                      placeholder="Character-specific boundaries, check-in style, emotional vulnerabilities, aftercare habits..."
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Three-Stage Character Arc */}
            <div className="pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-5">
              <div>
                <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  Character Arc Progression
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Used by the Plot Twist & Pacing Lab to ensure every turn tests
                  meaningful character change.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    01. Starting State
                  </label>
                  <textarea
                    rows={4}
                    value={activeCharacter.arc.startingState}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, {
                        arc: {
                          ...activeCharacter.arc,
                          startingState: e.target.value,
                        },
                      })
                    }
                    placeholder="Who they are when Chapter 1 opens..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    02. Midpoint Shift
                  </label>
                  <textarea
                    rows={4}
                    value={activeCharacter.arc.midpointShift}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, {
                        arc: {
                          ...activeCharacter.arc,
                          midpointShift: e.target.value,
                        },
                      })
                    }
                    placeholder="The revelation or crisis that breaks their initial certainty..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    03. Resolution
                  </label>
                  <textarea
                    rows={4}
                    value={activeCharacter.arc.resolution}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, {
                        arc: {
                          ...activeCharacter.arc,
                          resolution: e.target.value,
                        },
                      })
                    }
                    placeholder="Who they become—or what they sacrifice—at the climax..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reuse / Import Character Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  Reuse Character Profile
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Import a character from your series cast or any other
                  manuscript.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-zinc-200/70 dark:border-zinc-800/70">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={importQuery}
                  onChange={(e) => setImportQuery(e.target.value)}
                  placeholder="Search characters across series and projects..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {filteredLibraryChars.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Reusable Character Library
                  </div>
                  <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
                    {filteredLibraryChars.map((char) => {
                      const alreadyPresent = existingNames.has(
                        char.name.trim().toLowerCase()
                      );
                      return (
                        <div
                          key={char.id}
                          className="p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {char.portraitUrl && (
                              <img
                                src={char.portraitUrl}
                                alt={char.name}
                                className="w-8 h-8 rounded-md object-cover shrink-0 border border-zinc-200/80 dark:border-zinc-700/80"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                {char.name}
                              </div>
                              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                {char.role || 'Reusable'}
                                {char.archetype ? ` · ${char.archetype}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleImportSelect(char)}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                            >
                              {alreadyPresent ? 'Import Copy' : 'Import'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteLibraryCharacter(char.id)}
                              title="Remove from reusable library"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeBookSeries && activeBookSeries.sharedCharacters.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {activeBookSeries.title} · Shared Series Cast
                  </div>
                  <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
                    {activeBookSeries.sharedCharacters
                      .filter(
                        (c) =>
                          !normalizedImportQuery ||
                          c.name.toLowerCase().includes(normalizedImportQuery) ||
                          c.role.toLowerCase().includes(normalizedImportQuery)
                      )
                      .map((char) => {
                        const alreadyPresent =
                          existingSharedIds.has(char.id) ||
                          existingNames.has(char.name.trim().toLowerCase());
                        return (
                          <div
                            key={char.id}
                            className="p-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {char.portraitUrl && (
                                <img
                                  src={char.portraitUrl}
                                  alt={char.name}
                                  className="w-8 h-8 rounded-md object-cover shrink-0 border border-zinc-200/80 dark:border-zinc-700/80"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                  {char.name}
                                </div>
                                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                  {char.role || 'Recurring'}
                                  {char.archetype ? ` · ${char.archetype}` : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleImportSelect(char, char.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                            >
                              {alreadyPresent ? 'Import Copy' : 'Import'}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {otherBooksWithChars.length > 0 ? (
                otherBooksWithChars.map((otherBook) => {
                  const matchingChars = otherBook.characters.filter(
                    (c) =>
                      !normalizedImportQuery ||
                      c.name.toLowerCase().includes(normalizedImportQuery) ||
                      c.role.toLowerCase().includes(normalizedImportQuery) ||
                      otherBook.metadata.title
                        .toLowerCase()
                        .includes(normalizedImportQuery)
                  );
                  if (matchingChars.length === 0) return null;
                  return (
                    <div key={otherBook.id} className="space-y-2">
                      <div className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        From “{otherBook.metadata.title}”
                      </div>
                      <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
                        {matchingChars.map((char) => (
                          <div
                            key={char.id}
                            className="p-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {char.portraitUrl && (
                                <img
                                  src={char.portraitUrl}
                                  alt={char.name}
                                  className="w-8 h-8 rounded-md object-cover shrink-0 border border-zinc-200/80 dark:border-zinc-700/80"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                  {char.name}
                                </div>
                                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                  {char.role || 'Supporting'}
                                  {char.archetype ? ` · ${char.archetype}` : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleImportSelect(char, char.sharedSourceId)
                              }
                              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                            >
                              Import
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              ) : (
                !activeBookSeries?.sharedCharacters.length &&
                filteredLibraryChars.length === 0 && (
                  <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No reusable characters found yet. Save any character sheet to
                    your library to reuse across projects.
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

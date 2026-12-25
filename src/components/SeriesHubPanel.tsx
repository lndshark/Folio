import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Link2Off,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  BookProject,
  CharacterProfile,
  ContinuityCategory,
  ContinuityEntry,
  StorySeries,
} from '../types/studio';
import { totalBookWords } from '../utils/manuscript';
import { BookCoverArt } from './BookCoverArt';

interface SeriesHubPanelProps {
  series: StorySeries;
  allBooks: BookProject[];
  onClose: () => void;
  onUpdateSeries: (seriesId: string, patch: Partial<StorySeries>) => void;
  onDeleteSeries: (seriesId: string) => void;
  onOpenBook: (bookId: string) => void;
  onCreateBookInSeries: (params: {
    title: string;
    seriesId: string;
    copySharedCharacters: boolean;
  }) => void;
  onAssignBookToSeries: (bookId: string, seriesId: string | undefined) => void;
  onReorderSeriesBook: (
    seriesId: string,
    bookId: string,
    direction: 'up' | 'down'
  ) => void;
  onCopySharedCharacterToBook: (
    sharedChar: CharacterProfile,
    targetBookId: string
  ) => void;
  onSyncSharedCharacterToLinkedBooks: (sharedChar: CharacterProfile) => number;
}

type HubTab = 'volumes' | 'cast' | 'continuity';

const CONTINUITY_CATEGORIES: ContinuityCategory[] = [
  'World Rule',
  'Timeline Event',
  'Resolved Thread',
  'Open Mystery',
  'Location',
];

export const SeriesHubPanel: React.FC<SeriesHubPanelProps> = ({
  series,
  allBooks,
  onClose,
  onUpdateSeries,
  onDeleteSeries,
  onOpenBook,
  onCreateBookInSeries,
  onAssignBookToSeries,
  onReorderSeriesBook,
  onCopySharedCharacterToBook,
  onSyncSharedCharacterToLinkedBooks,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('volumes');
  const [confirmDeleteSeries, setConfirmDeleteSeries] = useState(false);

  // Volumes tab state
  const [newVolumeTitle, setNewVolumeTitle] = useState('');
  const [copyCastOnNew, setCopyCastOnNew] = useState(true);
  const [linkBookId, setLinkBookId] = useState('');

  // Shared Cast tab state
  const [selectedCharId, setSelectedCharId] = useState<string>(
    series.sharedCharacters[0]?.id || ''
  );
  const [copyTargetBookId, setCopyTargetBookId] = useState<string>('');
  const [castFeedback, setCastFeedback] = useState<string | null>(null);

  // Continuity Ledger tab state
  const [categoryFilter, setCategoryFilter] = useState<
    ContinuityCategory | 'All'
  >('All');

  const seriesBooks = useMemo(
    () =>
      allBooks
        .filter((b) => b.seriesId === series.id)
        .sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999)),
    [allBooks, series.id]
  );

  const standaloneBooks = useMemo(
    () => allBooks.filter((b) => !b.seriesId),
    [allBooks]
  );

  const activeSharedChar =
    series.sharedCharacters.find((c) => c.id === selectedCharId) ||
    series.sharedCharacters[0] ||
    null;

  const filteredLedger = useMemo(() => {
    if (categoryFilter === 'All') return series.continuityLedger;
    return series.continuityLedger.filter((e) => e.category === categoryFilter);
  }, [series.continuityLedger, categoryFilter]);

  const handleAddVolume = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newVolumeTitle.trim();
    if (!title) return;
    onCreateBookInSeries({
      title,
      seriesId: series.id,
      copySharedCharacters: copyCastOnNew,
    });
    setNewVolumeTitle('');
  };

  const handleAddSharedChar = () => {
    const id = `shared-${Date.now()}`;
    const newChar: CharacterProfile = {
      id,
      name: 'New Series Character',
      role: 'Recurring',
      archetype: '',
      appearanceAndVoice: '',
      motivation: '',
      flawOrWound: '',
      relationships: '',
      arc: {
        startingState: '',
        midpointShift: '',
        resolution: '',
      },
      includeInContext: true,
    };
    onUpdateSeries(series.id, {
      sharedCharacters: [...series.sharedCharacters, newChar],
    });
    setSelectedCharId(id);
  };

  const handleUpdateSharedChar = (
    charId: string,
    patch: Partial<CharacterProfile>
  ) => {
    onUpdateSeries(series.id, {
      sharedCharacters: series.sharedCharacters.map((c) =>
        c.id === charId ? { ...c, ...patch } : c
      ),
    });
  };

  const handleDeleteSharedChar = (charId: string) => {
    const remaining = series.sharedCharacters.filter((c) => c.id !== charId);
    onUpdateSeries(series.id, { sharedCharacters: remaining });
    setSelectedCharId(remaining[0]?.id || '');
  };

  const handleAddContinuityEntry = () => {
    const entry: ContinuityEntry = {
      id: `cont-${Date.now()}`,
      category: categoryFilter === 'All' ? 'World Rule' : categoryFilter,
      title: 'New Continuity Fact',
      details: '',
      sourceBookId: seriesBooks[0]?.id,
      includeInContext: true,
    };
    onUpdateSeries(series.id, {
      continuityLedger: [entry, ...series.continuityLedger],
    });
  };

  const handleUpdateContinuityEntry = (
    entryId: string,
    patch: Partial<ContinuityEntry>
  ) => {
    onUpdateSeries(series.id, {
      continuityLedger: series.continuityLedger.map((entry) =>
        entry.id === entryId ? { ...entry, ...patch } : entry
      ),
    });
  };

  const handleDeleteContinuityEntry = (entryId: string) => {
    onUpdateSeries(series.id, {
      continuityLedger: series.continuityLedger.filter((e) => e.id !== entryId),
    });
  };

  const effectiveTargetBookId = copyTargetBookId || seriesBooks[0]?.id || '';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E10] overflow-hidden">
      {/* Series Header */}
      <div className="shrink-0 px-6 sm:px-10 pt-6 pb-5 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Library</span>
            </button>

            <div className="flex items-center gap-3">
              {confirmDeleteSeries ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Unlink books & delete series?
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteSeries(series.id)}
                    className="px-2.5 py-1 rounded-md bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSeries(false)}
                    className="px-2 py-1 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSeries(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Series</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <input
              type="text"
              value={series.title}
              onChange={(e) =>
                onUpdateSeries(series.id, { title: e.target.value })
              }
              placeholder="Series Title"
              className="w-full bg-transparent font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none"
            />
            <input
              type="text"
              value={series.description}
              onChange={(e) =>
                onUpdateSeries(series.id, { description: e.target.value })
              }
              placeholder="Short series tagline or genre note..."
              className="w-full bg-transparent text-sm text-zinc-500 dark:text-zinc-400 focus:outline-none"
            />
            <textarea
              rows={2}
              value={series.premise}
              onChange={(e) =>
                onUpdateSeries(series.id, { premise: e.target.value })
              }
              placeholder="Overarching multi-book premise & thematic spine (fed directly into AI continuity context)..."
              className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
            />
          </div>

          {/* Sub-navigation tabs */}
          <div className="flex items-center gap-7 border-t border-zinc-200/70 dark:border-zinc-800/70 pt-4 text-sm">
            {(
              [
                {
                  id: 'volumes',
                  label: `Volumes (${seriesBooks.length})`,
                },
                {
                  id: 'cast',
                  label: `Shared Cast (${series.sharedCharacters.length})`,
                },
                {
                  id: 'continuity',
                  label: `Continuity Ledger (${series.continuityLedger.length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-1 border-b-2 transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'border-blue-600 dark:border-blue-400 text-zinc-900 dark:text-zinc-100 font-medium'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-10 py-8">
        <div className="max-w-5xl mx-auto">
          {/* TAB 1: VOLUMES */}
          {activeTab === 'volumes' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                    Reading & Continuity Order
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    When writing a later book, Folio automatically supplies the
                    AI with chapter summaries and character arc resolutions from
                    all earlier volumes.
                  </p>
                </div>
              </div>

              {seriesBooks.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  No books in this series yet. Create the first volume below or
                  link an existing manuscript.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl bg-white dark:bg-[#141417]">
                  {seriesBooks.map((book, index) => (
                    <div
                      key={book.id}
                      className="p-4 flex items-center gap-4 justify-between"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-12 shrink-0">
                          <BookCoverArt
                            book={book}
                            seriesTitle={series.title}
                            compact
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                            Book {book.seriesOrder ?? index + 1}
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenBook(book.id)}
                            className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left truncate block"
                          >
                            {book.metadata.title}
                          </button>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                            {totalBookWords(book).toLocaleString()} words ·{' '}
                            {book.chapters.length} chapters ·{' '}
                            {book.characters.length} characters
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() =>
                            onReorderSeriesBook(series.id, book.id, 'up')
                          }
                          title="Move earlier in series"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 transition-colors"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={index === seriesBooks.length - 1}
                          onClick={() =>
                            onReorderSeriesBook(series.id, book.id, 'down')
                          }
                          title="Move later in series"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 transition-colors"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAssignBookToSeries(book.id, undefined)
                          }
                          title="Remove from series (keeps manuscript)"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          <Link2Off className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenBook(book.id)}
                          className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Open</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Volume + Link Existing Standalone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form
                  onSubmit={handleAddVolume}
                  className="p-5 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#141417] space-y-3"
                >
                  <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Start Book {seriesBooks.length + 1} in this Series
                  </h4>
                  <input
                    type="text"
                    value={newVolumeTitle}
                    onChange={(e) => setNewVolumeTitle(e.target.value)}
                    placeholder="Next volume title..."
                    className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                  />
                  {series.sharedCharacters.length > 0 && (
                    <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={copyCastOnNew}
                        onChange={(e) => setCopyCastOnNew(e.target.checked)}
                        className="rounded border-zinc-300 dark:border-zinc-700 accent-blue-600"
                      />
                      <span>
                        Import {series.sharedCharacters.length} shared series
                        character
                        {series.sharedCharacters.length === 1 ? '' : 's'} into
                        the new book
                      </span>
                    </label>
                  )}
                  <button
                    type="submit"
                    disabled={!newVolumeTitle.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Volume {seriesBooks.length + 1}</span>
                  </button>
                </form>

                <div className="p-5 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#141417] space-y-3">
                  <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Link an Existing Standalone Manuscript
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Add a standalone project to this series without losing its
                    chapters or character bibles.
                  </p>
                  <div className="flex items-center gap-2">
                    <select
                      value={linkBookId}
                      onChange={(e) => setLinkBookId(e.target.value)}
                      disabled={standaloneBooks.length === 0}
                      className="flex-1 px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none disabled:opacity-50"
                    >
                      <option value="">
                        {standaloneBooks.length === 0
                          ? 'No standalone books available'
                          : 'Select standalone manuscript...'}
                      </option>
                      {standaloneBooks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.metadata.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!linkBookId}
                      onClick={() => {
                        if (!linkBookId) return;
                        onAssignBookToSeries(linkBookId, series.id);
                        setLinkBookId('');
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      Add to Series
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SHARED CAST */}
          {activeTab === 'cast' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Roster */}
              <div className="lg:col-span-4 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#141417] overflow-hidden flex flex-col">
                <div className="p-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      Reusable Series Cast
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Carry characters across volumes
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSharedChar}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                  {series.sharedCharacters.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      Add recurring characters here or promote any character
                      from a book’s Character Bible.
                    </div>
                  ) : (
                    series.sharedCharacters.map((char) => {
                      const isSelected = activeSharedChar?.id === char.id;
                      const linkedCount = seriesBooks.filter((b) =>
                        b.characters.some((bc) => bc.sharedSourceId === char.id)
                      ).length;
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => {
                            setSelectedCharId(char.id);
                            setCastFeedback(null);
                          }}
                          className={`w-full text-left px-4 py-3 transition-colors ${
                            isSelected
                              ? 'bg-zinc-100/90 dark:bg-zinc-800/70'
                              : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/35'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {char.name || 'Unnamed'}
                            </span>
                            <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                              {linkedCount} vol
                            </span>
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {char.role || 'Recurring'}
                            {char.archetype ? ` · ${char.archetype}` : ''}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Editor */}
              <div className="lg:col-span-8">
                {!activeSharedChar ? (
                  <div className="p-10 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center space-y-3">
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Create a shared character profile to keep voices, flaws,
                      and relationships consistent across every volume in this
                      series.
                    </p>
                    <button
                      type="button"
                      onClick={handleAddSharedChar}
                      className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                    >
                      Create Shared Character
                    </button>
                  </div>
                ) : (
                  <div className="p-6 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#141417] space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-zinc-200/70 dark:border-zinc-800/70">
                      <div className="flex-1 min-w-[200px]">
                        <input
                          type="text"
                          value={activeSharedChar.name}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              name: e.target.value,
                            })
                          }
                          placeholder="Character Name"
                          className="w-full bg-transparent font-display text-2xl font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none"
                        />
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-500">
                          <input
                            type="text"
                            value={activeSharedChar.role}
                            onChange={(e) =>
                              handleUpdateSharedChar(activeSharedChar.id, {
                                role: e.target.value,
                              })
                            }
                            placeholder="Role"
                            className="bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none"
                          />
                          <span>·</span>
                          <input
                            type="text"
                            value={activeSharedChar.archetype}
                            onChange={(e) =>
                              handleUpdateSharedChar(activeSharedChar.id, {
                                archetype: e.target.value,
                              })
                            }
                            placeholder="Archetype"
                            className="bg-transparent border-b border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-700 dark:text-zinc-300 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              includeInContext:
                                !activeSharedChar.includeInContext,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                            activeSharedChar.includeInContext
                              ? 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                          }`}
                        >
                          {activeSharedChar.includeInContext && (
                            <Check className="w-3 h-3" />
                          )}
                          <span>
                            {activeSharedChar.includeInContext
                              ? 'In Series AI Context'
                              : 'Muted'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteSharedChar(activeSharedChar.id)
                          }
                          title="Delete shared character"
                          className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Cross-volume Reuse Controls */}
                    {seriesBooks.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800">
                        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                          <select
                            value={effectiveTargetBookId}
                            onChange={(e) =>
                              setCopyTargetBookId(e.target.value)
                            }
                            className="flex-1 px-2.5 py-1.5 text-xs rounded-md bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200"
                          >
                            {seriesBooks.map((b) => (
                              <option key={b.id} value={b.id}>
                                Book {b.seriesOrder ?? '?'}: {b.metadata.title}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              if (!effectiveTargetBookId) return;
                              onCopySharedCharacterToBook(
                                activeSharedChar,
                                effectiveTargetBookId
                              );
                              const target = seriesBooks.find(
                                (b) => b.id === effectiveTargetBookId
                              );
                              setCastFeedback(
                                `Copied to "${target?.metadata.title || 'volume'}".`
                              );
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 whitespace-nowrap"
                          >
                            <Copy className="w-3 h-3" />
                            <span>Copy to Book</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const updated =
                              onSyncSharedCharacterToLinkedBooks(
                                activeSharedChar
                              );
                            setCastFeedback(
                              updated > 0
                                ? `Synced core traits to ${updated} linked volume${updated === 1 ? '' : 's'}.`
                                : 'No volumes currently link to this profile.'
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 whitespace-nowrap"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Sync Linked Books</span>
                        </button>
                      </div>
                    )}

                    {castFeedback && (
                      <div className="text-xs text-blue-600 dark:text-blue-400">
                        {castFeedback}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Appearance & Speech Voice
                        </label>
                        <textarea
                          rows={3}
                          value={activeSharedChar.appearanceAndVoice}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              appearanceAndVoice: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Series Relationships & Loyalties
                        </label>
                        <textarea
                          rows={3}
                          value={activeSharedChar.relationships}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              relationships: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Core Motivation
                        </label>
                        <textarea
                          rows={2}
                          value={activeSharedChar.motivation}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              motivation: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Core Flaw / Wound
                        </label>
                        <textarea
                          rows={2}
                          value={activeSharedChar.flawOrWound}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              flawOrWound: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                      </div>
                    </div>

                    <div className="pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70 grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Series Arc · Beginning
                        </label>
                        <textarea
                          rows={3}
                          value={activeSharedChar.arc.startingState}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              arc: {
                                ...activeSharedChar.arc,
                                startingState: e.target.value,
                              },
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Series Arc · Turning Point
                        </label>
                        <textarea
                          rows={3}
                          value={activeSharedChar.arc.midpointShift}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              arc: {
                                ...activeSharedChar.arc,
                                midpointShift: e.target.value,
                              },
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          Series Arc · Destination
                        </label>
                        <textarea
                          rows={3}
                          value={activeSharedChar.arc.resolution}
                          onChange={(e) =>
                            handleUpdateSharedChar(activeSharedChar.id, {
                              arc: {
                                ...activeSharedChar.arc,
                                resolution: e.target.value,
                              },
                            })
                          }
                          className="w-full px-2.5 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: CONTINUITY LEDGER */}
          {activeTab === 'continuity' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                    Series Continuity Ledger
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Track immutable world rules, timeline milestones, resolved
                    plot threads, and lingering mysteries across every book.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleAddContinuityEntry}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Continuity Note</span>
                </button>
              </div>

              {/* Category Filter Row */}
              <div className="flex flex-wrap items-center gap-4 text-xs border-b border-zinc-200/80 dark:border-zinc-800/80 pb-3">
                {(['All', ...CONTINUITY_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`transition-colors whitespace-nowrap ${
                      categoryFilter === cat
                        ? 'text-blue-600 dark:text-blue-400 font-medium'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {filteredLedger.length === 0 ? (
                <div className="p-8 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No continuity entries in this category yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredLedger.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#141417] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <input
                          type="text"
                          value={entry.title}
                          onChange={(e) =>
                            handleUpdateContinuityEntry(entry.id, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Continuity title..."
                          className="flex-1 min-w-[200px] bg-transparent font-medium text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
                        />

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            value={entry.category}
                            onChange={(e) =>
                              handleUpdateContinuityEntry(entry.id, {
                                category: e.target.value as ContinuityCategory,
                              })
                            }
                            className="px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                          >
                            {CONTINUITY_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>

                          <select
                            value={entry.sourceBookId || ''}
                            onChange={(e) =>
                              handleUpdateContinuityEntry(entry.id, {
                                sourceBookId: e.target.value || undefined,
                              })
                            }
                            className="px-2.5 py-1 text-xs rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 max-w-[170px]"
                          >
                            <option value="">Series-wide</option>
                            {seriesBooks.map((b) => (
                              <option key={b.id} value={b.id}>
                                Book {b.seriesOrder ?? '?'}: {b.metadata.title}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateContinuityEntry(entry.id, {
                                includeInContext: !entry.includeInContext,
                              })
                            }
                            className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                              entry.includeInContext
                                ? 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-400'
                            }`}
                          >
                            {entry.includeInContext ? 'In AI' : 'Muted'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteContinuityEntry(entry.id)
                            }
                            title="Delete continuity note"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={entry.details}
                        onChange={(e) =>
                          handleUpdateContinuityEntry(entry.id, {
                            details: e.target.value,
                          })
                        }
                        placeholder="Describe the canonical fact, consequence, or unanswered clue..."
                        className="w-full px-3 py-2 text-xs leading-relaxed rounded-lg bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-y"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  Layers,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  BookProject,
  CharacterProfile,
  StorySeries,
} from '../types/studio';
import { totalBookWords } from '../utils/manuscript';
import { BookCoverArt } from './BookCoverArt';
import { SeriesHubPanel } from './SeriesHubPanel';
import { FolioLogoMark } from './Sidebar';

interface LibraryViewProps {
  currentUser: AuthUser;
  books: BookProject[];
  seriesList: StorySeries[];
  darkMode: boolean;
  initialSeriesHubId?: string | null;
  onClearInitialSeriesHub?: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenFreestyle: () => void;
  onOpenBook: (bookId: string) => void;
  onCreateBook: (params: {
    title: string;
    author?: string;
    genre?: string;
    seriesId?: string;
    copySharedCharacters?: boolean;
    adultMode?: boolean;
  }) => void;
  onDeleteBook: (bookId: string) => void;
  onAssignBookToSeries: (bookId: string, seriesId: string | undefined) => void;
  onReorderSeriesBook: (
    seriesId: string,
    bookId: string,
    direction: 'up' | 'down'
  ) => void;
  onCreateSeries: (params: {
    title: string;
    description: string;
    premise: string;
  }) => string;
  onUpdateSeries: (seriesId: string, patch: Partial<StorySeries>) => void;
  onDeleteSeries: (seriesId: string) => void;
  onCopySharedCharacterToBook: (
    sharedChar: CharacterProfile,
    targetBookId: string
  ) => void;
  onSyncSharedCharacterToLinkedBooks: (sharedChar: CharacterProfile) => number;
}

type LibraryFilter = 'all' | 'series' | 'standalone';

export const LibraryView: React.FC<LibraryViewProps> = ({
  currentUser,
  books,
  seriesList,
  darkMode,
  initialSeriesHubId,
  onClearInitialSeriesHub,
  onToggleTheme,
  onOpenSettings,
  onOpenFreestyle,
  onOpenBook,
  onCreateBook,
  onDeleteBook,
  onAssignBookToSeries,
  onReorderSeriesBook,
  onCreateSeries,
  onUpdateSeries,
  onDeleteSeries,
  onCopySharedCharacterToBook,
  onSyncSharedCharacterToLinkedBooks,
}) => {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSeriesHubId, setActiveSeriesHubId] = useState<string | null>(
    initialSeriesHubId || null
  );

  // Modals
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectAuthor, setNewProjectAuthor] = useState(
    currentUser.displayName || ''
  );
  const [newProjectGenre, setNewProjectGenre] = useState('Literary Fiction');
  const [newProjectSeriesId, setNewProjectSeriesId] = useState('');
  const [copySeriesCast, setCopySeriesCast] = useState(true);
  const [newProjectAdultMode, setNewProjectAdultMode] = useState(false);

  const [showNewSeries, setShowNewSeries] = useState(false);
  const [newSeriesTitle, setNewSeriesTitle] = useState('');
  const [newSeriesDesc, setNewSeriesDesc] = useState('');
  const [newSeriesPremise, setNewSeriesPremise] = useState('');

  const [confirmDeleteBookId, setConfirmDeleteBookId] = useState<string | null>(
    null
  );

  const seriesById = useMemo(() => {
    const map = new Map<string, StorySeries>();
    for (const s of seriesList) {
      map.set(s.id, s);
    }
    return map;
  }, [seriesList]);

  const activeSeriesHub = activeSeriesHubId
    ? seriesById.get(activeSeriesHubId) || null
    : null;

  const totalWords = useMemo(
    () => books.reduce((sum, b) => sum + totalBookWords(b), 0),
    [books]
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books
      .filter((book) => {
        if (filter === 'series' && !book.seriesId) return false;
        if (filter === 'standalone' && book.seriesId) return false;
        if (!q) return true;
        const seriesName = book.seriesId
          ? seriesById.get(book.seriesId)?.title || ''
          : '';
        return (
          book.metadata.title.toLowerCase().includes(q) ||
          book.metadata.author.toLowerCase().includes(q) ||
          book.metadata.genre.toLowerCase().includes(q) ||
          seriesName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Keep series volumes grouped & ordered when viewing series
        if (a.seriesId && a.seriesId === b.seriesId) {
          return (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999);
        }
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      });
  }, [books, filter, searchQuery, seriesById]);

  const handleCloseHub = () => {
    setActiveSeriesHubId(null);
    onClearInitialSeriesHub?.();
  };

  const handleCreateProjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newProjectTitle.trim();
    if (!title) return;
    onCreateBook({
      title,
      author: newProjectAuthor.trim() || currentUser.displayName,
      genre:
        newProjectGenre.trim() ||
        (newProjectAdultMode ? 'Adult Erotica' : 'Fiction'),
      seriesId: newProjectSeriesId || undefined,
      copySharedCharacters: Boolean(newProjectSeriesId) && copySeriesCast,
      adultMode: newProjectAdultMode,
    });
    setNewProjectTitle('');
    setNewProjectSeriesId('');
    setNewProjectAdultMode(false);
    setShowNewProject(false);
  };

  const handleCreateSeriesSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSeriesTitle.trim();
    if (!title) return;
    const id = onCreateSeries({
      title,
      description: newSeriesDesc.trim(),
      premise: newSeriesPremise.trim(),
    });
    setNewSeriesTitle('');
    setNewSeriesDesc('');
    setNewSeriesPremise('');
    setShowNewSeries(false);
    setActiveSeriesHubId(id);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E10] text-zinc-900 dark:text-zinc-100">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-14 shrink-0 px-6 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215] flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleCloseHub}
            className="focus:outline-none"
          >
            <FolioLogoMark />
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm">
          {(
            [
              { id: 'all', label: 'All Projects' },
              { id: 'series', label: 'Series' },
              { id: 'standalone', label: 'Standalone' },
            ] as const
          ).map((tab) => {
            const isActive = !activeSeriesHub && filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  handleCloseHub();
                  setFilter(tab.id);
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'border-blue-600 dark:border-blue-400 text-zinc-900 dark:text-zinc-100 font-medium'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenFreestyle}
            className="py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 border-transparent text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400"
          >
            Freestyle Mode
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {darkMode ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings & Account"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">@{currentUser.username}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewProject(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>
        </div>
      </header>

      {/* Series Continuity Hub OR Cover Grid Library */}
      {activeSeriesHub ? (
        <SeriesHubPanel
          series={activeSeriesHub}
          allBooks={books}
          onClose={handleCloseHub}
          onUpdateSeries={onUpdateSeries}
          onDeleteSeries={(seriesId) => {
            onDeleteSeries(seriesId);
            handleCloseHub();
          }}
          onOpenBook={onOpenBook}
          onCreateBookInSeries={({ title, seriesId, copySharedCharacters }) =>
            onCreateBook({
              title,
              author: currentUser.displayName,
              seriesId,
              copySharedCharacters,
            })
          }
          onAssignBookToSeries={onAssignBookToSeries}
          onReorderSeriesBook={onReorderSeriesBook}
          onCopySharedCharacterToBook={onCopySharedCharacterToBook}
          onSyncSharedCharacterToLinkedBooks={onSyncSharedCharacterToLinkedBooks}
        />
      ) : (
        <main className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-10 py-10">
          <div className="max-w-6xl mx-auto space-y-12">
            {/* Editorial Library Header */}
            <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100">
                  {filter === 'series'
                    ? 'Book Series'
                    : filter === 'standalone'
                      ? 'Standalone Manuscripts'
                      : 'Projects'}
                </h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-2">
                  {books.length}{' '}
                  {books.length === 1 ? 'manuscript' : 'manuscripts'} ·{' '}
                  {seriesList.length} series · {totalWords.toLocaleString()}{' '}
                  words written
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search titles, series..."
                    className="w-52 sm:w-60 pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowNewSeries(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>New Series</span>
                </button>
              </div>
            </div>

            {/* Mobile filter strip */}
            <div className="flex md:hidden items-center gap-5 text-xs border-b border-zinc-200/70 dark:border-zinc-800/70 pb-3 -mt-6">
              {(
                [
                  { id: 'all', label: 'All Projects' },
                  { id: 'series', label: 'Series' },
                  { id: 'standalone', label: 'Standalone' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={
                    filter === tab.id
                      ? 'text-blue-600 dark:text-blue-400 font-medium'
                      : 'text-zinc-500'
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Series Section (shown in All & Series filters) */}
            {filter !== 'standalone' && seriesList.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                    Series & Continuity Bibles
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {seriesList.map((series) => {
                    const volumes = books
                      .filter((b) => b.seriesId === series.id)
                      .sort(
                        (a, b) =>
                          (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999)
                      );
                    return (
                      <div
                        key={series.id}
                        className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors flex items-start gap-5"
                      >
                        {/* Mini stacked book covers preview */}
                        <button
                          type="button"
                          onClick={() => setActiveSeriesHubId(series.id)}
                          className="shrink-0 flex items-center -space-x-6 pr-2 pt-0.5 focus:outline-none group"
                          title={`Open ${series.title} Series Hub`}
                        >
                          {volumes.length > 0 ? (
                            volumes.slice(0, 3).map((vol, i) => (
                              <div
                                key={vol.id}
                                style={{ zIndex: 3 - i }}
                                className="w-14 transition-transform group-hover:translate-x-0.5"
                              >
                                <BookCoverArt
                                  book={vol}
                                  seriesTitle={series.title}
                                  compact
                                />
                              </div>
                            ))
                          ) : (
                            <div className="w-14 aspect-[3/4] rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-400">
                              <Layers className="w-4 h-4" />
                            </div>
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => setActiveSeriesHubId(series.id)}
                              className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left truncate block w-full"
                            >
                              {series.title}
                            </button>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-1 leading-relaxed">
                              {series.premise ||
                                series.description ||
                                'No series premise written yet.'}
                            </p>
                          </div>

                          <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {volumes.length}{' '}
                            {volumes.length === 1 ? 'volume' : 'volumes'} ·{' '}
                            {series.sharedCharacters.length} shared cast ·{' '}
                            {series.continuityLedger.length} continuity notes
                          </div>

                          <div className="pt-1 flex items-center gap-4 text-xs">
                            <button
                              type="button"
                              onClick={() => setActiveSeriesHubId(series.id)}
                              className="font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                            >
                              Open Continuity Hub
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setNewProjectSeriesId(series.id);
                                setShowNewProject(true);
                              }}
                              className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 whitespace-nowrap"
                            >
                              + Add Volume
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Cover View Grid */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                  Manuscript Covers
                </h2>
              </div>

              {filteredBooks.length === 0 ? (
                <div className="py-16 text-center space-y-3 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    No manuscripts match this filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowNewProject(true)}
                    className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                  >
                    Create Manuscript
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-7 gap-y-10">
                  {filteredBooks.map((book) => {
                    const series = book.seriesId
                      ? seriesById.get(book.seriesId)
                      : undefined;
                    const words = totalBookWords(book);
                    const confirmingDelete = confirmDeleteBookId === book.id;

                    return (
                      <article key={book.id} className="group flex flex-col">
                        <button
                          type="button"
                          onClick={() => onOpenBook(book.id)}
                          className="w-full text-left focus:outline-none transition-transform duration-200 group-hover:-translate-y-1"
                        >
                          <BookCoverArt
                            book={book}
                            seriesTitle={series?.title}
                          />
                        </button>

                        <div className="mt-3.5 space-y-1">
                          <button
                            type="button"
                            onClick={() => onOpenBook(book.id)}
                            className="font-display text-base font-medium text-zinc-900 dark:text-zinc-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left leading-snug line-clamp-2 w-full"
                          >
                            {book.metadata.title}
                          </button>

                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                            {series ? (
                              <button
                                type="button"
                                onClick={() => setActiveSeriesHubId(series.id)}
                                className="hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
                              >
                                {series.title}
                                {book.seriesOrder
                                  ? ` · Book ${book.seriesOrder}`
                                  : ''}
                              </button>
                            ) : (
                              <span>Standalone</span>
                            )}
                          </div>

                          <div className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                            {words.toLocaleString()} words ·{' '}
                            {book.chapters.length} ch
                          </div>

                          {/* Quiet series assignment & delete controls on hover */}
                          <div className="pt-2 flex items-center justify-between gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            {confirmingDelete ? (
                              <div className="flex items-center gap-2 text-[11px]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteBook(book.id);
                                    setConfirmDeleteBookId(null);
                                  }}
                                  className="text-red-600 dark:text-red-400 font-medium hover:underline"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteBookId(null)}
                                  className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <>
                                <select
                                  aria-label={`Assign ${book.metadata.title} to series`}
                                  value={book.seriesId || ''}
                                  onChange={(e) =>
                                    onAssignBookToSeries(
                                      book.id,
                                      e.target.value || undefined
                                    )
                                  }
                                  className="max-w-[140px] px-1.5 py-0.5 text-[11px] rounded bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700/80 text-zinc-600 dark:text-zinc-300 focus:outline-none"
                                >
                                  <option value="">Standalone</option>
                                  {seriesList.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.title}
                                    </option>
                                  ))}
                                </select>

                                {books.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteBookId(book.id)
                                    }
                                    title="Delete manuscript"
                                    className="p-1 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}

                  {/* Quiet "New Project" Cover Slot */}
                  <button
                    type="button"
                    onClick={() => setShowNewProject(true)}
                    className="group flex flex-col text-left focus:outline-none"
                  >
                    <div className="aspect-[3/4] w-full rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-600/60 dark:hover:border-blue-400/60 bg-white/60 dark:bg-[#141417]/60 flex flex-col items-center justify-center gap-2 text-zinc-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      <Plus className="w-6 h-6" />
                      <span className="text-xs font-medium">
                        New Manuscript
                      </span>
                    </div>
                  </button>
                </div>
              )}
            </section>
          </div>
        </main>
      )}

      {/* New Project Modal */}
      {showNewProject && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                New Manuscript
              </h2>
              <button
                type="button"
                onClick={() => setShowNewProject(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProjectSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Book Title
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="e.g. The Iron Meridian"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Author
                  </label>
                  <input
                    type="text"
                    value={newProjectAuthor}
                    onChange={(e) => setNewProjectAuthor(e.target.value)}
                    placeholder="Author name"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Genre
                  </label>
                  <input
                    type="text"
                    value={newProjectGenre}
                    onChange={(e) => setNewProjectGenre(e.target.value)}
                    placeholder="Genre"
                    className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Series (Optional)
                </label>
                <select
                  value={newProjectSeriesId}
                  onChange={(e) => setNewProjectSeriesId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                >
                  <option value="">Standalone Project</option>
                  {seriesList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newProjectAdultMode}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setNewProjectAdultMode(checked);
                    if (
                      checked &&
                      (!newProjectGenre.trim() ||
                        newProjectGenre === 'Literary Fiction')
                    ) {
                      setNewProjectGenre('Adult Erotica');
                    }
                  }}
                  className="mt-0.5 rounded border-zinc-300 dark:border-zinc-700 accent-blue-600"
                />
                <span>
                  Optimize for explicit adult erotica (enables Adult Mode,
                  explicit craft defaults, and intimacy character sheet fields)
                </span>
              </label>

              {newProjectSeriesId &&
                (seriesById.get(newProjectSeriesId)?.sharedCharacters.length ||
                  0) > 0 && (
                  <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={copySeriesCast}
                      onChange={(e) => setCopySeriesCast(e.target.checked)}
                      className="rounded border-zinc-300 dark:border-zinc-700 accent-blue-600"
                    />
                    <span>
                      Import shared characters from{' '}
                      {seriesById.get(newProjectSeriesId)?.title}
                    </span>
                  </label>
                )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewProject(false)}
                  className="px-3.5 py-2 rounded-lg text-xs text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                >
                  Create & Open
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Series Modal */}
      {showNewSeries && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 shadow-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-medium text-zinc-900 dark:text-zinc-100">
                Create Book Series
              </h2>
              <button
                type="button"
                onClick={() => setShowNewSeries(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSeriesSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Series Title
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newSeriesTitle}
                  onChange={(e) => setNewSeriesTitle(e.target.value)}
                  placeholder="e.g. The Glass Archipelago"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Short Tagline / Genre
                </label>
                <input
                  type="text"
                  value={newSeriesDesc}
                  onChange={(e) => setNewSeriesDesc(e.target.value)}
                  placeholder="e.g. A three-part maritime mystery"
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Series Premise & Arc Spine
                </label>
                <textarea
                  rows={3}
                  value={newSeriesPremise}
                  onChange={(e) => setNewSeriesPremise(e.target.value)}
                  placeholder="What binds these books together? Shared mysteries, rules, and character trajectories..."
                  className="w-full px-3.5 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewSeries(false)}
                  className="px-3.5 py-2 rounded-lg text-xs text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                >
                  Create Series
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

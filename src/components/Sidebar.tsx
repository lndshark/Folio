import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  Download,
  Feather,
  FileText,
  GitBranch,
  Layers,
  LayoutGrid,
  MapPin,
  Moon,
  Plus,
  Settings,
  Sliders,
  Sun,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AuthUser,
  BookProject,
  StorySeries,
  StudioView,
} from '../types/studio';
import { countWords, totalBookWords } from '../utils/manuscript';

interface SidebarProps {
  currentUser: AuthUser;
  books: BookProject[];
  activeBook: BookProject;
  activeSeries?: StorySeries | null;
  activeView: StudioView;
  darkMode: boolean;
  configuredProvidersCount: number;
  freestyleCount?: number;
  onOpenLibrary: () => void;
  onOpenSeriesHub?: (seriesId: string) => void;
  onSelectBook: (bookId: string) => void;
  onCreateBook: (title: string) => void;
  onSelectView: (view: StudioView) => void;
  onSelectChapter: (chapterId: string) => void;
  onAddChapter: () => void;
  onDeleteChapter: (chapterId: string) => void;
  onMoveChapter: (chapterId: string, direction: 'up' | 'down') => void;
  onToggleTheme: () => void;
  onOpenConnections: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  books,
  activeBook,
  activeSeries,
  activeView,
  darkMode,
  configuredProvidersCount,
  freestyleCount = 0,
  onOpenLibrary,
  onOpenSeriesHub,
  onSelectBook,
  onCreateBook,
  onSelectView,
  onSelectChapter,
  onAddChapter,
  onDeleteChapter,
  onMoveChapter,
  onToggleTheme,
  onOpenConnections,
}) => {
  const [bookMenuOpen, setBookMenuOpen] = useState(false);
  const [creatingBook, setCreatingBook] = useState(false);
  const [newBookTitle, setNewBookTitle] = useState('');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBookTitle.trim();
    if (!trimmed) return;
    onCreateBook(trimmed);
    setNewBookTitle('');
    setCreatingBook(false);
    setBookMenuOpen(false);
  };

  const navItems: Array<{
    id: StudioView;
    label: string;
    icon: React.ReactNode;
    meta?: string;
  }> = [
    {
      id: 'write',
      label: 'Manuscript',
      icon: <FileText className="w-4 h-4" />,
      meta: `${activeBook.chapters.length}`,
    },
    {
      id: 'freestyle',
      label: 'Freestyle Mode',
      icon: <Feather className="w-4 h-4" />,
      meta: freestyleCount > 0 ? `${freestyleCount}` : undefined,
    },
    {
      id: 'characters',
      label: 'Character Sheets',
      icon: <Users className="w-4 h-4" />,
      meta: `${activeBook.characters.length}`,
    },
    {
      id: 'locations',
      label: 'Locations',
      icon: <MapPin className="w-4 h-4" />,
      meta: `${(activeBook.locations || []).length}`,
    },
    {
      id: 'outline',
      label: 'Story Outline',
      icon: <GitBranch className="w-4 h-4" />,
      meta: `${activeBook.outline.length}`,
    },
    {
      id: 'prompts',
      label: 'Styles & Prompts',
      icon: <Sliders className="w-4 h-4" />,
    },
    {
      id: 'export',
      label: 'Export & Cover',
      icon: <Download className="w-4 h-4" />,
    },
  ];

  const bookWords = totalBookWords(activeBook);

  return (
    <aside className="w-[268px] shrink-0 h-full flex flex-col bg-[#F4F4F5] dark:bg-[#141417] border-r border-zinc-200/80 dark:border-zinc-800/80 select-none">
      {/* Library Return & Book Switcher */}
      <div className="p-3.5 border-b border-zinc-200/80 dark:border-zinc-800/80 relative space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={onOpenLibrary}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>All Projects</span>
          </button>

          {activeSeries && onOpenSeriesHub && (
            <button
              type="button"
              onClick={() => onOpenSeriesHub(activeSeries.id)}
              title={`Open ${activeSeries.title} Continuity Hub`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[130px]"
            >
              <Layers className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeSeries.title}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setBookMenuOpen((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70 transition-colors"
        >
          <div className="min-w-0">
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate font-display">
              {activeBook.metadata.title}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 truncate">
              {activeSeries && activeBook.seriesOrder
                ? `Book ${activeBook.seriesOrder} · `
                : ''}
              {bookWords.toLocaleString()} words · {activeBook.chapters.length} ch
            </div>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-150 ${
              bookMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {bookMenuOpen && (
          <div className="absolute left-3 right-3 top-[98px] z-30 rounded-xl bg-white dark:bg-[#1B1B1F] border border-zinc-200 dark:border-zinc-800 shadow-lg p-2">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 px-2 py-1.5">
              Manuscripts
            </div>
            <div className="space-y-0.5 max-h-48 overflow-y-auto">
              {books.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => {
                    onSelectBook(book.id);
                    setBookMenuOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-sm transition-colors flex items-center justify-between gap-2 ${
                    book.id === activeBook.id
                      ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400 font-medium'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span className="truncate">{book.metadata.title}</span>
                  <span className="text-xs text-zinc-400 tabular-nums shrink-0">
                    {book.chapters.length} ch
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800">
              {creatingBook ? (
                <form onSubmit={handleCreateSubmit} className="space-y-2 p-1">
                  <input
                    type="text"
                    value={newBookTitle}
                    onChange={(e) => setNewBookTitle(e.target.value)}
                    placeholder="New manuscript title..."
                    autoFocus
                    className="w-full px-2.5 py-1.5 text-sm rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCreatingBook(false)}
                      className="px-2.5 py-1 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                    >
                      Create
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setCreatingBook(true)}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Manuscript</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Primary Workspace Navigation */}
      <nav className="p-3 space-y-0.5 border-b border-zinc-200/80 dark:border-zinc-800/80">
        {navItems.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 font-medium shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.meta !== undefined && (
                <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                  {item.meta}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Chapters List */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="px-4 pt-4 pb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Chapters
          </span>
          <button
            type="button"
            onClick={onAddChapter}
            title="Add new chapter"
            className="p-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-0.5">
          {activeBook.chapters.map((chapter, index) => {
            const isSelected =
              activeView === 'write' && activeBook.activeChapterId === chapter.id;
            const words = countWords(chapter.content);

            return (
              <div
                key={chapter.id}
                className={`group rounded-lg transition-colors ${
                  isSelected
                    ? 'bg-white dark:bg-[#1E1E24] shadow-xs'
                    : 'hover:bg-zinc-200/50 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-center gap-1 pr-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectChapter(chapter.id);
                      onSelectView('write');
                    }}
                    className="flex-1 min-w-0 text-left px-2.5 py-2"
                  >
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          isSelected
                            ? 'text-zinc-900 dark:text-zinc-100 font-medium'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {chapter.title || 'Untitled Chapter'}
                      </span>
                    </div>
                    <div className="pl-6 mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums truncate">
                      {words.toLocaleString()} words · {chapter.status}
                    </div>
                  </button>

                  <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 transition-opacity shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMoveChapter(chapter.id, 'up')}
                      title="Move chapter up"
                      className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={index === activeBook.chapters.length - 1}
                      onClick={() => onMoveChapter(chapter.id, 'down')}
                      title="Move chapter down"
                      className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {activeBook.chapters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteChapter(chapter.id)}
                        title="Delete chapter"
                        className="p-1 rounded text-zinc-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Utility Strip */}
      <div className="p-3 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectView('settings')}
          className={`flex-1 min-w-0 flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors whitespace-nowrap ${
            activeView === 'settings'
              ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 font-medium shadow-xs'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
          }`}
        >
          <Settings
            className={`w-3.5 h-3.5 shrink-0 ${
              activeView === 'settings'
                ? 'text-blue-600 dark:text-blue-400'
                : ''
            }`}
          />
          <span className="truncate">
            Settings · @{currentUser.username} ({configuredProvidersCount})
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors shrink-0"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  );
};

export const FolioLogoMark: React.FC = () => (
  <span className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 font-display whitespace-nowrap shrink-0">
    <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
    <span>Folio</span>
  </span>
);

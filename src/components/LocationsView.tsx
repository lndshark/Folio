import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BookProject,
  LocationCategory,
  SettingLocation,
} from '../types/studio';

const LOCATION_CATEGORIES: LocationCategory[] = [
  'Suite / Bedroom',
  'Interior',
  'Semi-Private / Public',
  'Outdoor / Estate',
  'Speculative / Other',
];

interface LocationsViewProps {
  locations: SettingLocation[];
  reusableLocations: SettingLocation[];
  allBooks: BookProject[];
  activeBookId: string;
  onAddLocation: () => string;
  onImportLocation: (
    location: SettingLocation,
    sharedSourceId?: string
  ) => string;
  onSaveLocationToLibrary: (location: SettingLocation) => void;
  onDeleteLibraryLocation: (id: string) => void;
  onUpdateLocation: (id: string, patch: Partial<SettingLocation>) => void;
  onDeleteLocation: (id: string) => void;
}

export const LocationsView: React.FC<LocationsViewProps> = ({
  locations,
  reusableLocations,
  allBooks,
  activeBookId,
  onAddLocation,
  onImportLocation,
  onSaveLocationToLibrary,
  onDeleteLibraryLocation,
  onUpdateLocation,
  onDeleteLocation,
}) => {
  const [selectedId, setSelectedId] = useState<string>(locations[0]?.id || '');
  const [query, setQuery] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importQuery, setImportQuery] = useState('');
  const [savedLibraryNotice, setSavedLibraryNotice] = useState<string | null>(
    null
  );

  const filtered = locations.filter((loc) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      loc.name.toLowerCase().includes(q) ||
      loc.category.toLowerCase().includes(q) ||
      loc.atmosphereAndMood.toLowerCase().includes(q)
    );
  });

  const activeLocation =
    locations.find((loc) => loc.id === selectedId) || locations[0] || null;

  const otherBooksWithLocations = useMemo(
    () =>
      allBooks.filter(
        (b) => b.id !== activeBookId && (b.locations?.length || 0) > 0
      ),
    [allBooks, activeBookId]
  );

  const existingNames = useMemo(
    () => new Set(locations.map((l) => l.name.trim().toLowerCase())),
    [locations]
  );

  const handleAdd = () => {
    const id = onAddLocation();
    setSelectedId(id);
    setSavedLibraryNotice(null);
  };

  const handleImportSelect = (
    loc: SettingLocation,
    sharedSourceId?: string
  ) => {
    const newId = onImportLocation(loc, sharedSourceId);
    setSelectedId(newId);
    setShowImportModal(false);
    setImportQuery('');
    setSavedLibraryNotice(null);
  };

  const normalizedImportQuery = importQuery.trim().toLowerCase();

  const filteredLibraryLocations = reusableLocations.filter(
    (loc) =>
      !normalizedImportQuery ||
      loc.name.toLowerCase().includes(normalizedImportQuery) ||
      loc.category.toLowerCase().includes(normalizedImportQuery) ||
      loc.atmosphereAndMood.toLowerCase().includes(normalizedImportQuery)
  );

  return (
    <div className="flex-1 min-w-0 h-full flex bg-[#FAFAFA] dark:bg-[#0E0E10] overflow-hidden relative">
      {/* Left Locations Roster */}
      <div className="w-[300px] shrink-0 h-full flex flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215]">
        <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                Locations
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                {locations.filter((l) => l.includeInContext).length} of{' '}
                {locations.length} active in AI context
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                title="Reuse setting from your library or another project"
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
              placeholder="Filter locations..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {locations.length === 0
                ? 'No locations added to this manuscript yet.'
                : 'No locations match your filter.'}
            </div>
          ) : (
            filtered.map((loc) => {
              const isSelected = activeLocation?.id === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(loc.id);
                    setSavedLibraryNotice(null);
                  }}
                  className={`w-full text-left px-5 py-3.5 transition-colors ${
                    isSelected
                      ? 'bg-zinc-100/90 dark:bg-zinc-800/70'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {loc.name || 'Untitled Location'}
                    </span>
                    <span className="text-[11px] text-zinc-400 dark:text-zinc-500 shrink-0">
                      {loc.includeInContext ? 'In context' : 'Muted'}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                    {loc.category}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Location Dossier Editor */}
      <div className="flex-1 min-w-0 h-full overflow-y-auto">
        {!activeLocation ? (
          <div className="h-full flex flex-col items-center justify-center p-10 text-center">
            <MapPin className="w-7 h-7 text-zinc-400 mb-3" />
            <h3 className="font-display text-xl text-zinc-900 dark:text-zinc-100">
              Build Your Locations & Settings Library
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mt-2 leading-relaxed">
              Capture lighting, textures, acoustics, privacy stakes, and spatial
              props so every AI-drafted scene stays physically grounded. Reuse
              any saved location across projects.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={handleAdd}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Create First Location
              </button>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                Reuse Saved Location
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
                  value={activeLocation.name}
                  onChange={(e) =>
                    onUpdateLocation(activeLocation.id, {
                      name: e.target.value,
                    })
                  }
                  placeholder="Location Name"
                  className="w-full bg-transparent font-display text-3xl font-medium tracking-tight text-zinc-900 dark:text-zinc-100 focus:outline-none"
                />

                <div className="mt-2.5 flex flex-wrap items-center gap-3">
                  <select
                    value={activeLocation.category}
                    onChange={(e) =>
                      onUpdateLocation(activeLocation.id, {
                        category: e.target.value as LocationCategory,
                      })
                    }
                    aria-label="Location Category"
                    className="px-2.5 py-1 text-xs rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none"
                  >
                    {LOCATION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {savedLibraryNotice && (
                  <div className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                    {savedLibraryNotice}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLocation(activeLocation.id, {
                      includeInContext: !activeLocation.includeInContext,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    activeLocation.includeInContext
                      ? 'border-blue-600/30 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {activeLocation.includeInContext && (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {activeLocation.includeInContext
                      ? 'In AI Context'
                      : 'Excluded from AI'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSaveLocationToLibrary(activeLocation);
                    setSavedLibraryNotice(
                      `Saved “${activeLocation.name || 'Location'}” to Reusable Locations Library`
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save to Library</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteLocation(activeLocation.id)}
                  title="Delete location from this manuscript"
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Structured Setting Fields */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Atmosphere & Mood
                </label>
                <textarea
                  rows={3}
                  value={activeLocation.atmosphereAndMood}
                  onChange={(e) =>
                    onUpdateLocation(activeLocation.id, {
                      atmosphereAndMood: e.target.value,
                    })
                  }
                  placeholder="Emotional charge of the space—hushed, decadent, claustrophobic, sunlit..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Lighting & Color Palette
                </label>
                <textarea
                  rows={3}
                  value={activeLocation.lightingAndColor}
                  onChange={(e) =>
                    onUpdateLocation(activeLocation.id, {
                      lightingAndColor: e.target.value,
                    })
                  }
                  placeholder="Candlelight, neon rain reflections, amber sconces, harsh noon glare..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Sensory Details (Scent, Sound, Texture, Temperature)
                </label>
                <textarea
                  rows={3}
                  value={activeLocation.sensoryDetails}
                  onChange={(e) =>
                    onUpdateLocation(activeLocation.id, {
                      sensoryDetails: e.target.value,
                    })
                  }
                  placeholder="Cool linen sheets, rain on glass, cedarwood and warm skin, creaking oak floor, distant harbor bells..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Privacy, Acoustics & Discovery Stakes
                </label>
                <textarea
                  rows={4}
                  value={activeLocation.privacyAndStakes}
                  onChange={(e) =>
                    onUpdateLocation(activeLocation.id, {
                      privacyAndStakes: e.target.value,
                    })
                  }
                  placeholder="Locked suite, thin walls, unlocked gallery door, uncurtained windows, risk of interruption..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Key Props & Spatial Layout
                </label>
                <textarea
                  rows={4}
                  value={activeLocation.keyPropsAndLayout}
                  onChange={(e) =>
                    onUpdateLocation(activeLocation.id, {
                      keyPropsAndLayout: e.target.value,
                    })
                  }
                  placeholder="Furniture placement, surfaces, mirrors, balconies, doors, or tactile props characters can interact with..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-y"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reuse Location Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  Reuse Setting / Location
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Import a saved location from your workspace library or another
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
                  placeholder="Search saved locations and projects..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {filteredLibraryLocations.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Reusable Locations Library
                  </div>
                  <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
                    {filteredLibraryLocations.map((loc) => {
                      const alreadyPresent = existingNames.has(
                        loc.name.trim().toLowerCase()
                      );
                      return (
                        <div
                          key={loc.id}
                          className="p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {loc.name}
                            </div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                              {loc.category}
                              {loc.atmosphereAndMood
                                ? ` · ${loc.atmosphereAndMood}`
                                : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleImportSelect(loc, loc.id)}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                            >
                              {alreadyPresent ? 'Import Copy' : 'Import'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteLibraryLocation(loc.id)}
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

              {otherBooksWithLocations.map((otherBook) => {
                const matchingLocs = (otherBook.locations || []).filter(
                  (l) =>
                    !normalizedImportQuery ||
                    l.name.toLowerCase().includes(normalizedImportQuery) ||
                    l.category.toLowerCase().includes(normalizedImportQuery) ||
                    otherBook.metadata.title
                      .toLowerCase()
                      .includes(normalizedImportQuery)
                );
                if (matchingLocs.length === 0) return null;
                return (
                  <div key={otherBook.id} className="space-y-2">
                    <div className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      From “{otherBook.metadata.title}”
                    </div>
                    <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80">
                      {matchingLocs.map((loc) => (
                        <div
                          key={loc.id}
                          className="p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                              {loc.name}
                            </div>
                            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                              {loc.category}
                              {loc.atmosphereAndMood
                                ? ` · ${loc.atmosphereAndMood}`
                                : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleImportSelect(loc, loc.sharedSourceId)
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
              })}

              {filteredLibraryLocations.length === 0 &&
                otherBooksWithLocations.length === 0 && (
                  <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    No reusable locations found yet. Save any location to your
                    library to reuse it across projects.
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

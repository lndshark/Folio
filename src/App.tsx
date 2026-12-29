import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, PanelLeft, PanelRight } from 'lucide-react';
import { AICowriterPanel, type AIPanelTab } from './components/AICowriterPanel';
import { AuthScreen } from './components/AuthScreen';
import { CharacterBibleView } from './components/CharacterBibleView';
import { ExportStudioView } from './components/ExportStudioView';
import { FreestyleView } from './components/FreestyleView';
import { LibraryView } from './components/LibraryView';
import { LocationsView } from './components/LocationsView';
import { MarkdownEditor } from './components/MarkdownEditor';
import { OutlineView } from './components/OutlineView';
import { PromptLibraryView } from './components/PromptLibraryView';
import { SettingsView } from './components/SettingsView';
import { FolioLogoMark, Sidebar } from './components/Sidebar';
import {
  createStarterWorkspace,
  DEFAULT_ADULT_CONFIG,
  DEFAULT_REUSABLE_LOCATIONS,
  DEFAULT_SYSTEM_PROMPTS,
  DEFAULT_WRITING_STYLES,
} from './data/starterWorkspace';
import type {
  AdultWritingConfig,
  AIProviderId,
  AuthStatusResponse,
  AuthUser,
  BookMetadata,
  BookProject,
  Chapter,
  CharacterProfile,
  ChatMessage,
  FreestyleSession,
  OutlineBeat,
  PlotTwistSuggestion,
  ProviderStatus,
  SeriesContextPayload,
  SettingLocation,
  StorySeries,
  StudioView,
  SystemPromptPreset,
  WorkspaceData,
  WritingStylePreset,
} from './types/studio';

const THEME_STORAGE_KEY = 'folio_studio_theme_v1';

const FALLBACK_PROVIDERS: ProviderStatus[] = [
  {
    id: 'gemini',
    name: 'Gemini',
    configured: false,
    envVar: 'GEMINI_API_KEY',
    models: ['gemini-helium', 'gemini-3.5-flash-lite'],
    defaultModel: 'gemini-helium',
    note: 'Set GEMINI_API_KEY in Settings > Secrets or Docker .env.',
  },
  {
    id: 'local',
    name: 'Local LLM',
    configured: false,
    envVar: 'LOCAL_LLM_BASE_URL',
    models: ['llama3.2'],
    defaultModel: 'llama3.2',
    note: 'Run Ollama or LM Studio and choose a preset in Settings.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    configured: false,
    envVar: 'OPENAI_API_KEY',
    models: ['gpt-4.1', 'gpt-4o', 'gpt-4o-mini'],
    defaultModel: 'gpt-4.1',
    note: 'Configure OPENAI_API_KEY in Settings or your Docker environment.',
  },
  {
    id: 'grok',
    name: 'Grok (xAI)',
    configured: false,
    envVar: 'XAI_API_KEY',
    models: ['grok-3', 'grok-3-mini', 'grok-2-latest'],
    defaultModel: 'grok-3',
    note: 'Configure XAI_API_KEY in Settings or your Docker environment.',
  },
];

export default function App() {
  // Authentication state held strictly in React memory (never persisted to localStorage)
  const [authChecking, setAuthChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<WorkspaceData>(() =>
    createStarterWorkspace()
  );
  const [screen, setScreen] = useState<'library' | 'studio'>('library');
  const [pendingSeriesHubId, setPendingSeriesHubId] = useState<string | null>(
    null
  );
  const [activeView, setActiveView] = useState<StudioView>('write');
  const [activeFreestyleId, setActiveFreestyleId] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [aiOpen, setAiOpen] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [aiTab, setAiTab] = useState<AIPanelTab>('chat');

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [providers, setProviders] =
    useState<ProviderStatus[]>(FALLBACK_PROVIDERS);
  const [selectedProvider, setSelectedProvider] =
    useState<AIProviderId>('gemini');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-helium');
  const [draftPromptSeed, setDraftPromptSeed] = useState<{
    text: string;
    targetTab: AIPanelTab;
    nonce: number;
  } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Check initial authentication / first-run bootstrap status
  const checkAuthStatus = useCallback(async () => {
    setAuthChecking(true);
    try {
      const res = await fetch('/api/auth/status', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as AuthStatusResponse;
        setSetupRequired(Boolean(data.setupRequired));
      }
    } catch {
      // Keep default login form
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  const fetchProviders = useCallback(
    async (autoPick = false, tokenOverride?: string) => {
      const token = tokenOverride || authToken;
      if (!token) return;
      try {
        const res = await fetch('/api/providers', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { providers?: ProviderStatus[] };
        if (Array.isArray(data.providers) && data.providers.length > 0) {
          setProviders(data.providers);
          if (autoPick) {
            const preferred =
              data.providers.find((p) => p.configured) || data.providers[0];
            setSelectedProvider(preferred.id);
            setSelectedModel(preferred.defaultModel);
          }
        }
      } catch {
        // Keep fallback list
      }
    },
    [authToken]
  );

  // Load authenticated user's isolated workspace & providers upon sign-in
  useEffect(() => {
    if (!authToken || !currentUser) {
      hydratedUserIdRef.current = null;
      return;
    }

    let cancelled = false;
    hydratedUserIdRef.current = null;

    (async () => {
      try {
        const res = await fetch('/api/workspace', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.ok && !cancelled) {
          const data = (await res.json()) as WorkspaceData;
          if (Array.isArray(data.books) && data.books.length > 0) {
            const loadedPrompts =
              Array.isArray(data.systemPrompts) && data.systemPrompts.length > 0
                ? data.systemPrompts
                : DEFAULT_SYSTEM_PROMPTS;
            const hasEroticaPrompt = loadedPrompts.some(
              (p) => p.id === 'prompt-adult-erotica'
            );
            const adultPromptTemplate = DEFAULT_SYSTEM_PROMPTS.find(
              (p) => p.id === 'prompt-adult-erotica'
            );
            const normalizedPrompts =
              !hasEroticaPrompt && adultPromptTemplate
                ? [...loadedPrompts, adultPromptTemplate]
                : loadedPrompts;

            setWorkspace({
              ...data,
              series: Array.isArray(data.series) ? data.series : [],
              systemPrompts: normalizedPrompts,
              writingStyles:
                Array.isArray(data.writingStyles) &&
                data.writingStyles.length > 0
                  ? data.writingStyles
                  : DEFAULT_WRITING_STYLES,
              reusableCharacters: Array.isArray(data.reusableCharacters)
                ? data.reusableCharacters
                : [],
              reusableLocations: Array.isArray(data.reusableLocations)
                ? data.reusableLocations
                : DEFAULT_REUSABLE_LOCATIONS,
              freestyleSessions: Array.isArray(data.freestyleSessions)
                ? data.freestyleSessions
                : [],
            });
          }
        }
      } catch {
        // Keep starter workspace
      } finally {
        if (!cancelled) {
          hydratedUserIdRef.current = currentUser.id;
        }
      }
    })();

    fetchProviders(true, authToken);

    return () => {
      cancelled = true;
    };
  }, [authToken, currentUser, fetchProviders]);

  // Debounced persistence to authenticated user's server workspace file
  useEffect(() => {
    if (!authToken || !currentUser) return;
    if (hydratedUserIdRef.current !== currentUser.id) return;

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      fetch('/api/workspace', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(workspace),
      }).catch(() => {
        // Silent retry on next edit
      });
    }, 600);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [workspace, authToken, currentUser]);

  const handleSignOut = async () => {
    if (authToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    hydratedUserIdRef.current = null;
    setAuthToken(null);
    setCurrentUser(null);
    setWorkspace(createStarterWorkspace());
    setScreen('library');
    setPendingSeriesHubId(null);
    setActiveView('write');
    setFocusMode(false);
    checkAuthStatus();
  };

  const updateActiveBook = useCallback(
    (updater: (book: BookProject) => BookProject) => {
      setWorkspace((prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id === prev.activeBookId
            ? { ...updater(b), updatedAt: new Date().toISOString() }
            : b
        ),
      }));
    },
    []
  );

  // Loading state while checking auth/bootstrap status
  if (authChecking) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0E0E10] text-zinc-500">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  // Gate studio behind First-Run Setup or Login screen
  if (!authToken || !currentUser) {
    return (
      <AuthScreen
        setupRequired={setupRequired}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onAuthenticated={(user, token) => {
          setSetupRequired(false);
          setCurrentUser(user);
          setAuthToken(token);
          setScreen('library');
          setPendingSeriesHubId(null);
        }}
      />
    );
  }

  const activeBook =
    workspace.books.find((b) => b.id === workspace.activeBookId) ||
    workspace.books[0];

  const activeChapter =
    activeBook.chapters.find((c) => c.id === activeBook.activeChapterId) ||
    activeBook.chapters[0];

  const activeChapterIndex = Math.max(
    0,
    activeBook.chapters.findIndex((c) => c.id === activeChapter.id)
  );

  const seriesList = workspace.series || [];
  const writingStyles =
    workspace.writingStyles && workspace.writingStyles.length > 0
      ? workspace.writingStyles
      : DEFAULT_WRITING_STYLES;
  const reusableCharacters = workspace.reusableCharacters || [];
  const reusableLocations = workspace.reusableLocations || [];
  const activeStyle =
    writingStyles.find((s) => s.id === activeBook.activeStyleId) || null;
  const activeSeries = activeBook.seriesId
    ? seriesList.find((s) => s.id === activeBook.seriesId) || null
    : null;

  const createDefaultFreestyleSession = (): FreestyleSession => ({
    id: `freestyle-${Date.now()}`,
    title: 'Untitled Freestyle Story',
    premise: '',
    selectedCharacterIds: reusableCharacters.slice(0, 2).map((c) => c.id),
    selectedLocationIds: reusableLocations.slice(0, 1).map((l) => l.id),
    styleId: activeBook.activeStyleId || writingStyles[0]?.id,
    promptId: activeBook.activePromptId || workspace.systemPrompts[0]?.id || '',
    adultConfig: {
      ...DEFAULT_ADULT_CONFIG,
      ...(activeBook.adultConfig || {}),
    },
    paceLength: 'Standard Scene (~350w)',
    turns: [],
    updatedAt: new Date().toISOString(),
  });

  const freestyleSessions: FreestyleSession[] =
    workspace.freestyleSessions && workspace.freestyleSessions.length > 0
      ? workspace.freestyleSessions
      : [
          {
            id: 'freestyle-default',
            title: 'Untitled Freestyle Story',
            premise: '',
            selectedCharacterIds: reusableCharacters
              .slice(0, 2)
              .map((c) => c.id),
            selectedLocationIds: reusableLocations
              .slice(0, 1)
              .map((l) => l.id),
            styleId: activeBook.activeStyleId || writingStyles[0]?.id,
            promptId:
              activeBook.activePromptId || workspace.systemPrompts[0]?.id || '',
            adultConfig: {
              ...DEFAULT_ADULT_CONFIG,
              ...(activeBook.adultConfig || {}),
            },
            paceLength: 'Standard Scene (~350w)',
            turns: [],
            updatedAt: activeBook.updatedAt,
          },
        ];

  const effectiveFreestyleId =
    freestyleSessions.find((s) => s.id === activeFreestyleId)?.id ||
    freestyleSessions[0].id;

  const seriesContext: SeriesContextPayload | null = activeSeries
    ? {
        series: activeSeries,
        priorBooks: workspace.books
          .filter(
            (b) =>
              b.seriesId === activeSeries.id &&
              b.id !== activeBook.id &&
              (b.seriesOrder ?? 999) < (activeBook.seriesOrder ?? 999)
          )
          .sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999))
          .map((b) => ({
            id: b.id,
            seriesOrder: b.seriesOrder,
            title: b.metadata.title,
            synopsis: b.metadata.synopsis,
            chapterSummaries: b.chapters
              .filter((ch) => ch.summary.trim().length > 0)
              .map((ch) => ({ title: ch.title, summary: ch.summary })),
            characterResolutions: b.characters
              .filter((c) => c.arc.resolution.trim().length > 0)
              .map((c) => ({ name: c.name, resolution: c.arc.resolution })),
          })),
      }
    : null;

  const handleSelectProvider = (providerId: AIProviderId) => {
    setSelectedProvider(providerId);
    const meta = providers.find((p) => p.id === providerId);
    if (meta) {
      setSelectedModel(meta.defaultModel);
    }
  };

  // Book & Series actions
  const handleCreateBook = (
    input:
      | string
      | {
          title: string;
          author?: string;
          genre?: string;
          seriesId?: string;
          copySharedCharacters?: boolean;
          adultMode?: boolean;
        }
  ) => {
    const params = typeof input === 'string' ? { title: input } : input;
    const now = new Date().toISOString();
    const firstChapterId = `ch-${Date.now()}`;
    const targetSeries = params.seriesId
      ? seriesList.find((s) => s.id === params.seriesId)
      : undefined;

    const existingInSeries = targetSeries
      ? workspace.books.filter((b) => b.seriesId === targetSeries.id)
      : [];
    const nextOrder = targetSeries
      ? Math.max(0, ...existingInSeries.map((b) => b.seriesOrder ?? 0)) + 1
      : undefined;

    const importedCharacters: CharacterProfile[] =
      targetSeries && params.copySharedCharacters !== false
        ? targetSeries.sharedCharacters.map((sc, idx) => ({
            ...sc,
            id: `char-${Date.now()}-${idx}`,
            sharedSourceId: sc.id,
            arc: { ...sc.arc },
            galleryImages: sc.galleryImages?.map((img) => ({ ...img })),
          }))
        : [];

    const adultPromptId =
      workspace.systemPrompts.find((p) => p.id === 'prompt-adult-erotica')
        ?.id ||
      workspace.systemPrompts[0]?.id ||
      '';
    const adultStyleId =
      writingStyles.find((s) => s.id === 'style-explicit-direct')?.id ||
      writingStyles[0]?.id;

    const newBook: BookProject = {
      id: `book-${Date.now()}`,
      seriesId: targetSeries?.id,
      seriesOrder: nextOrder,
      activeChapterId: firstChapterId,
      activePromptId: params.adultMode
        ? adultPromptId
        : workspace.systemPrompts[0]?.id || '',
      activeStyleId: params.adultMode ? adultStyleId : writingStyles[0]?.id,
      adultConfig: params.adultMode
        ? {
            ...DEFAULT_ADULT_CONFIG,
            enabled: true,
            heatLevel: 'Unfiltered Explicit',
            vocabularyRegister: 'Direct & Anatomical',
          }
        : { ...DEFAULT_ADULT_CONFIG },
      locations: [],
      updatedAt: now,
      metadata: {
        title: params.title,
        subtitle: '',
        author: params.author || currentUser.displayName || 'Author Name',
        genre: params.genre || (params.adultMode ? 'Adult Erotica' : 'Fiction'),
        synopsis: '',
        dedication: '',
        publisher: '',
        year: String(new Date().getFullYear()),
        coverImageUrl: '',
      },
      chapters: [
        {
          id: firstChapterId,
          title: 'Opening Scene',
          status: 'Draft',
          summary: '',
          content: '',
          alternates: [],
          updatedAt: now,
        },
      ],
      characters: importedCharacters,
      outline: [],
      chatHistory: [],
      savedTwists: [],
    };
    setWorkspace((prev) => ({
      ...prev,
      activeBookId: newBook.id,
      books: [newBook, ...prev.books],
    }));
    setScreen('studio');
    setActiveView('write');
  };

  const handleDeleteBook = (bookId: string) => {
    setWorkspace((prev) => {
      if (prev.books.length <= 1) return prev;
      const remaining = prev.books.filter((b) => b.id !== bookId);
      return {
        ...prev,
        books: remaining,
        activeBookId:
          prev.activeBookId === bookId ? remaining[0].id : prev.activeBookId,
      };
    });
  };

  const handleAssignBookToSeries = (
    bookId: string,
    seriesId: string | undefined
  ) => {
    setWorkspace((prev) => {
      const targetBook = prev.books.find((b) => b.id === bookId);
      if (!targetBook) return prev;

      let nextOrder: number | undefined;
      if (seriesId) {
        const siblings = prev.books.filter(
          (b) => b.seriesId === seriesId && b.id !== bookId
        );
        nextOrder =
          Math.max(0, ...siblings.map((b) => b.seriesOrder ?? 0)) + 1;
      }

      return {
        ...prev,
        books: prev.books.map((b) =>
          b.id === bookId
            ? {
                ...b,
                seriesId: seriesId || undefined,
                seriesOrder: nextOrder,
                updatedAt: new Date().toISOString(),
              }
            : b
        ),
      };
    });
  };

  const handleReorderSeriesBook = (
    seriesId: string,
    bookId: string,
    direction: 'up' | 'down'
  ) => {
    setWorkspace((prev) => {
      const ordered = prev.books
        .filter((b) => b.seriesId === seriesId)
        .sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999));
      const idx = ordered.findIndex((b) => b.id === bookId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= ordered.length) return prev;
      const reordered = [...ordered];
      [reordered[idx], reordered[targetIdx]] = [
        reordered[targetIdx],
        reordered[idx],
      ];
      const orderById = new Map<string, number>();
      reordered.forEach((b, i) => orderById.set(b.id, i + 1));

      return {
        ...prev,
        books: prev.books.map((b) =>
          orderById.has(b.id)
            ? { ...b, seriesOrder: orderById.get(b.id) }
            : b
        ),
      };
    });
  };

  const handleCreateSeries = (params: {
    title: string;
    description: string;
    premise: string;
  }): string => {
    const id = `series-${Date.now()}`;
    const newSeries: StorySeries = {
      id,
      title: params.title,
      description: params.description,
      premise: params.premise,
      sharedCharacters: [],
      continuityLedger: [],
      updatedAt: new Date().toISOString(),
    };
    setWorkspace((prev) => ({
      ...prev,
      series: [newSeries, ...(prev.series || [])],
    }));
    return id;
  };

  const handleUpdateSeries = (
    seriesId: string,
    patch: Partial<StorySeries>
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      series: (prev.series || []).map((s) =>
        s.id === seriesId
          ? { ...s, ...patch, updatedAt: new Date().toISOString() }
          : s
      ),
    }));
  };

  const handleDeleteSeries = (seriesId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      series: (prev.series || []).filter((s) => s.id !== seriesId),
      books: prev.books.map((b) =>
        b.seriesId === seriesId
          ? { ...b, seriesId: undefined, seriesOrder: undefined }
          : b
      ),
    }));
  };

  const handleCopySharedCharacterToBook = (
    sharedChar: CharacterProfile,
    targetBookId: string
  ) => {
    const clone: CharacterProfile = {
      ...sharedChar,
      id: `char-${Date.now()}`,
      sharedSourceId: sharedChar.id,
      arc: { ...sharedChar.arc },
      galleryImages: sharedChar.galleryImages?.map((img) => ({ ...img })),
    };
    setWorkspace((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === targetBookId
          ? {
              ...b,
              characters: [...b.characters, clone],
              updatedAt: new Date().toISOString(),
            }
          : b
      ),
    }));
  };

  const handleSyncSharedCharacterToLinkedBooks = (
    sharedChar: CharacterProfile
  ): number => {
    let count = 0;
    for (const b of workspace.books) {
      if (b.characters.some((c) => c.sharedSourceId === sharedChar.id)) {
        count += 1;
      }
    }
    if (count === 0) return 0;

    setWorkspace((prev) => ({
      ...prev,
      books: prev.books.map((b) => {
        const hasMatch = b.characters.some(
          (c) => c.sharedSourceId === sharedChar.id
        );
        if (!hasMatch) return b;
        return {
          ...b,
          updatedAt: new Date().toISOString(),
          characters: b.characters.map((c) =>
            c.sharedSourceId === sharedChar.id
              ? {
                  ...c,
                  name: sharedChar.name,
                  role: sharedChar.role,
                  archetype: sharedChar.archetype,
                  portraitUrl: sharedChar.portraitUrl,
                  galleryImages: sharedChar.galleryImages?.map((img) => ({
                    ...img,
                  })),
                  ageAndBuild: sharedChar.ageAndBuild,
                  appearanceAndVoice: sharedChar.appearanceAndVoice,
                  motivation: sharedChar.motivation,
                  flawOrWound: sharedChar.flawOrWound,
                  relationships: sharedChar.relationships,
                  chemistryAndDynamics: sharedChar.chemistryAndDynamics,
                  sensoryCuesAndKinks: sharedChar.sensoryCuesAndKinks,
                  boundariesAndLimits: sharedChar.boundariesAndLimits,
                }
              : c
          ),
        };
      }),
    }));
    return count;
  };

  // Chapter actions
  const handleUpdateChapter = (patch: Partial<Chapter>) => {
    updateActiveBook((book) => ({
      ...book,
      chapters: book.chapters.map((ch) =>
        ch.id === activeChapter.id
          ? { ...ch, ...patch, updatedAt: new Date().toISOString() }
          : ch
      ),
    }));
  };

  const handleAddChapter = () => {
    const id = `ch-${Date.now()}`;
    const nextNum = activeBook.chapters.length + 1;
    const newChapter: Chapter = {
      id,
      title: `Chapter ${nextNum}`,
      status: 'Draft',
      summary: '',
      content: '',
      alternates: [],
      updatedAt: new Date().toISOString(),
    };
    updateActiveBook((book) => ({
      ...book,
      activeChapterId: id,
      chapters: [...book.chapters, newChapter],
    }));
    setActiveView('write');
  };

  const handleDeleteChapter = (chapterId: string) => {
    updateActiveBook((book) => {
      if (book.chapters.length <= 1) return book;
      const remaining = book.chapters.filter((c) => c.id !== chapterId);
      return {
        ...book,
        chapters: remaining,
        activeChapterId:
          book.activeChapterId === chapterId
            ? remaining[0].id
            : book.activeChapterId,
      };
    });
  };

  const handleMoveChapter = (chapterId: string, direction: 'up' | 'down') => {
    updateActiveBook((book) => {
      const idx = book.chapters.findIndex((c) => c.id === chapterId);
      if (idx === -1) return book;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= book.chapters.length) return book;
      const next = [...book.chapters];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...book, chapters: next };
    });
  };

  const handleInsertAtCursor = (text: string) => {
    const el = textareaRef.current;
    if (activeView === 'write' && el) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const nextContent =
        activeChapter.content.slice(0, start) +
        text +
        activeChapter.content.slice(end);
      handleUpdateChapter({ content: nextContent });
      requestAnimationFrame(() => {
        el.focus();
        const pos = start + text.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      handleAppendToChapter(text);
    }
  };

  const handleAppendToChapter = (text: string) => {
    const sep = activeChapter.content.trim().length > 0 ? '\n\n' : '';
    handleUpdateChapter({ content: `${activeChapter.content}${sep}${text}` });
  };

  const handleSaveAlternateDraft = (params: {
    label: string;
    angle: string;
    content: string;
    provider: AIProviderId;
    model: string;
  }) => {
    handleUpdateChapter({
      alternates: [
        {
          id: `alt-${Date.now()}`,
          label: params.label,
          angle: params.angle,
          content: params.content,
          createdAt: new Date().toISOString(),
          provider: params.provider,
          model: params.model,
        },
        ...activeChapter.alternates,
      ],
    });
  };

  const handleReplaceChapterWithDraft = (params: {
    label: string;
    angle: string;
    content: string;
    provider: AIProviderId;
    model: string;
  }) => {
    const previousBackup = activeChapter.content.trim()
      ? [
          {
            id: `alt-${Date.now()}`,
            label: params.label,
            angle: params.angle,
            content: activeChapter.content,
            createdAt: new Date().toISOString(),
            provider: params.provider,
            model: params.model,
          },
        ]
      : [];
    handleUpdateChapter({
      content: params.content,
      alternates: [...previousBackup, ...activeChapter.alternates],
    });
  };

  const handleRestoreAlternate = (altId: string) => {
    const target = activeChapter.alternates.find((a) => a.id === altId);
    if (!target) return;
    const swapped = activeChapter.alternates.map((a) =>
      a.id === altId
        ? {
            ...a,
            label: `Swapped Draft (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
            content: activeChapter.content,
          }
        : a
    );
    handleUpdateChapter({
      content: target.content,
      alternates: swapped,
    });
  };

  const handleDeleteAlternate = (altId: string) => {
    handleUpdateChapter({
      alternates: activeChapter.alternates.filter((a) => a.id !== altId),
    });
  };

  // Character Bible actions
  const handleAddCharacter = (): string => {
    const id = `char-${Date.now()}`;
    const profile: CharacterProfile = {
      id,
      name: 'New Character',
      role: 'Supporting',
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
    updateActiveBook((book) => ({
      ...book,
      characters: [...book.characters, profile],
    }));
    return id;
  };

  const handleUpdateCharacter = (
    id: string,
    patch: Partial<CharacterProfile>
  ) => {
    updateActiveBook((book) => ({
      ...book,
      characters: book.characters.map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    }));
  };

  const handleDeleteCharacter = (id: string) => {
    updateActiveBook((book) => ({
      ...book,
      characters: book.characters.filter((c) => c.id !== id),
      outline: book.outline.map((b) => ({
        ...b,
        characterIds: b.characterIds.filter((cid) => cid !== id),
      })),
    }));
  };

  const handleImportCharacter = (
    profile: CharacterProfile,
    sharedSourceId?: string
  ): string => {
    const id = `char-${Date.now()}`;
    const imported: CharacterProfile = {
      ...profile,
      id,
      sharedSourceId: sharedSourceId || profile.sharedSourceId,
      arc: { ...profile.arc },
      galleryImages: profile.galleryImages?.map((img) => ({ ...img })),
    };
    updateActiveBook((book) => ({
      ...book,
      characters: [...book.characters, imported],
    }));
    return id;
  };

  const handleShareCharacterToSeries = (character: CharacterProfile) => {
    if (!activeSeries) return;
    const sharedId = character.sharedSourceId || `shared-${Date.now()}`;
    const sharedEntry: CharacterProfile = {
      ...character,
      id: sharedId,
      sharedSourceId: undefined,
      arc: { ...character.arc },
      galleryImages: character.galleryImages?.map((img) => ({ ...img })),
    };

    setWorkspace((prev) => ({
      ...prev,
      series: (prev.series || []).map((s) => {
        if (s.id !== activeSeries.id) return s;
        const exists = s.sharedCharacters.some((sc) => sc.id === sharedId);
        return {
          ...s,
          updatedAt: new Date().toISOString(),
          sharedCharacters: exists
            ? s.sharedCharacters.map((sc) =>
                sc.id === sharedId ? sharedEntry : sc
              )
            : [...s.sharedCharacters, sharedEntry],
        };
      }),
      books: prev.books.map((b) =>
        b.id === activeBook.id
          ? {
              ...b,
              characters: b.characters.map((c) =>
                c.id === character.id ? { ...c, sharedSourceId: sharedId } : c
              ),
            }
          : b
      ),
    }));
  };

  const handleSaveCharacterToLibrary = (character: CharacterProfile) => {
    setWorkspace((prev) => {
      const existing = prev.reusableCharacters || [];
      const normalizedName = character.name.trim().toLowerCase();
      const match = existing.find(
        (c) =>
          c.id === character.sharedSourceId ||
          (normalizedName && c.name.trim().toLowerCase() === normalizedName)
      );
      const entryId = match ? match.id : `lib-char-${Date.now()}`;
      const savedEntry: CharacterProfile = {
        ...character,
        id: entryId,
        sharedSourceId: undefined,
        arc: { ...character.arc },
        galleryImages: character.galleryImages?.map((img) => ({ ...img })),
      };
      return {
        ...prev,
        reusableCharacters: match
          ? existing.map((c) => (c.id === entryId ? savedEntry : c))
          : [savedEntry, ...existing],
      };
    });
  };

  const handleDeleteLibraryCharacter = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      reusableCharacters: (prev.reusableCharacters || []).filter(
        (c) => c.id !== id
      ),
    }));
  };

  // Locations & Settings actions
  const handleAddLocation = (): string => {
    const id = `loc-${Date.now()}`;
    const location: SettingLocation = {
      id,
      name: 'New Location',
      category: 'Suite / Bedroom',
      atmosphereAndMood: '',
      lightingAndColor: '',
      sensoryDetails: '',
      privacyAndStakes: '',
      keyPropsAndLayout: '',
      includeInContext: true,
    };
    updateActiveBook((book) => ({
      ...book,
      locations: [...(book.locations || []), location],
    }));
    return id;
  };

  const handleUpdateLocation = (
    id: string,
    patch: Partial<SettingLocation>
  ) => {
    updateActiveBook((book) => ({
      ...book,
      locations: (book.locations || []).map((l) =>
        l.id === id ? { ...l, ...patch } : l
      ),
    }));
  };

  const handleDeleteLocation = (id: string) => {
    updateActiveBook((book) => ({
      ...book,
      locations: (book.locations || []).filter((l) => l.id !== id),
    }));
  };

  const handleImportLocation = (
    location: SettingLocation,
    sharedSourceId?: string
  ): string => {
    const id = `loc-${Date.now()}`;
    const imported: SettingLocation = {
      ...location,
      id,
      sharedSourceId: sharedSourceId || location.sharedSourceId,
    };
    updateActiveBook((book) => ({
      ...book,
      locations: [...(book.locations || []), imported],
    }));
    return id;
  };

  const handleSaveLocationToLibrary = (location: SettingLocation) => {
    setWorkspace((prev) => {
      const existing = prev.reusableLocations || [];
      const normalizedName = location.name.trim().toLowerCase();
      const match = existing.find(
        (l) =>
          l.id === location.sharedSourceId ||
          (normalizedName && l.name.trim().toLowerCase() === normalizedName)
      );
      const entryId = match ? match.id : `lib-loc-${Date.now()}`;
      const savedEntry: SettingLocation = {
        ...location,
        id: entryId,
        sharedSourceId: undefined,
      };
      return {
        ...prev,
        reusableLocations: match
          ? existing.map((l) => (l.id === entryId ? savedEntry : l))
          : [savedEntry, ...existing],
      };
    });
  };

  const handleDeleteLibraryLocation = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      reusableLocations: (prev.reusableLocations || []).filter(
        (l) => l.id !== id
      ),
    }));
  };

  // Writing Styles & Adult / Erotica Craft actions
  const handleAddStyle = (): string => {
    const id = `style-${Date.now()}`;
    const style: WritingStylePreset = {
      id,
      name: 'Custom Writing Style',
      genreTag: activeBook.adultConfig?.enabled
        ? 'Explicit Erotica'
        : 'Custom Voice',
      description: 'Reusable narrative voice and sensory ruleset.',
      proseCadence: '',
      sensoryEmphasis: '',
      dialogueStyle: '',
      pacingNotes: '',
      avoidances: '',
      exampleExcerpt: '',
    };
    setWorkspace((prev) => ({
      ...prev,
      writingStyles: [
        ...(prev.writingStyles?.length
          ? prev.writingStyles
          : DEFAULT_WRITING_STYLES),
        style,
      ],
    }));
    return id;
  };

  const handleDuplicateStyle = (style: WritingStylePreset): string => {
    const id = `style-${Date.now()}`;
    setWorkspace((prev) => ({
      ...prev,
      writingStyles: [
        ...(prev.writingStyles?.length
          ? prev.writingStyles
          : DEFAULT_WRITING_STYLES),
        { ...style, id, name: `${style.name} (Copy)` },
      ],
    }));
    return id;
  };

  const handleUpdateStyle = (
    id: string,
    patch: Partial<WritingStylePreset>
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      writingStyles: (prev.writingStyles?.length
        ? prev.writingStyles
        : DEFAULT_WRITING_STYLES
      ).map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleDeleteStyle = (id: string) => {
    setWorkspace((prev) => {
      const current = prev.writingStyles?.length
        ? prev.writingStyles
        : DEFAULT_WRITING_STYLES;
      if (current.length <= 1) return prev;
      const remaining = current.filter((s) => s.id !== id);
      return {
        ...prev,
        writingStyles: remaining,
        books: prev.books.map((b) =>
          b.activeStyleId === id ? { ...b, activeStyleId: undefined } : b
        ),
      };
    });
  };

  const handleUpdateAdultConfig = (patch: Partial<AdultWritingConfig>) => {
    updateActiveBook((book) => ({
      ...book,
      adultConfig: {
        ...DEFAULT_ADULT_CONFIG,
        ...(book.adultConfig || {}),
        ...patch,
      },
    }));
  };

  const handleApplyExplicitStarter = () => {
    const eroticaPromptId =
      workspace.systemPrompts.find((p) => p.id === 'prompt-adult-erotica')
        ?.id || activeBook.activePromptId;
    const explicitStyleId =
      writingStyles.find((s) => s.id === 'style-explicit-direct')?.id ||
      activeBook.activeStyleId;
    updateActiveBook((book) => ({
      ...book,
      activePromptId: eroticaPromptId,
      activeStyleId: explicitStyleId,
      adultConfig: {
        ...DEFAULT_ADULT_CONFIG,
        ...(book.adultConfig || {}),
        enabled: true,
        heatLevel: 'Unfiltered Explicit',
        vocabularyRegister: 'Direct & Anatomical',
      },
    }));
  };

  // Freestyle Mode actions
  const handleCreateFreestyleSession = (): string => {
    const fresh = createDefaultFreestyleSession();
    setWorkspace((prev) => ({
      ...prev,
      freestyleSessions: [fresh, ...(prev.freestyleSessions || [])],
    }));
    setActiveFreestyleId(fresh.id);
    return fresh.id;
  };

  const handleUpdateFreestyleSession = (
    sessionId: string,
    patch: Partial<FreestyleSession>
  ) => {
    setWorkspace((prev) => {
      const existing =
        prev.freestyleSessions && prev.freestyleSessions.length > 0
          ? prev.freestyleSessions
          : freestyleSessions;
      const found = existing.some((s) => s.id === sessionId);
      const updated = found
        ? existing.map((s) =>
            s.id === sessionId
              ? { ...s, ...patch, updatedAt: new Date().toISOString() }
              : s
          )
        : [
            {
              ...freestyleSessions[0],
              ...patch,
              id: sessionId,
              updatedAt: new Date().toISOString(),
            },
            ...existing,
          ];
      return {
        ...prev,
        freestyleSessions: updated,
      };
    });
  };

  const handleDeleteFreestyleSession = (sessionId: string) => {
    setWorkspace((prev) => {
      const current = prev.freestyleSessions || [];
      if (current.length <= 1) return prev;
      const remaining = current.filter((s) => s.id !== sessionId);
      if (activeFreestyleId === sessionId) {
        setActiveFreestyleId(remaining[0]?.id || '');
      }
      return {
        ...prev,
        freestyleSessions: remaining,
      };
    });
  };

  const handlePromoteFreestyleToManuscript = (params: {
    session: FreestyleSession;
    characters: CharacterProfile[];
    locations: SettingLocation[];
  }) => {
    const now = new Date().toISOString();
    const firstChapterId = `ch-${Date.now()}`;
    const combinedProse = params.session.turns
      .map((t) => t.prose.trim())
      .filter(Boolean)
      .join('\n\n');

    const newBook: BookProject = {
      id: `book-${Date.now()}`,
      activeChapterId: firstChapterId,
      activePromptId:
        params.session.promptId || workspace.systemPrompts[0]?.id || '',
      activeStyleId: params.session.styleId,
      adultConfig: { ...params.session.adultConfig },
      updatedAt: now,
      metadata: {
        title: params.session.title.trim() || 'Freestyle Manuscript',
        subtitle: '',
        author: currentUser.displayName || 'Author Name',
        genre: params.session.adultConfig.enabled ? 'Adult Erotica' : 'Fiction',
        synopsis: params.session.premise.trim(),
        dedication: '',
        publisher: '',
        year: String(new Date().getFullYear()),
        coverImageUrl: '',
      },
      chapters: [
        {
          id: firstChapterId,
          title: 'Chapter 1',
          status: 'Draft',
          summary: params.session.premise.trim(),
          content: combinedProse,
          alternates: [],
          updatedAt: now,
        },
      ],
      characters: params.characters.map((c, idx) => ({
        ...c,
        id: `char-${Date.now()}-${idx}`,
        arc: { ...c.arc },
        galleryImages: c.galleryImages?.map((img) => ({ ...img })),
        includeInContext: true,
      })),
      locations: params.locations.map((l, idx) => ({
        ...l,
        id: `loc-${Date.now()}-${idx}`,
        includeInContext: true,
      })),
      outline: [],
      chatHistory: [],
      savedTwists: [],
    };

    setWorkspace((prev) => ({
      ...prev,
      activeBookId: newBook.id,
      books: [newBook, ...prev.books],
    }));
    setScreen('studio');
    setActiveView('write');
  };

  // Outline actions
  const handleAddBeat = (act: OutlineBeat['act']) => {
    const beat: OutlineBeat = {
      id: `beat-${Date.now()}`,
      act,
      title: 'New Story Beat',
      summary: '',
      characterIds: [],
      tension: 'Rising',
    };
    updateActiveBook((book) => ({
      ...book,
      outline: [...book.outline, beat],
    }));
  };

  const handleUpdateBeat = (id: string, patch: Partial<OutlineBeat>) => {
    updateActiveBook((book) => ({
      ...book,
      outline: book.outline.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBeat = (id: string) => {
    updateActiveBook((book) => ({
      ...book,
      outline: book.outline.filter((b) => b.id !== id),
    }));
  };

  const handleMoveBeat = (id: string, direction: 'up' | 'down') => {
    updateActiveBook((book) => {
      const idx = book.outline.findIndex((b) => b.id === id);
      if (idx === -1) return book;
      const target = direction === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= book.outline.length) return book;
      const next = [...book.outline];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...book, outline: next };
    });
  };

  const handleAddTwistToOutline = (twist: PlotTwistSuggestion) => {
    const beat: OutlineBeat = {
      id: `beat-${Date.now()}`,
      act: twist.suggestedAct,
      title: twist.title,
      summary: `${twist.twistSummary} (Foreshadowing: ${twist.foreshadowingClue})`,
      characterIds: [],
      tension: twist.suggestedAct === 'Act III' ? 'Climax' : 'High',
    };
    updateActiveBook((book) => ({
      ...book,
      outline: [...book.outline, beat],
    }));
  };

  // System prompt actions
  const handleAddPrompt = (): string => {
    const id = `prompt-${Date.now()}`;
    const preset: SystemPromptPreset = {
      id,
      name: 'Custom Writing Voice',
      category: 'Custom',
      description: 'Tailored instructions for tone, pacing, and narrative style.',
      content:
        'You are a creative writing collaborator. Follow the established tone, honor all Character Bibles, and prioritize vivid subtext.',
    };
    setWorkspace((prev) => ({
      ...prev,
      systemPrompts: [...prev.systemPrompts, preset],
    }));
    return id;
  };

  const handleDuplicatePrompt = (prompt: SystemPromptPreset): string => {
    const id = `prompt-${Date.now()}`;
    setWorkspace((prev) => ({
      ...prev,
      systemPrompts: [
        ...prev.systemPrompts,
        { ...prompt, id, name: `${prompt.name} (Copy)` },
      ],
    }));
    return id;
  };

  const handleUpdatePrompt = (
    id: string,
    patch: Partial<SystemPromptPreset>
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      systemPrompts: prev.systemPrompts.map((p) =>
        p.id === id ? { ...p, ...patch } : p
      ),
    }));
  };

  const handleDeletePrompt = (id: string) => {
    setWorkspace((prev) => {
      if (prev.systemPrompts.length <= 1) return prev;
      const remaining = prev.systemPrompts.filter((p) => p.id !== id);
      return {
        ...prev,
        systemPrompts: remaining,
        books: prev.books.map((b) =>
          b.activePromptId === id
            ? { ...b, activePromptId: remaining[0].id }
            : b
        ),
      };
    });
  };

  const configuredProvidersCount = providers.filter((p) => p.configured).length;

  const topNavItems: Array<{ id: StudioView; label: string }> = [
    { id: 'write', label: 'Manuscript' },
    { id: 'freestyle', label: 'Freestyle' },
    { id: 'characters', label: 'Characters' },
    { id: 'locations', label: 'Locations' },
    { id: 'outline', label: 'Outline' },
    { id: 'prompts', label: 'Styles' },
    { id: 'export', label: 'Export' },
  ];

  // Cover-View Project Selection Screen
  if (screen === 'library') {
    return (
      <LibraryView
        currentUser={currentUser}
        books={workspace.books}
        seriesList={seriesList}
        darkMode={darkMode}
        initialSeriesHubId={pendingSeriesHubId}
        onClearInitialSeriesHub={() => setPendingSeriesHubId(null)}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onOpenSettings={() => {
          setScreen('studio');
          setActiveView('settings');
        }}
        onOpenFreestyle={() => {
          setScreen('studio');
          setActiveView('freestyle');
        }}
        onOpenBook={(bookId) => {
          setWorkspace((prev) => ({ ...prev, activeBookId: bookId }));
          setScreen('studio');
          setActiveView('write');
        }}
        onCreateBook={handleCreateBook}
        onDeleteBook={handleDeleteBook}
        onAssignBookToSeries={handleAssignBookToSeries}
        onReorderSeriesBook={handleReorderSeriesBook}
        onCreateSeries={handleCreateSeries}
        onUpdateSeries={handleUpdateSeries}
        onDeleteSeries={handleDeleteSeries}
        onCopySharedCharacterToBook={handleCopySharedCharacterToBook}
        onSyncSharedCharacterToLinkedBooks={
          handleSyncSharedCharacterToLinkedBooks
        }
      />
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#FAFAFA] dark:bg-[#0E0E10] text-zinc-900 dark:text-zinc-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="h-14 shrink-0 px-5 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215] flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          {!focusMode && (
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setFocusMode(false);
              setPendingSeriesHubId(null);
              setScreen('library');
            }}
            title="Return to Projects Cover View"
            className="focus:outline-none hover:opacity-80 transition-opacity"
          >
            <FolioLogoMark />
          </button>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm">
          {topNavItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  if (focusMode && item.id !== 'write') {
                    setFocusMode(false);
                  }
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'border-blue-600 dark:border-blue-400 text-zinc-900 dark:text-zinc-100 font-medium'
                    : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {activeView !== 'freestyle' && (
            <button
              type="button"
              onClick={() => {
                if (focusMode) setFocusMode(false);
                setAiOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                aiOpen && !focusMode
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              <PanelRight className="w-3.5 h-3.5" />
              <span>{aiOpen && !focusMode ? 'Hide AI' : 'AI Studio'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {sidebarOpen && !focusMode && (
          <Sidebar
            currentUser={currentUser}
            books={workspace.books}
            activeBook={activeBook}
            activeSeries={activeSeries}
            activeView={activeView}
            darkMode={darkMode}
            configuredProvidersCount={configuredProvidersCount}
            freestyleCount={workspace.freestyleSessions?.length || 0}
            onOpenLibrary={() => {
              setPendingSeriesHubId(null);
              setScreen('library');
            }}
            onOpenSeriesHub={(seriesId) => {
              setPendingSeriesHubId(seriesId);
              setScreen('library');
            }}
            onSelectBook={(bookId) =>
              setWorkspace((prev) => ({ ...prev, activeBookId: bookId }))
            }
            onCreateBook={handleCreateBook}
            onSelectView={(view) => setActiveView(view)}
            onSelectChapter={(chapterId) =>
              updateActiveBook((book) => ({
                ...book,
                activeChapterId: chapterId,
              }))
            }
            onAddChapter={handleAddChapter}
            onDeleteChapter={handleDeleteChapter}
            onMoveChapter={handleMoveChapter}
            onToggleTheme={() => setDarkMode((d) => !d)}
            onOpenConnections={() => setActiveView('settings')}
          />
        )}

        <main className="flex-1 min-w-0 h-full flex overflow-hidden">
          {activeView === 'write' && (
            <MarkdownEditor
              chapter={activeChapter}
              chapterIndex={activeChapterIndex}
              focusMode={focusMode}
              onToggleFocusMode={() => setFocusMode((f) => !f)}
              onUpdateChapter={handleUpdateChapter}
              onRestoreAlternate={handleRestoreAlternate}
              onDeleteAlternate={handleDeleteAlternate}
              textareaRef={textareaRef}
            />
          )}

          {activeView === 'freestyle' && (
            <FreestyleView
              authToken={authToken}
              sessions={freestyleSessions}
              activeSessionId={effectiveFreestyleId}
              books={workspace.books}
              seriesList={seriesList}
              reusableCharacters={reusableCharacters}
              reusableLocations={reusableLocations}
              writingStyles={writingStyles}
              prompts={workspace.systemPrompts}
              providers={providers}
              selectedProvider={selectedProvider}
              selectedModel={selectedModel}
              onSelectSession={setActiveFreestyleId}
              onCreateSession={handleCreateFreestyleSession}
              onUpdateSession={handleUpdateFreestyleSession}
              onDeleteSession={handleDeleteFreestyleSession}
              onPromoteToManuscript={handlePromoteFreestyleToManuscript}
              onSelectProvider={handleSelectProvider}
              onSelectModel={setSelectedModel}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'characters' && (
            <CharacterBibleView
              characters={activeBook.characters}
              reusableCharacters={reusableCharacters}
              adultModeEnabled={Boolean(activeBook.adultConfig?.enabled)}
              activeBookSeries={activeSeries}
              allBooks={workspace.books}
              activeBookId={activeBook.id}
              onAddCharacter={handleAddCharacter}
              onImportCharacter={handleImportCharacter}
              onSaveCharacterToLibrary={handleSaveCharacterToLibrary}
              onDeleteLibraryCharacter={handleDeleteLibraryCharacter}
              onShareCharacterToSeries={handleShareCharacterToSeries}
              onUpdateCharacter={handleUpdateCharacter}
              onDeleteCharacter={handleDeleteCharacter}
              onGenerateTwistForCharacter={(characterName) => {
                setAiOpen(true);
                setDraftPromptSeed({
                  text: `Center the plot twists around ${characterName}'s core flaw and character arc.`,
                  targetTab: 'twists',
                  nonce: Date.now(),
                });
              }}
            />
          )}

          {activeView === 'locations' && (
            <LocationsView
              locations={activeBook.locations || []}
              reusableLocations={reusableLocations}
              allBooks={workspace.books}
              activeBookId={activeBook.id}
              onAddLocation={handleAddLocation}
              onImportLocation={handleImportLocation}
              onSaveLocationToLibrary={handleSaveLocationToLibrary}
              onDeleteLibraryLocation={handleDeleteLibraryLocation}
              onUpdateLocation={handleUpdateLocation}
              onDeleteLocation={handleDeleteLocation}
            />
          )}

          {activeView === 'outline' && (
            <OutlineView
              outline={activeBook.outline}
              chapters={activeBook.chapters}
              characters={activeBook.characters}
              onAddBeat={handleAddBeat}
              onUpdateBeat={handleUpdateBeat}
              onDeleteBeat={handleDeleteBeat}
              onMoveBeat={handleMoveBeat}
              onDraftBeatWithAI={(beat) => {
                if (beat.chapterId) {
                  updateActiveBook((book) => ({
                    ...book,
                    activeChapterId: beat.chapterId!,
                  }));
                }
                setActiveView('write');
                setAiOpen(true);
                setDraftPromptSeed({
                  text: `Draft a vivid scene in Markdown for the outline beat "${beat.title}" (${beat.act}, Tension: ${beat.tension}): ${beat.summary}`,
                  targetTab: 'chat',
                  nonce: Date.now(),
                });
              }}
              onOpenPlotTwists={() => {
                setAiOpen(true);
                setAiTab('twists');
              }}
            />
          )}

          {activeView === 'prompts' && (
            <PromptLibraryView
              prompts={workspace.systemPrompts}
              activePromptId={activeBook.activePromptId}
              writingStyles={writingStyles}
              activeStyleId={activeBook.activeStyleId}
              adultConfig={activeBook.adultConfig}
              activeBook={activeBook}
              seriesContext={seriesContext}
              onSelectActivePrompt={(promptId) =>
                updateActiveBook((book) => ({
                  ...book,
                  activePromptId: promptId,
                }))
              }
              onAddPrompt={handleAddPrompt}
              onDuplicatePrompt={handleDuplicatePrompt}
              onUpdatePrompt={handleUpdatePrompt}
              onDeletePrompt={handleDeletePrompt}
              onSelectActiveStyle={(styleId) =>
                updateActiveBook((book) => ({
                  ...book,
                  activeStyleId: styleId,
                }))
              }
              onAddStyle={handleAddStyle}
              onDuplicateStyle={handleDuplicateStyle}
              onUpdateStyle={handleUpdateStyle}
              onDeleteStyle={handleDeleteStyle}
              onUpdateAdultConfig={handleUpdateAdultConfig}
              onApplyExplicitStarter={handleApplyExplicitStarter}
            />
          )}

          {activeView === 'export' && (
            <ExportStudioView
              authToken={authToken}
              book={activeBook}
              onUpdateMetadata={(patch: Partial<BookMetadata>) =>
                updateActiveBook((book) => ({
                  ...book,
                  metadata: { ...book.metadata, ...patch },
                }))
              }
              onJumpToChapter={(chapterId) => {
                updateActiveBook((book) => ({
                  ...book,
                  activeChapterId: chapterId,
                }));
                setActiveView('write');
              }}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              authToken={authToken}
              providers={providers}
              onProvidersChanged={() => fetchProviders(false)}
              onSignOut={handleSignOut}
            />
          )}
        </main>

        {aiOpen && !focusMode && activeView !== 'freestyle' && (
          <AICowriterPanel
            authToken={authToken}
            book={activeBook}
            seriesContext={seriesContext}
            activeChapter={activeChapter}
            prompts={workspace.systemPrompts}
            writingStyles={writingStyles}
            activeStyle={activeStyle}
            providers={providers}
            selectedProvider={selectedProvider}
            selectedModel={selectedModel}
            activeTab={aiTab}
            draftPromptSeed={draftPromptSeed}
            onChangeTab={setAiTab}
            onSelectProvider={handleSelectProvider}
            onSelectModel={setSelectedModel}
            onSelectPromptPreset={(promptId) =>
              updateActiveBook((book) => ({
                ...book,
                activePromptId: promptId,
              }))
            }
            onSelectStyle={(styleId) =>
              updateActiveBook((book) => ({
                ...book,
                activeStyleId: styleId,
              }))
            }
            onUpdateAdultConfig={handleUpdateAdultConfig}
            onUpdateChatHistory={(messages: ChatMessage[]) =>
              updateActiveBook((book) => ({
                ...book,
                chatHistory: messages,
              }))
            }
            onInsertAtCursor={handleInsertAtCursor}
            onAppendToChapter={handleAppendToChapter}
            onSaveAlternateDraft={handleSaveAlternateDraft}
            onReplaceChapterWithDraft={handleReplaceChapterWithDraft}
            onUpdateSavedTwists={(twists) =>
              updateActiveBook((book) => ({
                ...book,
                savedTwists: twists,
              }))
            }
            onAddTwistToOutline={handleAddTwistToOutline}
            onOpenConnections={() => setActiveView('settings')}
            onClose={() => setAiOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

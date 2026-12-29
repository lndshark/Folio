import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookPlus,
  Check,
  Copy,
  Edit3,
  Flame,
  Loader2,
  MapPin,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdultWritingConfig,
  AIProviderId,
  BookProject,
  CharacterProfile,
  EroticaPacingFocus,
  ExplicitVocabularyRegister,
  FreestylePaceLength,
  FreestyleSession,
  FreestyleTurn,
  HeatLevel,
  NarrativePovStyle,
  ProviderStatus,
  SettingLocation,
  StorySeries,
  SystemPromptPreset,
  WritingStylePreset,
} from '../types/studio';
import { countWords, stripCharacterImages } from '../utils/manuscript';

const PACE_LENGTHS: FreestylePaceLength[] = [
  'Short Beat (~150w)',
  'Standard Scene (~350w)',
  'Extended Chapter (~700w)',
];

const HEAT_LEVELS: HeatLevel[] = [
  'Closed Door',
  'Sensual / Slow Burn',
  'Steamy / Explicit',
  'Unfiltered Explicit',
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

interface PooledCharacter {
  profile: CharacterProfile;
  sourceLabel: string;
}

interface PooledLocation {
  location: SettingLocation;
  sourceLabel: string;
}

interface FreestyleViewProps {
  authToken: string;
  sessions: FreestyleSession[];
  activeSessionId: string;
  books: BookProject[];
  seriesList: StorySeries[];
  reusableCharacters: CharacterProfile[];
  reusableLocations: SettingLocation[];
  writingStyles: WritingStylePreset[];
  prompts: SystemPromptPreset[];
  providers: ProviderStatus[];
  selectedProvider: AIProviderId;
  selectedModel: string;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: () => string;
  onUpdateSession: (
    sessionId: string,
    patch: Partial<FreestyleSession>
  ) => void;
  onDeleteSession: (sessionId: string) => void;
  onPromoteToManuscript: (params: {
    session: FreestyleSession;
    characters: CharacterProfile[];
    locations: SettingLocation[];
  }) => void;
  onSelectProvider: (provider: AIProviderId) => void;
  onSelectModel: (model: string) => void;
  onOpenSettings: () => void;
}

export const FreestyleView: React.FC<FreestyleViewProps> = ({
  authToken,
  sessions,
  activeSessionId,
  books,
  seriesList,
  reusableCharacters,
  reusableLocations,
  writingStyles,
  prompts,
  providers,
  selectedProvider,
  selectedModel,
  onSelectSession,
  onCreateSession,
  onUpdateSession,
  onDeleteSession,
  onPromoteToManuscript,
  onSelectProvider,
  onSelectModel,
  onOpenSettings,
}) => {
  const [setupOpen, setSetupOpen] = useState(true);
  const [directionInput, setDirectionInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [thinkingPhase, setThinkingPhase] = useState<
    'connecting' | 'thinking' | 'reasoning' | 'writing'
  >('connecting');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [streamingProse, setStreamingProse] = useState('');
  const [streamingDirection, setStreamingDirection] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastAttempt, setLastAttempt] = useState<{
    direction: string;
    baseTurns?: FreestyleTurn[];
  } | null>(null);
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [copiedStory, setCopiedStory] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const storyEndRef = useRef<HTMLDivElement | null>(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];

  // Pool all reusable + series + project characters cleanly without duplicate IDs
  const characterPool = useMemo<PooledCharacter[]>(() => {
    const map = new Map<string, PooledCharacter>();
    for (const c of reusableCharacters) {
      map.set(c.id, { profile: c, sourceLabel: 'Library' });
    }
    for (const s of seriesList) {
      for (const c of s.sharedCharacters) {
        if (!map.has(c.id)) {
          map.set(c.id, { profile: c, sourceLabel: s.title });
        }
      }
    }
    for (const b of books) {
      for (const c of b.characters) {
        if (!map.has(c.id)) {
          map.set(c.id, { profile: c, sourceLabel: b.metadata.title });
        }
      }
    }
    return Array.from(map.values());
  }, [reusableCharacters, seriesList, books]);

  // Pool all reusable + project locations cleanly without duplicate IDs
  const locationPool = useMemo<PooledLocation[]>(() => {
    const map = new Map<string, PooledLocation>();
    for (const l of reusableLocations) {
      map.set(l.id, { location: l, sourceLabel: 'Library' });
    }
    for (const b of books) {
      for (const l of b.locations || []) {
        if (!map.has(l.id)) {
          map.set(l.id, { location: l, sourceLabel: b.metadata.title });
        }
      }
    }
    return Array.from(map.values());
  }, [reusableLocations, books]);

  const selectedCharacters = useMemo(
    () =>
      characterPool
        .filter((item) =>
          activeSession.selectedCharacterIds.includes(item.profile.id)
        )
        .map((item) => item.profile),
    [characterPool, activeSession.selectedCharacterIds]
  );

  const selectedLocations = useMemo(
    () =>
      locationPool
        .filter((item) =>
          activeSession.selectedLocationIds.includes(item.location.id)
        )
        .map((item) => item.location),
    [locationPool, activeSession.selectedLocationIds]
  );

  const activeStyle =
    writingStyles.find((s) => s.id === activeSession.styleId) || null;
  const activePrompt =
    prompts.find((p) => p.id === activeSession.promptId) || prompts[0];
  const currentProviderMeta =
    providers.find((p) => p.id === selectedProvider) || providers[0];

  const totalWords = useMemo(
    () =>
      activeSession.turns.reduce((sum, t) => sum + countWords(t.prose), 0) +
      (streamingProse ? countWords(streamingProse) : 0),
    [activeSession.turns, streamingProse]
  );

  useEffect(() => {
    storyEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.turns.length, isStreaming, streamingProse]);

  useEffect(() => {
    if (!isStreaming) {
      setElapsedSeconds(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isStreaming]);

  const updateCurrent = (patch: Partial<FreestyleSession>) => {
    onUpdateSession(activeSession.id, patch);
  };

  const updateAdult = (patch: Partial<AdultWritingConfig>) => {
    updateCurrent({
      adultConfig: { ...activeSession.adultConfig, ...patch },
    });
  };

  const toggleCharacter = (id: string) => {
    const exists = activeSession.selectedCharacterIds.includes(id);
    updateCurrent({
      selectedCharacterIds: exists
        ? activeSession.selectedCharacterIds.filter((cid) => cid !== id)
        : [...activeSession.selectedCharacterIds, id],
    });
  };

  const toggleLocation = (id: string) => {
    const exists = activeSession.selectedLocationIds.includes(id);
    updateCurrent({
      selectedLocationIds: exists
        ? activeSession.selectedLocationIds.filter((lid) => lid !== id)
        : [...activeSession.selectedLocationIds, id],
    });
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setStreamingProse('');
    setStreamingDirection('');
  };

  const runFreestyleBeat = async (params: {
    direction: string;
    baseTurns?: FreestyleTurn[];
  }) => {
    if (isStreaming) return;
    setError(null);
    setLastAttempt(params);

    const priorTurns = params.baseTurns ?? activeSession.turns;
    const storySoFar = priorTurns
      .map((t) => t.prose.trim())
      .filter(Boolean)
      .join('\n\n');

    const displayDirection =
      params.direction.trim() ||
      (priorTurns.length === 0 ? 'Open the story' : 'Continue the story');

    setIsStreaming(true);
    setThinkingPhase('connecting');
    setElapsedSeconds(0);
    setStreamingProse('');
    setStreamingDirection(displayDirection);

    const controller = new AbortController();
    abortRef.current = controller;

    let accumulated = '';

    const handleSseLine = (raw: string) => {
      const line = raw.trim();
      if (!line.startsWith('data:')) return;
      const jsonText = line.slice(5).trim();
      if (!jsonText || jsonText === '[DONE]') return;
      let payload: {
        type?: string;
        phase?: string;
        text?: string;
        error?: string;
      };
      try {
        payload = JSON.parse(jsonText) as {
          type?: string;
          phase?: string;
          text?: string;
          error?: string;
        };
      } catch {
        return;
      }
      if (payload.type === 'status') {
        if (payload.phase === 'reasoning') {
          setThinkingPhase('reasoning');
        } else if (payload.phase === 'thinking') {
          setThinkingPhase('thinking');
        }
      } else if (payload.type === 'delta' && payload.text) {
        accumulated += payload.text;
        setThinkingPhase('writing');
        setStreamingProse(accumulated);
      } else if (payload.type === 'error') {
        throw new Error(payload.error || 'Streaming error occurred.');
      }
    };

    try {
      const res = await fetch('/api/ai/freestyle/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          provider: selectedProvider,
          model: selectedModel,
          systemPrompt: activePrompt?.content || '',
          title: activeSession.title,
          premise: activeSession.premise,
          paceLength: activeSession.paceLength,
          characters: selectedCharacters.map(stripCharacterImages),
          locations: selectedLocations,
          writingStyle: activeStyle,
          adultConfig: activeSession.adultConfig,
          storySoFar,
          direction: params.direction.trim(),
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error('Response stream unavailable.');
      }

      setThinkingPhase('thinking');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const raw of lines) {
          handleSseLine(raw);
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        handleSseLine(buffer);
      }

      if (accumulated.trim()) {
        const newTurn: FreestyleTurn = {
          id: `turn-${Date.now()}`,
          direction: displayDirection,
          prose: accumulated.trim(),
          provider: selectedProvider,
          model: selectedModel,
          createdAt: new Date().toISOString(),
        };
        updateCurrent({ turns: [...priorTurns, newTurn] });
        setLastAttempt(null);
      } else {
        setError(
          'The AI returned an empty response. Try adjusting your prompt or switching models.'
        );
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const rawMsg =
          err instanceof Error
            ? err.message
            : 'Unable to generate freestyle story segment.';
        const isGenericNetworkErr =
          err instanceof TypeError ||
          /network error|failed to fetch|load failed|incomplete_chunked/i.test(
            rawMsg
          );
        setError(
          isGenericNetworkErr
            ? 'Connection was interrupted before the AI finished responding. Verify your server or AI provider is reachable, then try again.'
            : rawMsg
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingProse('');
      setStreamingDirection('');
      abortRef.current = null;
    }
  };

  const handleSubmitDirection = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cue = directionInput.trim();
    setDirectionInput('');
    runFreestyleBeat({ direction: cue });
  };

  const handleRegenerateLast = () => {
    if (activeSession.turns.length === 0 || isStreaming) return;
    const lastTurn = activeSession.turns[activeSession.turns.length - 1];
    const prior = activeSession.turns.slice(0, -1);
    runFreestyleBeat({
      direction:
        lastTurn.direction === 'Open the story' ||
        lastTurn.direction === 'Continue the story'
          ? ''
          : lastTurn.direction,
      baseTurns: prior,
    });
  };

  const handleDeleteTurn = (turnId: string) => {
    updateCurrent({
      turns: activeSession.turns.filter((t) => t.id !== turnId),
    });
  };

  const handleSaveEditTurn = (turnId: string) => {
    updateCurrent({
      turns: activeSession.turns.map((t) =>
        t.id === turnId ? { ...t, prose: editingDraft.trim() } : t
      ),
    });
    setEditingTurnId(null);
    setEditingDraft('');
  };

  const handleCopyFullStory = () => {
    const fullText = [
      `# ${activeSession.title || 'Untitled Freestyle Story'}`,
      ...activeSession.turns.map((t) => t.prose),
    ]
      .filter(Boolean)
      .join('\n\n');
    navigator.clipboard?.writeText(fullText);
    setCopiedStory(true);
    setTimeout(() => setCopiedStory(false), 1500);
  };

  const quickDirections = activeSession.adultConfig.enabled
    ? [
        'Build slow-burn tension and linger on touch, breath, and eye contact.',
        'Escalate into an explicit, visceral continuation staying true to character chemistry.',
        'Shift focus to dialogue, teasing power dynamics, and sensory reactions.',
        'Transition into warm, lingering aftercare and quiet intimacy.',
      ]
    : [
        'Deepen the sensory atmosphere and let unspoken subtext drive the dialogue.',
        'Raise the tension with an unexpected revelation or interruption.',
        'Slow down and focus on character interiority and physical gestures.',
        'Move the characters into a new beat that advances the premise.',
      ];

  return (
    <div className="flex-1 min-w-0 h-full flex bg-[#FAFAFA] dark:bg-[#0E0E10] overflow-hidden">
      {/* Left Freestyle Setup & Cast Drawer */}
      {setupOpen && (
        <aside className="w-[324px] shrink-0 h-full flex flex-col border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215] overflow-hidden">
          {/* Session Switcher */}
          <div className="p-4 border-b border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-medium text-zinc-900 dark:text-zinc-100">
                  Freestyle Studio
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Pick your cast & vibe—AI leads the prose
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = onCreateSession();
                  onSelectSession(id);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={activeSession.id}
                onChange={(e) => onSelectSession(e.target.value)}
                aria-label="Freestyle Session"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title || 'Untitled Freestyle'} ({s.turns.length} beats)
                  </option>
                ))}
              </select>

              {sessions.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteSession(activeSession.id)}
                  title="Delete freestyle session"
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Configuration Sections */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* AI Engine */}
            <div className="space-y-2">
              <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                AI Author Engine
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={selectedProvider}
                  onChange={(e) =>
                    onSelectProvider(e.target.value as AIProviderId)
                  }
                  aria-label="AI Provider"
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                >
                  {providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} {p.configured ? '' : '(Not set)'}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedModel}
                  onChange={(e) => onSelectModel(e.target.value)}
                  aria-label="AI Model"
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                >
                  {(currentProviderMeta?.models || [selectedModel]).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              {currentProviderMeta && !currentProviderMeta.configured && (
                <div className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-400 flex items-center justify-between gap-2">
                  <span className="truncate">
                    Configure{' '}
                    <code className="font-mono">{currentProviderMeta.envVar}</code>
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="text-blue-600 dark:text-blue-400 font-medium hover:underline whitespace-nowrap shrink-0"
                  >
                    Settings
                  </button>
                </div>
              )}
            </div>

            {/* Cast / Characters Selector */}
            <div className="space-y-2 pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Users className="w-3 h-3" />
                  <span>Characters</span>
                </span>
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  {selectedCharacters.length} selected
                </span>
              </div>

              {characterPool.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  Create characters in Character Sheets to select them here.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                  {characterPool.map(({ profile, sourceLabel }) => {
                    const checked = activeSession.selectedCharacterIds.includes(
                      profile.id
                    );
                    return (
                      <label
                        key={profile.id}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-600/35 bg-blue-600/8 dark:bg-blue-500/10 text-zinc-900 dark:text-zinc-100'
                            : 'border-zinc-200/70 dark:border-zinc-800/80 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCharacter(profile.id)}
                          className="rounded border-zinc-300 dark:border-zinc-700 accent-blue-600 shrink-0"
                        />
                        {profile.portraitUrl && (
                          <img
                            src={profile.portraitUrl}
                            alt={profile.name || 'Character'}
                            className="w-7 h-7 rounded-md object-cover shrink-0 border border-zinc-200/80 dark:border-zinc-700/80"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-medium truncate">
                            {profile.name || 'Unnamed'}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {profile.role || 'Character'} · {sourceLabel}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Locations Selector */}
            <div className="space-y-2 pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <MapPin className="w-3 h-3" />
                  <span>Locations</span>
                </span>
                <span className="text-[11px] text-zinc-400 tabular-nums">
                  {selectedLocations.length} selected
                </span>
              </div>

              {locationPool.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  Add locations in the Locations view to pick settings here.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                  {locationPool.map(({ location, sourceLabel }) => {
                    const checked = activeSession.selectedLocationIds.includes(
                      location.id
                    );
                    return (
                      <label
                        key={location.id}
                        className={`flex items-start gap-2.5 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-600/35 bg-blue-600/8 dark:bg-blue-500/10 text-zinc-900 dark:text-zinc-100'
                            : 'border-zinc-200/70 dark:border-zinc-800/80 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLocation(location.id)}
                          className="mt-0.5 rounded border-zinc-300 dark:border-zinc-700 accent-blue-600 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-medium truncate">
                            {location.name || 'Untitled Location'}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {location.category} · {sourceLabel}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Style, Persona & Beat Length */}
            <div className="space-y-2.5 pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70">
              <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Style & Pacing
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Writing Style
                </label>
                <select
                  value={activeSession.styleId || ''}
                  onChange={(e) =>
                    updateCurrent({ styleId: e.target.value || undefined })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                >
                  <option value="">None (Default Voice)</option>
                  {writingStyles.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  System Persona
                </label>
                <select
                  value={activeSession.promptId}
                  onChange={(e) => updateCurrent({ promptId: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                >
                  {prompts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Length per AI Turn
                </label>
                <select
                  value={activeSession.paceLength}
                  onChange={(e) =>
                    updateCurrent({
                      paceLength: e.target.value as FreestylePaceLength,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                >
                  {PACE_LENGTHS.map((len) => (
                    <option key={len} value={len}>
                      {len}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Adult / Erotica Craft Controls */}
            <div className="space-y-2.5 pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Flame className="w-3 h-3" />
                  <span>Adult / Erotica</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextEnabled = !activeSession.adultConfig.enabled;
                    const eroticaPrompt = prompts.find(
                      (p) => p.id === 'prompt-adult-erotica'
                    );
                    const explicitStyle = writingStyles.find(
                      (s) => s.id === 'style-explicit-direct'
                    );
                    updateCurrent({
                      adultConfig: {
                        ...activeSession.adultConfig,
                        enabled: nextEnabled,
                      },
                      ...(nextEnabled && eroticaPrompt
                        ? { promptId: eroticaPrompt.id }
                        : {}),
                      ...(nextEnabled &&
                      !activeSession.styleId &&
                      explicitStyle
                        ? { styleId: explicitStyle.id }
                        : {}),
                    });
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    activeSession.adultConfig.enabled
                      ? 'border-blue-600/35 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {activeSession.adultConfig.enabled ? 'Active' : 'Off'}
                </button>
              </div>

              {activeSession.adultConfig.enabled && (
                <div className="space-y-2">
                  <select
                    value={activeSession.adultConfig.heatLevel}
                    onChange={(e) =>
                      updateAdult({ heatLevel: e.target.value as HeatLevel })
                    }
                    aria-label="Heat Level"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                  >
                    {HEAT_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Heat: {lvl}
                      </option>
                    ))}
                  </select>

                  <select
                    value={activeSession.adultConfig.vocabularyRegister}
                    onChange={(e) =>
                      updateAdult({
                        vocabularyRegister: e.target
                          .value as ExplicitVocabularyRegister,
                      })
                    }
                    aria-label="Vocabulary Register"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                  >
                    {VOCAB_REGISTERS.map((reg) => (
                      <option key={reg} value={reg}>
                        Register: {reg}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={activeSession.adultConfig.pacingFocus}
                      onChange={(e) =>
                        updateAdult({
                          pacingFocus: e.target.value as EroticaPacingFocus,
                        })
                      }
                      aria-label="Pacing Focus"
                      className="px-2 py-1.5 text-[11px] rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                    >
                      {PACING_FOCUSES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activeSession.adultConfig.povStyle}
                      onChange={(e) =>
                        updateAdult({
                          povStyle: e.target.value as NarrativePovStyle,
                        })
                      }
                      aria-label="Point of View"
                      className="px-2 py-1.5 text-[11px] rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none"
                    >
                      {POV_STYLES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={activeSession.adultConfig.themesAndTropes}
                    onChange={(e) =>
                      updateAdult({ themesAndTropes: e.target.value })
                    }
                    placeholder="Themes, kinks & tropes..."
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                  />

                  <input
                    type="text"
                    value={activeSession.adultConfig.hardLimits}
                    onChange={(e) =>
                      updateAdult({ hardLimits: e.target.value })
                    }
                    placeholder="Hard limits (strictly excluded)..."
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* Right Living Story Canvas & Director's Prompt Bar */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Story Top Toolbar */}
        <div className="px-6 py-3 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setSetupOpen((v) => !v)}
              title={setupOpen ? 'Hide story setup' : 'Show story setup'}
              className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={activeSession.title}
              onChange={(e) => updateCurrent({ title: e.target.value })}
              placeholder="Untitled Freestyle Story"
              className="flex-1 min-w-0 bg-transparent font-display text-xl font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none truncate"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs text-zinc-400 dark:text-zinc-500 tabular-nums mr-1">
              {totalWords.toLocaleString()} words · {activeSession.turns.length}{' '}
              {activeSession.turns.length === 1 ? 'beat' : 'beats'}
            </span>

            {activeSession.turns.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopyFullStory}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  {copiedStory ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-blue-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onPromoteToManuscript({
                      session: activeSession,
                      characters: selectedCharacters,
                      locations: selectedLocations,
                    })
                  }
                  title="Convert this freestyle story into a full editable Manuscript project"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <BookPlus className="w-3.5 h-3.5" />
                  <span>Save as Manuscript</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Continuous Reading Stream */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-12 py-8">
          <div className="max-w-3xl mx-auto space-y-8">
            {/* Premise / Opening Setup Card */}
            <div className="pb-6 border-b border-zinc-200/70 dark:border-zinc-800/70 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-medium">
                  Story Premise & Opening Hook
                </span>
                <span className="truncate">
                  {selectedCharacters.length > 0
                    ? selectedCharacters.map((c) => c.name).join(', ')
                    : 'No cast selected'}
                  {selectedLocations.length > 0
                    ? ` · ${selectedLocations.map((l) => l.name).join(', ')}`
                    : ''}
                  {activeStyle ? ` · ${activeStyle.name}` : ''}
                </span>
              </div>
              <textarea
                rows={2}
                value={activeSession.premise}
                onChange={(e) => updateCurrent({ premise: e.target.value })}
                placeholder="Describe the initial setup, dynamic, or tension (optional)—then give your first direction below or press Continue to let the AI open the story..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-y"
              />
            </div>

            {/* Empty State Guidance */}
            {activeSession.turns.length === 0 &&
              !streamingProse &&
              !isStreaming && (
              <div className="py-6 space-y-5">
                <div className="space-y-1.5">
                  <h3 className="font-display text-2xl font-medium text-zinc-900 dark:text-zinc-100">
                    Ready to Direct Your Story
                  </h3>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-xl">
                    Select any characters, locations, writing style, and heat
                    level on the left. Enter a brief prompt below—or hit{' '}
                    <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                      Continue
                    </strong>{' '}
                    to let the AI take the lead and open the scene.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {quickDirections.map((cue) => (
                    <button
                      key={cue}
                      type="button"
                      onClick={() => runFreestyleBeat({ direction: cue })}
                      disabled={isStreaming}
                      className="text-left p-3.5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 hover:border-blue-600/40 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors leading-relaxed"
                    >
                      {cue}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Authored Story Beats */}
            {activeSession.turns.map((turn, idx) => {
              const isLast = idx === activeSession.turns.length - 1;
              const isEditing = editingTurnId === turn.id;
              return (
                <article key={turn.id} className="group space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-[11px] text-zinc-400 dark:text-zinc-500">
                    <span className="truncate">
                      <span className="font-mono tabular-nums mr-1.5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{turn.direction}</span>
                    </span>

                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-2 transition-opacity shrink-0">
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTurnId(turn.id);
                            setEditingDraft(turn.prose);
                          }}
                          className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      )}
                      {isLast && !isStreaming && (
                        <button
                          type="button"
                          onClick={handleRegenerateLast}
                          className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Regenerate</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteTurn(turn.id)}
                        className="hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        title="Remove beat"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        rows={8}
                        value={editingDraft}
                        onChange={(e) => setEditingDraft(e.target.value)}
                        className="w-full px-4 py-3 text-base leading-relaxed rounded-xl bg-white dark:bg-[#141417] border border-blue-600/40 text-zinc-900 dark:text-zinc-100 focus:outline-none resize-y"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTurnId(null)}
                          className="px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditTurn(turn.id)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700"
                        >
                          Save Edits
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="manuscript-prose text-[16px] leading-[1.85] text-zinc-800 dark:text-zinc-200">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {turn.prose}
                      </ReactMarkdown>
                    </div>
                  )}
                </article>
              );
            })}

            {/* Thinking Indicator (while waiting for first token) */}
            {isStreaming && !streamingProse && (
              <article
                aria-live="polite"
                className="space-y-3"
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-medium min-w-0">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="truncate">
                      {selectedModel} ·{' '}
                      {thinkingPhase === 'connecting'
                        ? 'Connecting…'
                        : thinkingPhase === 'reasoning'
                          ? 'Reasoning through the scene…'
                          : 'Thinking…'}{' '}
                      — {streamingDirection}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                    {elapsedSeconds}s
                  </span>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800 space-y-3">
                  <div className="space-y-2.5" aria-hidden="true">
                    <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800/80 animate-pulse" />
                    <div className="h-3 w-11/12 rounded bg-zinc-100 dark:bg-zinc-800/80 animate-pulse" />
                    <div className="h-3 w-4/5 rounded bg-zinc-100 dark:bg-zinc-800/80 animate-pulse" />
                  </div>
                  <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    {thinkingPhase === 'reasoning'
                      ? 'Shaping character dynamics, pacing, and tone before drafting prose…'
                      : 'Preparing next beat using your selected cast, locations, and writing style…'}
                  </div>
                </div>
              </article>
            )}

            {/* Live Streaming Beat */}
            {streamingProse && (
              <article className="space-y-2.5">
                <div className="flex items-center justify-between gap-3 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span className="truncate">
                      {selectedModel} · Writing — {streamingDirection}
                    </span>
                  </div>
                  <span className="text-zinc-400 dark:text-zinc-500 font-normal tabular-nums shrink-0">
                    {countWords(streamingProse).toLocaleString()} words
                  </span>
                </div>
                <div className="manuscript-prose text-[16px] leading-[1.85] text-zinc-800 dark:text-zinc-200">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {streamingProse}
                  </ReactMarkdown>
                </div>
              </article>
            )}

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                <span>{error}</span>
                {lastAttempt && !isStreaming && (
                  <button
                    type="button"
                    onClick={() => runFreestyleBeat(lastAttempt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}

            <div ref={storyEndRef} />
          </div>
        </div>

        {/* Bottom Director's Prompt Composer */}
        <div className="px-6 sm:px-12 py-4 border-t border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#121215] shrink-0">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {activeSession.turns.length > 0 && !isStreaming && (
              <div className="flex flex-wrap items-center gap-1.5">
                {quickDirections.slice(0, 3).map((cue) => (
                  <button
                    key={cue}
                    type="button"
                    onClick={() => setDirectionInput(cue)}
                    className="px-2.5 py-1 rounded-md text-[11px] border border-zinc-200/80 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors truncate max-w-[260px]"
                  >
                    {cue}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitDirection} className="space-y-2">
              <textarea
                rows={2}
                value={directionInput}
                onChange={(e) => setDirectionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    handleSubmitDirection();
                  }
                }}
                placeholder="Steer what happens next (e.g. 'Have them move to the study and lock the door') — or press Continue to let the AI lead... (Ctrl+Enter)"
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-none"
              />

              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-zinc-400">
                  Change characters, locations, style, or heat on the left at
                  any time between beats.
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 transition-colors"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => runFreestyleBeat({ direction: '' })}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>
                          {activeSession.turns.length === 0
                            ? 'AI Open Story'
                            : 'Continue'}
                        </span>
                      </button>

                      <button
                        type="submit"
                        disabled={!directionInput.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Direct & Write</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

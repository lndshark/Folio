import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowDownToLine,
  BookMarked,
  Check,
  Copy,
  CornerDownLeft,
  Flame,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdultWritingConfig,
  AIProviderId,
  BookProject,
  Chapter,
  ChatMessage,
  HeatLevel,
  PlotTwistSuggestion,
  ProviderStatus,
  SeriesContextPayload,
  SystemPromptPreset,
  WritingStylePreset,
} from '../types/studio';
import { DEFAULT_ADULT_CONFIG } from '../data/starterWorkspace';
import {
  stripBookImagesForAI,
  stripSeriesImagesForAI,
} from '../utils/manuscript';
import { SensoryGeneratorTab } from './SensoryGeneratorTab';

export type AIPanelTab = 'chat' | 'alternates' | 'twists' | 'sensory';

const QUICK_HEAT_LEVELS: HeatLevel[] = [
  'Closed Door',
  'Sensual / Slow Burn',
  'Steamy / Explicit',
  'Unfiltered Explicit',
];

interface AICowriterPanelProps {
  authToken: string;
  book: BookProject;
  seriesContext?: SeriesContextPayload | null;
  activeChapter: Chapter;
  prompts: SystemPromptPreset[];
  writingStyles: WritingStylePreset[];
  activeStyle: WritingStylePreset | null;
  providers: ProviderStatus[];
  selectedProvider: AIProviderId;
  selectedModel: string;
  activeTab: AIPanelTab;
  draftPromptSeed?: { text: string; targetTab: AIPanelTab; nonce: number } | null;
  onChangeTab: (tab: AIPanelTab) => void;
  onSelectProvider: (provider: AIProviderId) => void;
  onSelectModel: (model: string) => void;
  onSelectPromptPreset: (promptId: string) => void;
  onSelectStyle: (styleId: string | undefined) => void;
  onUpdateAdultConfig: (patch: Partial<AdultWritingConfig>) => void;
  onUpdateChatHistory: (messages: ChatMessage[]) => void;
  onInsertAtCursor: (text: string) => void;
  onAppendToChapter: (text: string) => void;
  onSaveAlternateDraft: (params: {
    label: string;
    angle: string;
    content: string;
    provider: AIProviderId;
    model: string;
  }) => void;
  onReplaceChapterWithDraft: (params: {
    label: string;
    angle: string;
    content: string;
    provider: AIProviderId;
    model: string;
  }) => void;
  onUpdateSavedTwists: (twists: PlotTwistSuggestion[]) => void;
  onAddTwistToOutline: (twist: PlotTwistSuggestion) => void;
  onOpenConnections: () => void;
  onClose: () => void;
}

const STANDARD_ALT_ANGLES = [
  {
    id: 'stakes',
    label: 'Raise the Stakes',
    instruction:
      'Rewrite this chapter scene with sharper dramatic pressure, a more urgent obstacle, and a revealing choice that tests the protagonist’s core flaw.',
  },
  {
    id: 'pov',
    label: 'Shift Perspective',
    instruction:
      'Draft an alternative version of this scene from the point of view of the secondary or opposing character present, revealing their hidden agenda while preserving story continuity.',
  },
  {
    id: 'subtext',
    label: 'Subtext & Silence',
    instruction:
      'Rewrite this scene with tighter dialogue, more unspoken tension, and sensory restraint so emotion travels through gesture and omission.',
  },
  {
    id: 'pacing',
    label: 'Accelerate Pacing',
    instruction:
      'Tighten the rhythm of this scene, trim slow exposition, enter the conflict later, and exit on a sharper hook.',
  },
];

const ADULT_ALT_ANGLES = [
  {
    id: 'escalate-heat',
    label: 'Escalate Explicit Heat',
    instruction:
      'Rewrite this scene with heightened explicit erotic intensity, direct sensory and anatomical clarity, unmistakable physical choreography, and vocalized chemistry honoring every active character sheet and hard limit.',
  },
  {
    id: 'deepen-foreplay',
    label: 'Deepen Foreplay & Tension',
    instruction:
      'Slow down the buildup in this scene—linger on anticipation, breath, eye contact, hands, teasing resistance, and micro-escalations before crossing the threshold.',
  },
  {
    id: 'partner-pov',
    label: 'Shift POV (Partner’s Eyes)',
    instruction:
      'Rewrite this intimate scene from the other partner’s close point of view, highlighting what they notice, crave, and feel physically based on their character sheet and dynamics.',
  },
  {
    id: 'power-dynamic',
    label: 'Heighten Power Dynamic',
    instruction:
      'Rewrite this scene amplifying the characters’ intimate power exchange, verbal cues, setting privacy stakes, and emotional push-and-pull.',
  },
];

export const AICowriterPanel: React.FC<AICowriterPanelProps> = ({
  authToken,
  book,
  seriesContext,
  activeChapter,
  prompts,
  writingStyles,
  activeStyle,
  providers,
  selectedProvider,
  selectedModel,
  activeTab,
  draftPromptSeed,
  onChangeTab,
  onSelectProvider,
  onSelectModel,
  onSelectPromptPreset,
  onSelectStyle,
  onUpdateAdultConfig,
  onUpdateChatHistory,
  onInsertAtCursor,
  onAppendToChapter,
  onSaveAlternateDraft,
  onReplaceChapterWithDraft,
  onUpdateSavedTwists,
  onAddTwistToOutline,
  onOpenConnections,
  onClose,
}) => {
  const [includeChapter, setIncludeChapter] = useState(true);
  const [includeCharacters, setIncludeCharacters] = useState(true);
  const [includeLocations, setIncludeLocations] = useState(true);
  const [includeStyle, setIncludeStyle] = useState(true);
  const [includeOutline, setIncludeOutline] = useState(true);
  const [includeSeries, setIncludeSeries] = useState(true);

  const effectiveAdult: AdultWritingConfig = {
    ...DEFAULT_ADULT_CONFIG,
    ...(book.adultConfig || {}),
  };
  const altAngles = effectiveAdult.enabled
    ? ADULT_ALT_ANGLES
    : STANDARD_ALT_ANGLES;

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Alternative Scene state
  const [selectedAngleId, setSelectedAngleId] = useState<string>(
    altAngles[0].id
  );
  const [customAngleNote, setCustomAngleNote] = useState('');
  const [altDraftText, setAltDraftText] = useState('');
  const [altGenerating, setAltGenerating] = useState(false);
  const [altError, setAltError] = useState<string | null>(null);
  const [altSavedFeedback, setAltSavedFeedback] = useState<string | null>(null);

  // Plot Twists state
  const [twistFocus, setTwistFocus] = useState('');
  const [twistLoading, setTwistLoading] = useState(false);
  const [twistError, setTwistError] = useState<string | null>(null);
  const [addedTwistIds, setAddedTwistIds] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const currentProviderMeta =
    providers.find((p) => p.id === selectedProvider) || providers[0];
  const activePromptPreset =
    prompts.find((p) => p.id === book.activePromptId) || prompts[0];

  useEffect(() => {
    if (!draftPromptSeed) return;
    onChangeTab(draftPromptSeed.targetTab);
    if (draftPromptSeed.targetTab === 'chat') {
      setChatInput(draftPromptSeed.text);
    } else if (draftPromptSeed.targetTab === 'twists') {
      setTwistFocus(draftPromptSeed.text);
    } else if (draftPromptSeed.targetTab === 'alternates') {
      setCustomAngleNote(draftPromptSeed.text);
    }
  }, [draftPromptSeed, onChangeTab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [book.chatHistory.length, streamingText]);

  const stopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
    setAltGenerating(false);
  };

  async function runStream(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>,
    onDelta: (chunk: string) => void
  ): Promise<string> {
    const controller = new AbortController();
    abortRef.current = controller;

    const res = await fetch('/api/ai/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        provider: selectedProvider,
        model: selectedModel,
        systemPrompt: activePromptPreset?.content || '',
        book: stripBookImagesForAI(book),
        seriesContext:
          seriesContext && includeSeries
            ? stripSeriesImagesForAI(seriesContext)
            : null,
        writingStyle: includeStyle ? activeStyle : null,
        includeChapter,
        includeCharacters,
        includeLocations,
        includeStyle,
        includeOutline,
        includeSeries: Boolean(seriesContext && includeSeries),
        messages,
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Request failed (${res.status})`);
    }

    if (!res.body) {
      throw new Error('Response stream unavailable.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';

    const handleSseLine = (raw: string) => {
      const line = raw.trim();
      if (!line.startsWith('data:')) return;
      const jsonText = line.slice(5).trim();
      if (!jsonText || jsonText === '[DONE]') return;
      let payload: {
        type?: string;
        text?: string;
        error?: string;
      };
      try {
        payload = JSON.parse(jsonText) as {
          type?: string;
          text?: string;
          error?: string;
        };
      } catch {
        return;
      }
      if (payload.type === 'delta' && payload.text) {
        accumulated += payload.text;
        onDelta(accumulated);
      } else if (payload.type === 'error') {
        throw new Error(payload.error || 'Streaming error occurred.');
      }
    };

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

    return accumulated;
  }

  const handleSendChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || isStreaming) return;

    setChatError(null);
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...book.chatHistory, userMsg];
    onUpdateChatHistory(nextHistory);
    setChatInput('');
    setIsStreaming(true);
    setStreamingText('');

    try {
      const fullText = await runStream(
        nextHistory.map((m) => ({ role: m.role, content: m.content })),
        (acc) => setStreamingText(acc)
      );
      if (fullText.trim()) {
        onUpdateChatHistory([
          ...nextHistory,
          {
            id: `msg-${Date.now()}-ai`,
            role: 'assistant',
            content: fullText,
            provider: selectedProvider,
            model: selectedModel,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setChatError(
          err instanceof Error ? err.message : 'Unable to reach AI provider.'
        );
      }
    } finally {
      setIsStreaming(false);
      setStreamingText('');
      abortRef.current = null;
    }
  };

  const handleDraftAlternate = async () => {
    if (altGenerating) return;
    setAltError(null);
    setAltSavedFeedback(null);
    setAltDraftText('');
    setAltGenerating(true);

    const preset =
      altAngles.find((a) => a.id === selectedAngleId) || altAngles[0];
    const directive = [
      preset?.instruction || '',
      customAngleNote.trim()
        ? `Additional writer instruction: ${customAngleNote.trim()}`
        : '',
      'Output ONLY the rewritten Markdown prose of the scene—no preamble, commentary, or headings outside the narrative itself.',
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      await runStream([{ role: 'user', content: directive }], (acc) =>
        setAltDraftText(acc)
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setAltError(
          err instanceof Error
            ? err.message
            : 'Unable to draft alternative scene.'
        );
      }
    } finally {
      setAltGenerating(false);
      abortRef.current = null;
    }
  };

  const handleGenerateTwists = async () => {
    if (twistLoading) return;
    setTwistError(null);
    setTwistLoading(true);
    try {
      const res = await fetch('/api/ai/twists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          provider: selectedProvider,
          model: selectedModel,
          book: stripBookImagesForAI(book),
          seriesContext:
            seriesContext && includeSeries
              ? stripSeriesImagesForAI(seriesContext)
              : null,
          writingStyle: includeStyle ? activeStyle : null,
          focusPrompt: twistFocus.trim(),
          systemPrompt: activePromptPreset?.content || '',
        }),
      });
      const data = (await res.json()) as {
        twists?: PlotTwistSuggestion[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      onUpdateSavedTwists(data.twists || []);
      setAddedTwistIds({});
    } catch (err) {
      setTwistError(
        err instanceof Error ? err.message : 'Could not generate plot twists.'
      );
    } finally {
      setTwistLoading(false);
    }
  };

  const handleCopy = (id: string, content: string) => {
    navigator.clipboard?.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const selectedAngleLabel =
    altAngles.find((a) => a.id === selectedAngleId)?.label ||
    altAngles[0]?.label ||
    'Custom Angle';

  const chatStarters = effectiveAdult.enabled
    ? [
        'Continue the scene, escalating the physical tension and slow-burn foreplay while staying true to both characters’ sensory cues.',
        'Draft an explicit continuation of this beat with clear physical choreography, direct anatomical clarity, and authentic vocalization.',
        'Deepen the dialogue and intimate power dynamic here, using the active location’s lighting, textures, and privacy stakes.',
      ]
    : [
        'Continue the current scene for two paragraphs, deepening the sensory tension.',
        'Tighten the dialogue in this chapter so each character’s voice is distinct.',
        'Spot any continuity gaps between this chapter, the Character Sheets, and Locations.',
      ];

  return (
    <aside className="w-[410px] max-w-full shrink-0 h-full flex flex-col bg-white dark:bg-[#141417] border-l border-zinc-200/80 dark:border-zinc-800/80">
      {/* Header & Provider/Model Bar */}
      <div className="p-4 border-b border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            AI Studio
          </span>
          <button
            type="button"
            onClick={onClose}
            title="Close AI panel"
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider & Model Selectors */}
        <div className="grid grid-cols-2 gap-2">
          <select
            value={selectedProvider}
            onChange={(e) => onSelectProvider(e.target.value as AIProviderId)}
            aria-label="AI Provider"
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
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
            className="px-2.5 py-1.5 text-xs font-mono rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
          >
            {(currentProviderMeta?.models || [selectedModel]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Active System Prompt + Writing Style + Adult Mode + Context Toggles */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <select
              value={book.activePromptId}
              onChange={(e) => onSelectPromptPreset(e.target.value)}
              aria-label="Active System Prompt"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none"
            >
              {prompts.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  Prompt: {preset.name}
                </option>
              ))}
            </select>

            <select
              value={book.activeStyleId || ''}
              onChange={(e) => onSelectStyle(e.target.value || undefined)}
              aria-label="Active Writing Style"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none"
            >
              <option value="">Style: None</option>
              {writingStyles.map((style) => (
                <option key={style.id} value={style.id}>
                  Style: {style.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                onUpdateAdultConfig({ enabled: !effectiveAdult.enabled })
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                effectiveAdult.enabled
                  ? 'border-blue-600/35 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Flame className="w-3 h-3" />
              <span>
                {effectiveAdult.enabled ? 'Adult Mode: On' : 'Adult Mode: Off'}
              </span>
            </button>

            {effectiveAdult.enabled && (
              <select
                value={effectiveAdult.heatLevel}
                onChange={(e) =>
                  onUpdateAdultConfig({
                    heatLevel: e.target.value as HeatLevel,
                  })
                }
                aria-label="Heat Level"
                className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded-md bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none"
              >
                {QUICK_HEAT_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>Context:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIncludeChapter((v) => !v)}
                className={`transition-colors ${
                  includeChapter
                    ? 'text-blue-600 dark:text-blue-400 font-medium'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                Chapter
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIncludeCharacters((v) => !v)}
                className={`transition-colors ${
                  includeCharacters
                    ? 'text-blue-600 dark:text-blue-400 font-medium'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                Chars
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIncludeLocations((v) => !v)}
                className={`transition-colors ${
                  includeLocations
                    ? 'text-blue-600 dark:text-blue-400 font-medium'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                Locations
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIncludeStyle((v) => !v)}
                className={`transition-colors ${
                  includeStyle
                    ? 'text-blue-600 dark:text-blue-400 font-medium'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                Style
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIncludeOutline((v) => !v)}
                className={`transition-colors ${
                  includeOutline
                    ? 'text-blue-600 dark:text-blue-400 font-medium'
                    : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                Outline
              </button>
              {seriesContext && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setIncludeSeries((v) => !v)}
                    title={`Include ${seriesContext.series.title} continuity bible & prior volumes`}
                    className={`transition-colors ${
                      includeSeries
                        ? 'text-blue-600 dark:text-blue-400 font-medium'
                        : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300'
                    }`}
                  >
                    Series
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Unconfigured provider banner (zero API key inputs) */}
        {currentProviderMeta && !currentProviderMeta.configured && (
          <div className="px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 flex items-center justify-between gap-2">
            <span className="truncate">
              Configure <code className="font-mono text-zinc-900 dark:text-zinc-200">{currentProviderMeta.envVar}</code>
            </span>
            <button
              type="button"
              onClick={onOpenConnections}
              className="text-blue-600 dark:text-blue-400 font-medium hover:underline whitespace-nowrap shrink-0"
            >
              Open Settings
            </button>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900">
          {(
            [
              { id: 'chat', label: 'Co-Write' },
              { id: 'alternates', label: 'Alt Scenes' },
              { id: 'twists', label: 'Twists' },
              { id: 'sensory', label: 'Sensory' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: CO-WRITE STREAMING CHAT */}
      {activeTab === 'chat' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
            {book.chatHistory.length === 0 && !streamingText ? (
              <div className="py-10 px-2 space-y-4">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Your active chapter, character sheets, locations, writing
                  style
                  {effectiveAdult.enabled
                    ? `, and ${effectiveAdult.heatLevel} adult craft profile`
                    : ''}{' '}
                  are automatically grounded in every message.
                </p>
                <div className="space-y-2">
                  {chatStarters.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => setChatInput(starter)}
                      className="w-full text-left px-3 py-2.5 rounded-lg border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {book.chatHistory.map((msg) => (
                  <div key={msg.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
                      <span className="font-medium text-zinc-600 dark:text-zinc-300">
                        {msg.role === 'user'
                          ? 'You'
                          : `${msg.model || 'Assistant'}`}
                      </span>
                      {msg.role === 'assistant' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInsertAtCursor(msg.content)}
                            title="Insert at cursor"
                            className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                          >
                            <CornerDownLeft className="w-3 h-3" />
                            <span>Insert</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onAppendToChapter(msg.content)}
                            title="Append to end of chapter"
                            className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                          >
                            <ArrowDownToLine className="w-3 h-3" />
                            <span>Append</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            title="Copy response"
                            className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3 h-3 text-blue-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className={`text-sm leading-relaxed rounded-xl px-3.5 py-2.5 ${
                        msg.role === 'user'
                          ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100'
                          : 'bg-transparent text-zinc-800 dark:text-zinc-200 manuscript-prose'
                      }`}
                    >
                      {msg.role === 'assistant' ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ))}

                {streamingText && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                      {selectedModel} · Drafting
                    </div>
                    <div className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 manuscript-prose px-1">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {streamingText}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </>
            )}

            {chatError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                {chatError}
              </div>
            )}
          </div>

          {/* Chat Composer */}
          <form
            onSubmit={handleSendChat}
            className="p-3.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2"
          >
            <textarea
              rows={3}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleSendChat();
                }
              }}
              placeholder="Ask your co-writer to draft, revise, or brainstorm... (Ctrl+Enter)"
              className="w-full px-3 py-2 text-sm rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              {book.chatHistory.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onUpdateChatHistory([])}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              ) : (
                <span className="text-[11px] text-zinc-400">
                  Ctrl/Cmd + Enter to send
                </span>
              )}

              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 transition-colors"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: ALTERNATIVE SCENE DRAFTER */}
      {activeTab === 'alternates' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Draft Alternative Scene
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Reimagines <span className="text-zinc-800 dark:text-zinc-200 font-medium">{activeChapter.title}</span> using your character bibles and selected angle.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {altAngles.map((angle) => {
              const isSelected =
                selectedAngleId === angle.id ||
                (!altAngles.some((a) => a.id === selectedAngleId) &&
                  angle.id === altAngles[0].id);
              return (
                <button
                  key={angle.id}
                  type="button"
                  onClick={() => setSelectedAngleId(angle.id)}
                  className={`px-3 py-2 rounded-lg text-left text-xs font-medium border transition-colors ${
                    isSelected
                      ? 'border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-blue-300'
                      : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  {angle.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Custom Direction (Optional)
            </label>
            <textarea
              rows={3}
              value={customAngleNote}
              onChange={(e) => setCustomAngleNote(e.target.value)}
              placeholder="e.g. Have Tomas arrive late and drop a clue about the brigantine..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDraftAlternate}
              disabled={altGenerating}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {altGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Drafting Alternative...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Generate Alternative Scene</span>
                </>
              )}
            </button>
            {altGenerating && (
              <button
                type="button"
                onClick={stopGeneration}
                className="px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300"
              >
                Stop
              </button>
            )}
          </div>

          {altError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {altError}
            </div>
          )}

          {altDraftText && (
            <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Generated Draft · {selectedAngleLabel}
                </span>
                {altSavedFeedback && (
                  <span className="text-xs text-blue-600 dark:text-blue-400">
                    {altSavedFeedback}
                  </span>
                )}
              </div>

              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800 max-h-[340px] overflow-y-auto text-sm manuscript-prose text-zinc-800 dark:text-zinc-200">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {altDraftText}
                </ReactMarkdown>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveAlternateDraft({
                      label: `${selectedAngleLabel} — ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                      angle: customAngleNote.trim() || selectedAngleLabel,
                      content: altDraftText,
                      provider: selectedProvider,
                      model: selectedModel,
                    });
                    setAltSavedFeedback('Saved to chapter alternates');
                  }}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  Save as Alternate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onReplaceChapterWithDraft({
                      label: `Previous Draft (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
                      angle: 'Snapshot before replacement',
                      content: altDraftText,
                      provider: selectedProvider,
                      model: selectedModel,
                    });
                    setAltSavedFeedback('Replaced (previous draft backed up)');
                  }}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  Replace Chapter
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PLOT TWIST & PACING LAB */}
      {activeTab === 'twists' && (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Plot Twist & Pacing Lab
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Analyzes {book.characters.filter((c) => c.includeInContext).length}{' '}
              character arcs and {book.outline.length} outline beats
              {seriesContext && includeSeries
                ? ` plus ${seriesContext.series.title} series continuity`
                : ''}{' '}
              to suggest earned reversals.
            </p>
          </div>

          <div className="space-y-2">
            <textarea
              rows={2}
              value={twistFocus}
              onChange={(e) => setTwistFocus(e.target.value)}
              placeholder="Optional focus (e.g. midpoint betrayal, raise Act II tension, test Maren's flaw)..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-600/25 resize-none"
            />
            <button
              type="button"
              onClick={handleGenerateTwists}
              disabled={twistLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {twistLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing Arcs & Pacing...</span>
                </>
              ) : (
                <>
                  <BookMarked className="w-3.5 h-3.5" />
                  <span>Suggest Character-Driven Twists</span>
                </>
              )}
            </button>
          </div>

          {twistError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
              {twistError}
            </div>
          )}

          {book.savedTwists.length > 0 && (
            <div className="space-y-4 pt-2">
              {book.savedTwists.map((twist) => (
                <div
                  key={twist.id}
                  className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-display text-base font-medium text-zinc-900 dark:text-zinc-100">
                      {twist.title}
                    </h4>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                      {twist.suggestedAct}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {twist.twistSummary}
                  </p>

                  <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 space-y-1.5 text-xs">
                    <div>
                      <span className="font-medium text-zinc-500 dark:text-zinc-400">
                        Arc impact:{' '}
                      </span>
                      <span className="text-zinc-700 dark:text-zinc-300">
                        {twist.characterArcImpact}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-zinc-500 dark:text-zinc-400">
                        Foreshadowing:{' '}
                      </span>
                      <span className="text-zinc-700 dark:text-zinc-300">
                        {twist.foreshadowingClue}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-zinc-500 dark:text-zinc-400">
                        Pacing:{' '}
                      </span>
                      <span className="text-zinc-700 dark:text-zinc-300">
                        {twist.pacingEffect}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(addedTwistIds[twist.id])}
                      onClick={() => {
                        onAddTwistToOutline(twist);
                        setAddedTwistIds((prev) => ({
                          ...prev,
                          [twist.id]: true,
                        }));
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-white dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
                    >
                      {addedTwistIds[twist.id] ? (
                        <>
                          <Check className="w-3 h-3 text-blue-600" />
                          <span>Added to Outline</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" />
                          <span>Add to Outline</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCustomAngleNote(
                          `Incorporate this plot twist into the scene: ${twist.title} — ${twist.twistSummary}. Plant this foreshadowing clue: ${twist.foreshadowingClue}`
                        );
                        onChangeTab('alternates');
                      }}
                      className="px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-600/8 transition-colors"
                    >
                      Draft Scene
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SENSORY VOCABULARY GENERATOR */}
      {activeTab === 'sensory' && (
        <SensoryGeneratorTab
          authToken={authToken}
          book={book}
          seriesContext={seriesContext && includeSeries ? seriesContext : null}
          writingStyle={includeStyle ? activeStyle : null}
          systemPrompt={activePromptPreset?.content || ''}
          selectedProvider={selectedProvider}
          selectedModel={selectedModel}
          adultModeEnabled={effectiveAdult.enabled}
          onInsertAtCursor={onInsertAtCursor}
          onAppendToCoWritePrompt={(cue) => {
            setChatInput((prev) => {
              const trimmed = prev.trim();
              if (!trimmed) {
                return `Weave these sensory details naturally into the next beat of the scene:\n- ${cue}`;
              }
              return `${trimmed}\n- ${cue}`;
            });
          }}
          onJumpToCoWrite={() => onChangeTab('chat')}
        />
      )}
    </aside>
  );
};

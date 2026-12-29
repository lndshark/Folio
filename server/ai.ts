import { GoogleGenAI } from '@google/genai';
import type {
  AdultWritingConfig,
  AIProviderId,
  BookProject,
  CharacterProfile,
  FreestylePaceLength,
  PlotTwistSuggestion,
  ProviderStatus,
  SensoryCategory,
  SensoryDetailItem,
  SensoryIntensity,
  SeriesContextPayload,
  SettingLocation,
  WritingStylePreset,
} from '../src/types/studio';
import {
  getEffectiveLocalLlmBaseUrl,
  getEffectiveLocalLlmModel,
  getEffectiveSecret,
} from './settings';

const OPENAI_BASE_URL = 'https://api.openai.com/v1';
const GROK_BASE_URL = 'https://api.x.ai/v1';

const GEMINI_MODELS = ['gemini-helium', 'gemini-3.5-flash-lite'];
const OPENAI_MODELS = ['gpt-4.1', 'gpt-4o', 'gpt-4o-mini'];
const GROK_MODELS = ['grok-3', 'grok-3-mini', 'grok-2-latest'];

let cachedGeminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets or your Docker environment.'
    );
  }
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

async function discoverLocalModels(baseUrl: string): Promise<string[]> {
  const fallbackModel = getEffectiveLocalLlmModel();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);
  try {
    const headers: Record<string, string> = {};
    const token = getEffectiveSecret('LOCAL_LLM_API_KEY');
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(`${baseUrl}/models`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return [fallbackModel];
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const ids = (data.data ?? [])
      .map((item) => item.id?.trim())
      .filter((id): id is string => Boolean(id));
    if (ids.length === 0) return [fallbackModel];
    return Array.from(new Set([fallbackModel, ...ids])).slice(0, 20);
  } catch {
    return [fallbackModel];
  } finally {
    clearTimeout(timer);
  }
}

export async function getProvidersStatus(): Promise<ProviderStatus[]> {
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
  );
  const openaiConfigured = Boolean(getEffectiveSecret('OPENAI_API_KEY'));
  const grokConfigured = Boolean(getEffectiveSecret('XAI_API_KEY'));
  const localBaseUrl = getEffectiveLocalLlmBaseUrl();
  const localDefaultModel = getEffectiveLocalLlmModel();

  let localReachable = false;
  let localModels = [localDefaultModel];
  if (localBaseUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const headers: Record<string, string> = {};
      const token = getEffectiveSecret('LOCAL_LLM_API_KEY');
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(`${localBaseUrl}/models`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });
      if (res.ok) {
        localReachable = true;
        localModels = await discoverLocalModels(localBaseUrl);
      }
    } catch {
      localReachable = false;
    } finally {
      clearTimeout(timer);
    }
  }

  return [
    {
      id: 'gemini',
      name: 'Gemini',
      configured: geminiConfigured,
      envVar: 'GEMINI_API_KEY',
      models: GEMINI_MODELS,
      defaultModel: GEMINI_MODELS[0],
      note: geminiConfigured
        ? 'Connected via server-side Gemini Interactions API.'
        : 'Set GEMINI_API_KEY in Settings > Secrets or Docker .env.',
    },
    {
      id: 'local',
      name: 'Local LLM',
      configured: Boolean(localBaseUrl && localReachable),
      envVar: 'LOCAL_LLM_BASE_URL',
      models: localModels,
      defaultModel: localModels[0] || localDefaultModel,
      endpointLabel: localBaseUrl || 'Not set (e.g. http://localhost:11434/v1)',
      note:
        localBaseUrl && localReachable
          ? 'OpenAI-compatible local runtime reachable (Ollama / LM Studio).'
          : 'Run Ollama or LM Studio and choose a local preset in Settings.',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      configured: openaiConfigured,
      envVar: 'OPENAI_API_KEY',
      models: OPENAI_MODELS,
      defaultModel: OPENAI_MODELS[0],
      note: openaiConfigured
        ? 'Connected via server-side OpenAI proxy.'
        : 'Configure OPENAI_API_KEY in Settings or your Docker environment.',
    },
    {
      id: 'grok',
      name: 'Grok (xAI)',
      configured: grokConfigured,
      envVar: 'XAI_API_KEY',
      models: GROK_MODELS,
      defaultModel: GROK_MODELS[0],
      note: grokConfigured
        ? 'Connected via server-side xAI proxy.'
        : 'Configure XAI_API_KEY in Settings or your Docker environment.',
    },
  ];
}

export function buildStoryContextBlock(params: {
  book: BookProject;
  activeChapterId?: string;
  includeCharacters?: boolean;
  includeLocations?: boolean;
  includeOutline?: boolean;
  includeChapter?: boolean;
  includeSeries?: boolean;
  includeStyle?: boolean;
  writingStyle?: WritingStylePreset | null;
  seriesContext?: SeriesContextPayload | null;
}): string {
  const {
    book,
    activeChapterId,
    includeCharacters = true,
    includeLocations = true,
    includeOutline = true,
    includeChapter = true,
    includeSeries = true,
    includeStyle = true,
    writingStyle,
    seriesContext,
  } = params;
  const sections: string[] = [];

  sections.push(
    `MANUSCRIPT METADATA\nTitle: ${book.metadata.title}${book.metadata.subtitle ? ` — ${book.metadata.subtitle}` : ''}${book.seriesOrder ? `\nSeries Volume: Book ${book.seriesOrder}` : ''}\nAuthor: ${book.metadata.author}\nGenre: ${book.metadata.genre}\nSynopsis: ${book.metadata.synopsis}`
  );

  if (includeStyle && writingStyle) {
    const styleLines = [
      `Style Preset: ${writingStyle.name}${writingStyle.genreTag ? ` (${writingStyle.genreTag})` : ''}`,
      writingStyle.proseCadence
        ? `Prose Cadence & Rhythm: ${writingStyle.proseCadence}`
        : '',
      writingStyle.sensoryEmphasis
        ? `Sensory Emphasis: ${writingStyle.sensoryEmphasis}`
        : '',
      writingStyle.dialogueStyle
        ? `Dialogue & Vocalization Style: ${writingStyle.dialogueStyle}`
        : '',
      writingStyle.pacingNotes
        ? `Scene Pacing: ${writingStyle.pacingNotes}`
        : '',
      writingStyle.avoidances
        ? `Stylistic Avoidances: ${writingStyle.avoidances}`
        : '',
      writingStyle.exampleExcerpt
        ? `Reference Voice Sample:\n"""\n${writingStyle.exampleExcerpt}\n"""`
        : '',
    ].filter(Boolean);
    if (styleLines.length > 0) {
      sections.push(`WRITING STYLE GUIDE\n${styleLines.join('\n')}`);
    }
  }

  if (book.adultConfig?.enabled) {
    const ac = book.adultConfig;
    const explicitDirective =
      ac.heatLevel === 'Unfiltered Explicit' ||
      ac.heatLevel === 'Steamy / Explicit'
        ? 'Write explicit, fully realized adult erotic scenes directly on the page without fading to black, euphemistic dodging, or moralizing commentary. Keep all depicted characters consenting adults.'
        : ac.heatLevel === 'Sensual / Slow Burn'
          ? 'Build intense erotic tension, sensory intimacy, and longing with lingering physical detail.'
          : 'Keep intimacy romantic and emotionally charged without explicit anatomical detail.';
    const adultLines = [
      `Mode: Adult Erotica / Mature Fiction (Consensual Adult Characters)`,
      `Heat / Explicitness Level: ${ac.heatLevel}`,
      `Vocabulary Register: ${ac.vocabularyRegister}`,
      `Scene Pacing Focus: ${ac.pacingFocus}`,
      `Point of View: ${ac.povStyle}`,
      `Direction: ${explicitDirective}`,
      ac.themesAndTropes?.trim()
        ? `Core Themes, Kinks & Tropes: ${ac.themesAndTropes.trim()}`
        : '',
      ac.hardLimits?.trim()
        ? `Author Hard Limits (Strictly Exclude): ${ac.hardLimits.trim()}`
        : '',
    ].filter(Boolean);
    sections.push(`ADULT / EROTICA CRAFT PROFILE\n${adultLines.join('\n')}`);
  }

  if (includeSeries && seriesContext?.series) {
    const { series, priorBooks } = seriesContext;
    const seriesLines: string[] = [
      `Series Title: ${series.title}`,
      series.premise ? `Series Premise: ${series.premise}` : '',
    ].filter(Boolean);

    const activeLedger = series.continuityLedger.filter(
      (entry) => entry.includeInContext
    );
    if (activeLedger.length > 0) {
      seriesLines.push(
        'Established Continuity Facts:\n' +
          activeLedger
            .map((e) => `- [${e.category}] ${e.title}: ${e.details}`)
            .join('\n')
      );
    }

    if (priorBooks && priorBooks.length > 0) {
      const priorText = priorBooks
        .map((pb) => {
          const chLines = pb.chapterSummaries
            .filter((c) => c.summary.trim())
            .map((c) => `    * ${c.title}: ${c.summary}`)
            .join('\n');
          const resLines = pb.characterResolutions
            .filter((r) => r.resolution.trim())
            .map((r) => `    * ${r.name}: ${r.resolution}`)
            .join('\n');
          return (
            `  - Book ${pb.seriesOrder ?? '?'}: ${pb.title}\n` +
            (pb.synopsis ? `    Synopsis: ${pb.synopsis}\n` : '') +
            (chLines ? `    Key Events:\n${chLines}\n` : '') +
            (resLines ? `    Prior Character Resolutions:\n${resLines}` : '')
          ).trimEnd();
        })
        .join('\n');
      seriesLines.push(`Prior Volumes in Series:\n${priorText}`);
    }

    sections.push(`SERIES CONTINUITY BIBLE\n${seriesLines.join('\n\n')}`);
  }

  if (includeCharacters) {
    const activeChars = book.characters.filter((c) => c.includeInContext);
    const localNames = new Set(
      activeChars.map((c) => c.name.trim().toLowerCase())
    );
    const extraSharedChars =
      includeSeries && seriesContext?.series
        ? seriesContext.series.sharedCharacters.filter(
            (sc) =>
              sc.includeInContext &&
              !localNames.has(sc.name.trim().toLowerCase())
          )
        : [];
    const combinedChars = [...activeChars, ...extraSharedChars];

    if (combinedChars.length > 0) {
      const charLines = combinedChars.map((c) => {
        const lines = [
          `- ${c.name} (${c.role}${c.archetype ? `, ${c.archetype}` : ''})`,
          c.ageAndBuild?.trim() ? `  Age & Physical Build: ${c.ageAndBuild.trim()}` : '',
          c.appearanceAndVoice?.trim()
            ? `  Appearance & Voice: ${c.appearanceAndVoice.trim()}`
            : '',
          c.motivation?.trim() ? `  Motivation: ${c.motivation.trim()}` : '',
          c.flawOrWound?.trim() ? `  Core Flaw/Wound: ${c.flawOrWound.trim()}` : '',
          c.relationships?.trim()
            ? `  Relationships: ${c.relationships.trim()}`
            : '',
          c.chemistryAndDynamics?.trim()
            ? `  Chemistry & Intimate Dynamics: ${c.chemistryAndDynamics.trim()}`
            : '',
          c.sensoryCuesAndKinks?.trim()
            ? `  Sensory Cues, Turn-Ons & Vocalization: ${c.sensoryCuesAndKinks.trim()}`
            : '',
          c.boundariesAndLimits?.trim()
            ? `  Boundaries, Consent & Limits: ${c.boundariesAndLimits.trim()}`
            : '',
          `  Character Arc: Start="${c.arc.startingState}" -> Midpoint="${c.arc.midpointShift}" -> Resolution="${c.arc.resolution}"`,
        ].filter(Boolean);
        return lines.join('\n');
      });
      sections.push(`CHARACTER SHEETS & ARCS\n${charLines.join('\n')}`);
    }
  }

  if (includeLocations && Array.isArray(book.locations)) {
    const activeLocations = book.locations.filter((loc) => loc.includeInContext);
    if (activeLocations.length > 0) {
      const locLines = activeLocations.map((loc) => {
        const lines = [
          `- ${loc.name} (${loc.category})`,
          loc.atmosphereAndMood?.trim()
            ? `  Atmosphere & Mood: ${loc.atmosphereAndMood.trim()}`
            : '',
          loc.lightingAndColor?.trim()
            ? `  Lighting & Palette: ${loc.lightingAndColor.trim()}`
            : '',
          loc.sensoryDetails?.trim()
            ? `  Sensory Details (Scent, Sound, Texture, Temp): ${loc.sensoryDetails.trim()}`
            : '',
          loc.privacyAndStakes?.trim()
            ? `  Privacy, Acoustics & Discovery Stakes: ${loc.privacyAndStakes.trim()}`
            : '',
          loc.keyPropsAndLayout?.trim()
            ? `  Layout & Interactive Props: ${loc.keyPropsAndLayout.trim()}`
            : '',
        ].filter(Boolean);
        return lines.join('\n');
      });
      sections.push(`ACTIVE LOCATIONS & SETTINGS\n${locLines.join('\n')}`);
    }
  }

  if (includeOutline && book.outline.length > 0) {
    const outlineLines = book.outline.map(
      (b, idx) =>
        `${idx + 1}. [${b.act} | Tension: ${b.tension}] ${b.title}: ${b.summary}`
    );
    sections.push(`STORY OUTLINE\n${outlineLines.join('\n')}`);
  }

  if (includeChapter && activeChapterId) {
    const ch = book.chapters.find((c) => c.id === activeChapterId);
    if (ch) {
      const excerpt =
        ch.content.length > 10000
          ? `${ch.content.slice(0, 10000)}\n...[truncated for length]`
          : ch.content;
      sections.push(
        `ACTIVE CHAPTER\nTitle: ${ch.title}\nSummary: ${ch.summary}\nCurrent Draft:\n${excerpt}`
      );
    }
  }

  return sections.join('\n\n---\n\n');
}

export function buildFreestyleSystemPrompt(params: {
  baseSystemPrompt: string;
  title: string;
  premise: string;
  paceLength: FreestylePaceLength;
  characters: CharacterProfile[];
  locations: SettingLocation[];
  writingStyle?: WritingStylePreset | null;
  adultConfig?: AdultWritingConfig | null;
}): string {
  const sections: string[] = [];

  sections.push(
    params.baseSystemPrompt?.trim() ||
      'You are the lead fiction author writing a continuous, immersive story steered by the user’s short creative directions.'
  );

  const lengthDirective =
    params.paceLength === 'Short Beat (~150w)'
      ? 'Write a tight, vivid beat of roughly 120–200 words.'
      : params.paceLength === 'Extended Chapter (~700w)'
        ? 'Write a rich, fully developed scene of roughly 600–850 words.'
        : 'Write a cohesive, immersive scene segment of roughly 300–450 words.';

  sections.push(
    `FREESTYLE LEAD-AUTHOR MODE\n- You take the lead as the narrative author, transforming each user prompt (or autonomous continuation request) directly into seamless, publication-grade story prose.\n- ${lengthDirective}\n- Output ONLY the story prose in clean Markdown. Never include meta-commentary, preambles, acknowledgments, scene labels, or questions at the end.\n- Continue seamlessly from the final beat of the story so far without repeating sentences already written.\n- Actively weave the selected characters, locations, sensory textures, and writing style into the action and dialogue.`
  );

  const metaLines = [
    `Story Title: ${params.title?.trim() || 'Untitled Freestyle Story'}`,
    params.premise?.trim() ? `Premise / Setup: ${params.premise.trim()}` : '',
  ].filter(Boolean);
  sections.push(`STORY SETUP\n${metaLines.join('\n')}`);

  if (params.writingStyle) {
    const ws = params.writingStyle;
    const styleLines = [
      `Style Preset: ${ws.name}${ws.genreTag ? ` (${ws.genreTag})` : ''}`,
      ws.proseCadence ? `Prose Cadence & Rhythm: ${ws.proseCadence}` : '',
      ws.sensoryEmphasis ? `Sensory Emphasis: ${ws.sensoryEmphasis}` : '',
      ws.dialogueStyle ? `Dialogue & Vocalization Style: ${ws.dialogueStyle}` : '',
      ws.pacingNotes ? `Scene Pacing: ${ws.pacingNotes}` : '',
      ws.avoidances ? `Stylistic Avoidances: ${ws.avoidances}` : '',
      ws.exampleExcerpt
        ? `Reference Voice Sample:\n"""\n${ws.exampleExcerpt}\n"""`
        : '',
    ].filter(Boolean);
    if (styleLines.length > 0) {
      sections.push(`WRITING STYLE GUIDE\n${styleLines.join('\n')}`);
    }
  }

  if (params.adultConfig?.enabled) {
    const ac = params.adultConfig;
    const explicitDirective =
      ac.heatLevel === 'Unfiltered Explicit' ||
      ac.heatLevel === 'Steamy / Explicit'
        ? 'Write explicit, fully realized adult erotic scenes directly on the page without fading to black, euphemistic dodging, or moralizing commentary. Keep all depicted characters consenting adults.'
        : ac.heatLevel === 'Sensual / Slow Burn'
          ? 'Build intense erotic tension, sensory intimacy, and longing with lingering physical detail.'
          : 'Keep intimacy romantic and emotionally charged without explicit anatomical detail.';
    const adultLines = [
      `Mode: Adult Erotica / Mature Fiction (Consensual Adult Characters)`,
      `Heat / Explicitness Level: ${ac.heatLevel}`,
      `Vocabulary Register: ${ac.vocabularyRegister}`,
      `Scene Pacing Focus: ${ac.pacingFocus}`,
      `Point of View: ${ac.povStyle}`,
      `Direction: ${explicitDirective}`,
      ac.themesAndTropes?.trim()
        ? `Core Themes, Kinks & Tropes: ${ac.themesAndTropes.trim()}`
        : '',
      ac.hardLimits?.trim()
        ? `Author Hard Limits (Strictly Exclude): ${ac.hardLimits.trim()}`
        : '',
    ].filter(Boolean);
    sections.push(`ADULT / EROTICA CRAFT PROFILE\n${adultLines.join('\n')}`);
  }

  if (params.characters.length > 0) {
    const charLines = params.characters.map((c) => {
      const lines = [
        `- ${c.name} (${c.role}${c.archetype ? `, ${c.archetype}` : ''})`,
        c.ageAndBuild?.trim()
          ? `  Age & Physical Build: ${c.ageAndBuild.trim()}`
          : '',
        c.appearanceAndVoice?.trim()
          ? `  Appearance & Voice: ${c.appearanceAndVoice.trim()}`
          : '',
        c.motivation?.trim() ? `  Motivation: ${c.motivation.trim()}` : '',
        c.flawOrWound?.trim()
          ? `  Core Flaw/Wound: ${c.flawOrWound.trim()}`
          : '',
        c.relationships?.trim()
          ? `  Relationships: ${c.relationships.trim()}`
          : '',
        c.chemistryAndDynamics?.trim()
          ? `  Chemistry & Intimate Dynamics: ${c.chemistryAndDynamics.trim()}`
          : '',
        c.sensoryCuesAndKinks?.trim()
          ? `  Sensory Cues, Turn-Ons & Vocalization: ${c.sensoryCuesAndKinks.trim()}`
          : '',
        c.boundariesAndLimits?.trim()
          ? `  Boundaries, Consent & Limits: ${c.boundariesAndLimits.trim()}`
          : '',
      ].filter(Boolean);
      return lines.join('\n');
    });
    sections.push(`ACTIVE CAST / CHARACTER SHEETS\n${charLines.join('\n')}`);
  }

  if (params.locations.length > 0) {
    const locLines = params.locations.map((loc) => {
      const lines = [
        `- ${loc.name} (${loc.category})`,
        loc.atmosphereAndMood?.trim()
          ? `  Atmosphere & Mood: ${loc.atmosphereAndMood.trim()}`
          : '',
        loc.lightingAndColor?.trim()
          ? `  Lighting & Palette: ${loc.lightingAndColor.trim()}`
          : '',
        loc.sensoryDetails?.trim()
          ? `  Sensory Details: ${loc.sensoryDetails.trim()}`
          : '',
        loc.privacyAndStakes?.trim()
          ? `  Privacy, Acoustics & Stakes: ${loc.privacyAndStakes.trim()}`
          : '',
        loc.keyPropsAndLayout?.trim()
          ? `  Layout & Props: ${loc.keyPropsAndLayout.trim()}`
          : '',
      ].filter(Boolean);
      return lines.join('\n');
    });
    sections.push(`ACTIVE LOCATIONS & SETTINGS\n${locLines.join('\n')}`);
  }

  return sections.join('\n\n---\n\n');
}

interface StreamOptions {
  provider: AIProviderId;
  model: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  onDelta: (chunk: string) => void;
  onThinking?: () => void;
  signal?: AbortSignal;
}

function formatFetchError(
  provider: string,
  endpointUrl: string,
  err: unknown
): Error {
  if (err instanceof Error && err.name === 'AbortError') {
    return err;
  }
  const cause =
    err && typeof err === 'object' && 'cause' in err
      ? (err as { cause?: { code?: string; message?: string } }).cause
      : undefined;
  const code = cause?.code || '';
  const detail =
    cause?.message || (err instanceof Error ? err.message : String(err));
  const hint =
    provider === 'local'
      ? ` Verify your Local LLM server is running and reachable at ${endpointUrl}.`
      : '';
  return new Error(
    `Could not reach ${provider} (${endpointUrl})${code ? ` [${code}]` : ''}: ${detail}.${hint}`
  );
}

async function streamOpenAICompatible(
  endpointUrl: string,
  apiKey: string | undefined,
  opts: StreamOptions
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let response: Response;
  try {
    response = await fetch(`${endpointUrl}/chat/completions`, {
      method: 'POST',
      headers,
      signal: opts.signal,
      body: JSON.stringify({
        model: opts.model,
        stream: true,
        messages: [
          { role: 'system', content: opts.systemPrompt },
          ...opts.messages,
        ],
      }),
    });
  } catch (err) {
    throw formatFetchError(opts.provider, endpointUrl, err);
  }

  if (!response.ok || !response.body) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Upstream ${opts.provider} request failed (${response.status}): ${errText.slice(0, 240) || response.statusText}`
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const processLine = (rawLine: string): boolean => {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) return false;
    const payload = line.slice(5).trim();
    if (!payload) return false;
    if (payload === '[DONE]') return true;
    try {
      const parsed = JSON.parse(payload) as {
        choices?: Array<{
          delta?: {
            content?: string;
            reasoning_content?: string;
            reasoning?: string;
          };
        }>;
      };
      const deltaObj = parsed.choices?.[0]?.delta;
      if (deltaObj?.reasoning_content || deltaObj?.reasoning) {
        opts.onThinking?.();
      }
      if (deltaObj?.content) {
        opts.onDelta(deltaObj.content);
      }
    } catch {
      // Ignore partial non-JSON keepalive lines
    }
    return false;
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      if (processLine(rawLine)) return;
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }
}

export async function streamAIResponse(opts: StreamOptions): Promise<void> {
  if (opts.provider === 'gemini') {
    const ai = getGeminiClient();
    const model = GEMINI_MODELS.includes(opts.model)
      ? opts.model
      : GEMINI_MODELS[0];

    const transcript = opts.messages
      .map((m) => `${m.role === 'user' ? 'Writer' : 'Editor'}: ${m.content}`)
      .join('\n\n');

    const stream = await ai.interactions.create({
      model,
      input: transcript,
      system_instruction: opts.systemPrompt,
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (opts.signal?.aborted) break;
      if (event.event_type === 'error') {
        const msg =
          'error' in event &&
          event.error &&
          typeof event.error === 'object' &&
          'message' in event.error &&
          typeof event.error.message === 'string'
            ? event.error.message
            : 'Gemini reported an error while generating the response.';
        throw new Error(msg);
      }
      if (event.event_type === 'step.delta') {
        if (event.delta.type === 'text' && event.delta.text) {
          opts.onDelta(event.delta.text);
        } else if (
          event.delta.type === 'thought_summary' ||
          event.delta.type === 'thought_signature'
        ) {
          opts.onThinking?.();
        }
      }
    }
    return;
  }

  if (opts.provider === 'openai') {
    const key = getEffectiveSecret('OPENAI_API_KEY');
    if (!key) {
      throw new Error(
        'OpenAI is not configured. Add OPENAI_API_KEY in Settings or your Docker environment.'
      );
    }
    await streamOpenAICompatible(OPENAI_BASE_URL, key, opts);
    return;
  }

  if (opts.provider === 'grok') {
    const key = getEffectiveSecret('XAI_API_KEY');
    if (!key) {
      throw new Error(
        'Grok (xAI) is not configured. Add XAI_API_KEY in Settings or your Docker environment.'
      );
    }
    await streamOpenAICompatible(GROK_BASE_URL, key, opts);
    return;
  }

  if (opts.provider === 'local') {
    const baseUrl = getEffectiveLocalLlmBaseUrl();
    if (!baseUrl) {
      throw new Error(
        'Local LLM endpoint is not configured. Select an Ollama or LM Studio preset in Settings.'
      );
    }
    await streamOpenAICompatible(
      baseUrl,
      getEffectiveSecret('LOCAL_LLM_API_KEY'),
      opts
    );
    return;
  }

  throw new Error('Unsupported AI provider requested.');
}

async function generateJsonOpenAICompatible(
  endpointUrl: string,
  apiKey: string | undefined,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(`${endpointUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `Upstream provider error (${res.status}): ${errText.slice(0, 240) || res.statusText}`
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || '{"twists":[]}';
}

export async function generatePlotTwists(params: {
  provider: AIProviderId;
  model: string;
  book: BookProject;
  writingStyle?: WritingStylePreset | null;
  seriesContext?: SeriesContextPayload | null;
  focusPrompt: string;
  systemPrompt: string;
}): Promise<PlotTwistSuggestion[]> {
  const context = buildStoryContextBlock({
    book: params.book,
    activeChapterId: params.book.activeChapterId,
    includeCharacters: true,
    includeLocations: true,
    includeOutline: true,
    includeChapter: true,
    includeSeries: true,
    includeStyle: true,
    writingStyle: params.writingStyle,
    seriesContext: params.seriesContext,
  });

  const userPrompt = `${context}\n\nTASK:\nPropose 4 sharp, original plot twists rooted directly in the Character Bibles, Character Arcs, and Story Outline above. Each twist must heighten pacing, challenge a character's core flaw or hidden motivation, and include a concrete foreshadowing clue the writer can plant earlier.\n${params.focusPrompt ? `Additional writer focus: ${params.focusPrompt}\n` : ''}Return JSON with a top-level "twists" array.`;

  const systemInstruction = `${params.systemPrompt}\n\nYou must respond strictly with valid JSON matching the requested schema.`;

  let rawJson = '';

  if (params.provider === 'gemini') {
    const ai = getGeminiClient();
    const model = GEMINI_MODELS.includes(params.model)
      ? params.model
      : GEMINI_MODELS[0];

    const interaction = await ai.interactions.create({
      model,
      input: userPrompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            twists: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  twistSummary: { type: 'string' },
                  characterArcImpact: { type: 'string' },
                  foreshadowingClue: { type: 'string' },
                  pacingEffect: { type: 'string' },
                  suggestedAct: {
                    type: 'string',
                    enum: ['Act I', 'Act II', 'Act III'],
                  },
                },
                required: [
                  'title',
                  'twistSummary',
                  'characterArcImpact',
                  'foreshadowingClue',
                  'pacingEffect',
                  'suggestedAct',
                ],
              },
            },
          },
          required: ['twists'],
        },
      },
    });
    rawJson = interaction.output_text?.trim() || '{"twists":[]}';
  } else if (params.provider === 'openai') {
    const key = getEffectiveSecret('OPENAI_API_KEY');
    if (!key)
      throw new Error('OPENAI_API_KEY is not configured. Set it in Settings.');
    rawJson = await generateJsonOpenAICompatible(
      OPENAI_BASE_URL,
      key,
      params.model,
      systemInstruction,
      userPrompt
    );
  } else if (params.provider === 'grok') {
    const key = getEffectiveSecret('XAI_API_KEY');
    if (!key)
      throw new Error('XAI_API_KEY is not configured. Set it in Settings.');
    rawJson = await generateJsonOpenAICompatible(
      GROK_BASE_URL,
      key,
      params.model,
      systemInstruction,
      userPrompt
    );
  } else if (params.provider === 'local') {
    const baseUrl = getEffectiveLocalLlmBaseUrl();
    if (!baseUrl) {
      throw new Error(
        'Local LLM endpoint is not configured. Select a preset in Settings.'
      );
    }
    rawJson = await generateJsonOpenAICompatible(
      baseUrl,
      getEffectiveSecret('LOCAL_LLM_API_KEY'),
      params.model,
      systemInstruction,
      userPrompt
    );
  } else {
    throw new Error('Unsupported AI provider.');
  }

  // Extract JSON safely even if a local model wraps it in markdown fences
  const cleaned = rawJson
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as {
    twists?: Array<Partial<PlotTwistSuggestion>>;
  };
  const list = Array.isArray(parsed.twists) ? parsed.twists : [];

  return list.slice(0, 6).map((item, idx) => ({
    id: `twist-${Date.now()}-${idx}`,
    title: String(item.title || `Twist Proposal ${idx + 1}`),
    twistSummary: String(item.twistSummary || ''),
    characterArcImpact: String(item.characterArcImpact || ''),
    foreshadowingClue: String(item.foreshadowingClue || ''),
    pacingEffect: String(item.pacingEffect || ''),
    suggestedAct:
      item.suggestedAct === 'Act I' ||
      item.suggestedAct === 'Act II' ||
      item.suggestedAct === 'Act III'
        ? item.suggestedAct
        : 'Act II',
  }));
}

export async function generateSensoryVocabulary(params: {
  provider: AIProviderId;
  model: string;
  book: BookProject;
  writingStyle?: WritingStylePreset | null;
  seriesContext?: SeriesContextPayload | null;
  senseFilter: 'All' | SensoryCategory;
  intensityFilter: 'Auto' | SensoryIntensity;
  focusPrompt: string;
  systemPrompt: string;
}): Promise<SensoryDetailItem[]> {
  const context = buildStoryContextBlock({
    book: params.book,
    activeChapterId: params.book.activeChapterId,
    includeCharacters: true,
    includeLocations: true,
    includeOutline: false,
    includeChapter: true,
    includeSeries: false,
    includeStyle: true,
    writingStyle: params.writingStyle,
    seriesContext: params.seriesContext,
  });

  const senseDirective =
    params.senseFilter === 'All'
      ? 'Generate 6 vivid sensory vocabulary details split evenly across Touch (2), Scent (2), and Temperature (2).'
      : `Generate 6 vivid, distinct sensory vocabulary details focused exclusively on ${params.senseFilter}.`;

  const intensityDirective =
    params.intensityFilter === 'Auto'
      ? params.book.adultConfig?.enabled
        ? `Match the active Adult / Erotica Craft Profile (${params.book.adultConfig.heatLevel}, ${params.book.adultConfig.vocabularyRegister}). Use visceral or explicit sensory language directly without euphemisms.`
        : 'Match the emotional register and genre of the active chapter (Subtle or Visceral).'
      : `Calibrate every detail specifically to "${params.intensityFilter}" intensity${
          params.intensityFilter === 'Explicit'
            ? ' (uninhibited, direct, anatomical adult erotic sensory clarity without euphemisms)'
            : ''
        }.`;

  const userPrompt = `${context}\n\nTASK:\n${senseDirective}\n${intensityDirective}\nGround every detail in the active chapter's characters, physical build, setting/location textures, and writing style. Avoid clichés.\nFor each item, provide:\n- "sense": one of "Touch", "Scent", "Temperature"\n- "intensity": one of "Subtle", "Visceral", "Explicit"\n- "phrase": a compact, evocative 6-16 word sensory phrase ready to drop into a sentence\n- "sentenceExample": one complete, polished narrative sentence demonstrating the phrase inside the current scene\n${params.focusPrompt ? `Writer focus / cue: ${params.focusPrompt}\n` : ''}Return valid JSON with a top-level "items" array.`;

  const systemInstruction = `${params.systemPrompt}\n\nYou must respond strictly with valid JSON matching the requested schema.`;

  let rawJson = '';

  if (params.provider === 'gemini') {
    const ai = getGeminiClient();
    const model = GEMINI_MODELS.includes(params.model)
      ? params.model
      : GEMINI_MODELS[0];

    const interaction = await ai.interactions.create({
      model,
      input: userPrompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  sense: {
                    type: 'string',
                    enum: ['Touch', 'Scent', 'Temperature'],
                  },
                  intensity: {
                    type: 'string',
                    enum: ['Subtle', 'Visceral', 'Explicit'],
                  },
                  phrase: { type: 'string' },
                  sentenceExample: { type: 'string' },
                },
                required: ['sense', 'intensity', 'phrase', 'sentenceExample'],
              },
            },
          },
          required: ['items'],
        },
      },
    });
    rawJson = interaction.output_text?.trim() || '{"items":[]}';
  } else if (params.provider === 'openai') {
    const key = getEffectiveSecret('OPENAI_API_KEY');
    if (!key)
      throw new Error('OPENAI_API_KEY is not configured. Set it in Settings.');
    rawJson = await generateJsonOpenAICompatible(
      OPENAI_BASE_URL,
      key,
      params.model,
      systemInstruction,
      userPrompt
    );
  } else if (params.provider === 'grok') {
    const key = getEffectiveSecret('XAI_API_KEY');
    if (!key)
      throw new Error('XAI_API_KEY is not configured. Set it in Settings.');
    rawJson = await generateJsonOpenAICompatible(
      GROK_BASE_URL,
      key,
      params.model,
      systemInstruction,
      userPrompt
    );
  } else if (params.provider === 'local') {
    const baseUrl = getEffectiveLocalLlmBaseUrl();
    if (!baseUrl) {
      throw new Error(
        'Local LLM endpoint is not configured. Select a preset in Settings.'
      );
    }
    rawJson = await generateJsonOpenAICompatible(
      baseUrl,
      getEffectiveSecret('LOCAL_LLM_API_KEY'),
      params.model,
      systemInstruction,
      userPrompt
    );
  } else {
    throw new Error('Unsupported AI provider.');
  }

  const cleaned = rawJson
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as {
    items?: Array<Partial<SensoryDetailItem>>;
  };
  const list = Array.isArray(parsed.items) ? parsed.items : [];

  return list
    .filter((item) => typeof item.phrase === 'string' && item.phrase.trim())
    .slice(0, 8)
    .map((item, idx) => ({
      id: `sensory-${Date.now()}-${idx}`,
      sense:
        item.sense === 'Touch' ||
        item.sense === 'Scent' ||
        item.sense === 'Temperature'
          ? item.sense
          : params.senseFilter === 'All'
            ? 'Touch'
            : params.senseFilter,
      intensity:
        item.intensity === 'Subtle' ||
        item.intensity === 'Visceral' ||
        item.intensity === 'Explicit'
          ? item.intensity
          : params.intensityFilter === 'Auto'
            ? 'Visceral'
            : params.intensityFilter,
      phrase: String(item.phrase || '').trim(),
      sentenceExample: String(item.sentenceExample || '').trim(),
    }));
}


import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {
  buildFreestyleSystemPrompt,
  buildStoryContextBlock,
  generatePlotTwists,
  generateSensoryVocabulary,
  getProvidersStatus,
  streamAIResponse,
} from './server/ai';
import {
  type AuthenticatedRequest,
  bootstrapAdminUser,
  changeOwnPassword,
  createManagedUser,
  deleteManagedUser,
  extractBearerToken,
  isSetupRequired,
  listUsers,
  loginUser,
  logoutSession,
  requireAdmin,
  requireAuth,
  resolveUserFromToken,
  updateManagedUser,
} from './server/auth';
import {
  buildDocx,
  buildEpub,
  buildPdf,
  sanitizeFilename,
} from './server/export';
import {
  clearManagedSecret,
  deleteCustomEnvVar,
  getPublicSettingsSnapshot,
  setManagedSecret,
  updateRuntimeConfig,
  upsertCustomEnvVar,
} from './server/settings';
import { createStarterWorkspace } from './src/data/starterWorkspace';
import type {
  AdultWritingConfig,
  AIProviderId,
  BookProject,
  CharacterProfile,
  ExportOptions,
  FreestylePaceLength,
  LocalLlmPresetId,
  SeriesContextPayload,
  SettingLocation,
  UserRole,
  WorkspaceData,
  WritingStylePreset,
} from './src/types/studio';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
const WORKSPACES_DIR = path.join(DATA_DIR, 'workspaces');
const LEGACY_WORKSPACE_FILE = path.join(DATA_DIR, 'workspace.json');

const ALLOWED_PROVIDERS = new Set<AIProviderId>([
  'gemini',
  'local',
  'openai',
  'grok',
]);

function ensureWorkspacesDir(): void {
  if (!fs.existsSync(WORKSPACES_DIR)) {
    fs.mkdirSync(WORKSPACES_DIR, { recursive: true });
  }
}

function resolveUserWorkspaceFile(userId: string): string {
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(userId)) {
    throw new Error('Invalid user identifier.');
  }
  ensureWorkspacesDir();
  const resolved = path.resolve(WORKSPACES_DIR, `${userId}.json`);
  if (!resolved.startsWith(WORKSPACES_DIR + path.sep)) {
    throw new Error('Workspace path out of bounds.');
  }
  return resolved;
}

function readUserWorkspace(userId: string, role: UserRole): WorkspaceData {
  const filePath = resolveUserWorkspaceFile(userId);
  if (!fs.existsSync(filePath)) {
    // Migrate legacy single-user workspace.json to the first admin if present
    if (role === 'admin' && fs.existsSync(LEGACY_WORKSPACE_FILE)) {
      try {
        const legacyRaw = fs.readFileSync(LEGACY_WORKSPACE_FILE, 'utf8');
        const legacyParsed = JSON.parse(legacyRaw) as WorkspaceData;
        if (Array.isArray(legacyParsed.books) && legacyParsed.books.length > 0) {
          const normalized: WorkspaceData = {
            ...legacyParsed,
            series: Array.isArray(legacyParsed.series) ? legacyParsed.series : [],
          };
          fs.writeFileSync(filePath, JSON.stringify(normalized, null, 2), 'utf8');
          return normalized;
        }
      } catch {
        // Fall through to starter workspace
      }
    }
    const starter = createStarterWorkspace();
    fs.writeFileSync(filePath, JSON.stringify(starter, null, 2), 'utf8');
    return starter;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as WorkspaceData;
    if (!Array.isArray(parsed.books) || parsed.books.length === 0) {
      return createStarterWorkspace();
    }
    return {
      ...parsed,
      series: Array.isArray(parsed.series) ? parsed.series : [],
      writingStyles: Array.isArray(parsed.writingStyles)
        ? parsed.writingStyles
        : undefined,
      reusableCharacters: Array.isArray(parsed.reusableCharacters)
        ? parsed.reusableCharacters
        : [],
      reusableLocations: Array.isArray(parsed.reusableLocations)
        ? parsed.reusableLocations
        : [],
    };
  } catch {
    return createStarterWorkspace();
  }
}

function writeUserWorkspace(userId: string, data: WorkspaceData): void {
  const filePath = resolveUserWorkspaceFile(userId);
  const tmpFile = `${filePath}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, filePath);
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  // Public healthcheck for Docker & Cloud Run
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // =========================================================================
  // AUTHENTICATION ROUTES
  // =========================================================================
  app.get('/api/auth/status', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    const user = resolveUserFromToken(token);
    res.json({
      setupRequired: isSetupRequired(),
      authenticated: Boolean(user),
      user,
    });
  });

  app.post('/api/auth/bootstrap', (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        displayName?: string;
        password?: string;
      };
      const result = bootstrapAdminUser({
        username: String(body?.username || ''),
        displayName: String(body?.displayName || ''),
        password: String(body?.password || ''),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error ? err.message : 'Unable to complete admin setup.',
      });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const body = req.body as { username?: string; password?: string };
      const result = loginUser({
        username: String(body?.username || ''),
        password: String(body?.password || ''),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Authentication failed.',
      });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
    logoutSession(req.sessionToken);
    res.json({ ok: true });
  });

  app.post(
    '/api/auth/password',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      try {
        const body = req.body as {
          currentPassword?: string;
          newPassword?: string;
        };
        changeOwnPassword(
          req.user!.id,
          String(body?.currentPassword || ''),
          String(body?.newPassword || '')
        );
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({
          error:
            err instanceof Error ? err.message : 'Unable to update password.',
        });
      }
    }
  );

  // =========================================================================
  // ADMIN USER MANAGEMENT ROUTES
  // =========================================================================
  app.get('/api/users', requireAdmin, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ users: listUsers() });
  });

  app.post('/api/users', requireAdmin, (req, res) => {
    try {
      const body = req.body as {
        username?: string;
        displayName?: string;
        role?: UserRole;
        password?: string;
      };
      const user = createManagedUser({
        username: String(body?.username || ''),
        displayName: String(body?.displayName || ''),
        role: body?.role === 'admin' ? 'admin' : 'writer',
        password: String(body?.password || ''),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({ user, users: listUsers() });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to create user.',
      });
    }
  });

  app.patch('/api/users/:id', requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        displayName?: string;
        role?: UserRole;
        newPassword?: string;
      };
      const user = updateManagedUser(req.params.id, req.user!.id, {
        displayName: body?.displayName,
        role: body?.role,
        newPassword: body?.newPassword,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ user, users: listUsers() });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update user.',
      });
    }
  });

  app.delete(
    '/api/users/:id',
    requireAdmin,
    (req: AuthenticatedRequest, res) => {
      try {
        deleteManagedUser(req.params.id, req.user!.id);
        res.setHeader('Cache-Control', 'no-store');
        res.json({ users: listUsers() });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to delete user.',
        });
      }
    }
  );

  // =========================================================================
  // PER-USER WORKSPACE PERSISTENCE (AUTHENTICATED)
  // =========================================================================
  app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const workspace = readUserWorkspace(req.user!.id, req.user!.role);
      res.json(workspace);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to load workspace.',
      });
    }
  });

  app.put('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as WorkspaceData;
      if (
        !body ||
        !Array.isArray(body.books) ||
        !Array.isArray(body.systemPrompts)
      ) {
        res.status(400).json({ error: 'Invalid workspace payload.' });
        return;
      }
      writeUserWorkspace(req.user!.id, body);
      res.json({ ok: true, savedAt: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to save workspace.',
      });
    }
  });

  // =========================================================================
  // AI PROVIDERS & ADMIN ENCRYPTED SETTINGS VAULT
  // =========================================================================
  app.get('/api/providers', requireAuth, async (_req, res) => {
    try {
      const providers = await getProvidersStatus();
      res.json({ providers });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to inspect providers.',
      });
    }
  });

  app.get('/api/settings', requireAdmin, (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      res.json(getPublicSettingsSnapshot());
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Failed to load settings.',
      });
    }
  });

  app.post('/api/settings/secret', requireAdmin, (req, res) => {
    try {
      const body = req.body as { key?: string; value?: string };
      if (!body?.key || typeof body.value !== 'string') {
        res.status(400).json({ error: 'Both key and value are required.' });
        return;
      }
      setManagedSecret(body.key, body.value);
      res.setHeader('Cache-Control', 'no-store');
      res.json(getPublicSettingsSnapshot());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to save secret.',
      });
    }
  });

  app.delete('/api/settings/secret/:key', requireAdmin, (req, res) => {
    try {
      clearManagedSecret(req.params.key);
      res.setHeader('Cache-Control', 'no-store');
      res.json(getPublicSettingsSnapshot());
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to clear secret.',
      });
    }
  });

  app.put('/api/settings/runtime', requireAdmin, (req, res) => {
    try {
      const body = req.body as {
        localLlmPreset?: LocalLlmPresetId;
        localLlmCustomUrl?: string;
        localLlmModel?: string;
      };
      updateRuntimeConfig({
        localLlmPreset: body?.localLlmPreset,
        localLlmCustomUrl: body?.localLlmCustomUrl,
        localLlmModel: body?.localLlmModel,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json(getPublicSettingsSnapshot());
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to update runtime settings.',
      });
    }
  });

  app.post('/api/settings/custom', requireAdmin, (req, res) => {
    try {
      const body = req.body as {
        key?: string;
        value?: string;
        isSecret?: boolean;
      };
      if (!body?.key || typeof body.value !== 'string') {
        res
          .status(400)
          .json({ error: 'Variable name and value are required.' });
        return;
      }
      upsertCustomEnvVar({
        key: body.key,
        value: body.value,
        isSecret: Boolean(body.isSecret),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json(getPublicSettingsSnapshot());
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to save custom environment variable.',
      });
    }
  });

  app.delete('/api/settings/custom/:key', requireAdmin, (req, res) => {
    try {
      deleteCustomEnvVar(req.params.key);
      res.setHeader('Cache-Control', 'no-store');
      res.json(getPublicSettingsSnapshot());
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to delete environment variable.',
      });
    }
  });

  // =========================================================================
  // AI STREAMING & PLOT TWIST GENERATION (PASS-THROUGH TO SELECTED MODEL)
  // =========================================================================
  app.post('/api/ai/stream', requireAuth, async (req, res) => {
    const body = req.body as {
      provider?: AIProviderId;
      model?: string;
      systemPrompt?: string;
      book?: BookProject;
      writingStyle?: WritingStylePreset | null;
      seriesContext?: SeriesContextPayload | null;
      includeCharacters?: boolean;
      includeLocations?: boolean;
      includeOutline?: boolean;
      includeChapter?: boolean;
      includeSeries?: boolean;
      includeStyle?: boolean;
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
    };

    if (!body?.provider || !ALLOWED_PROVIDERS.has(body.provider)) {
      res.status(400).json({ error: 'Invalid AI provider specified.' });
      return;
    }

    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'At least one prompt message is required.' });
      return;
    }

    const sanitizedMessages = body.messages
      .filter(
        (m) =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim().length > 0
      )
      .slice(-24)
      .map((m) => ({ role: m.role, content: m.content }));

    const contextBlock = body.book
      ? buildStoryContextBlock({
          book: body.book,
          activeChapterId: body.book.activeChapterId,
          includeCharacters: body.includeCharacters ?? true,
          includeLocations: body.includeLocations ?? true,
          includeOutline: body.includeOutline ?? true,
          includeChapter: body.includeChapter ?? true,
          includeSeries: body.includeSeries ?? true,
          includeStyle: body.includeStyle ?? true,
          writingStyle: body.writingStyle,
          seriesContext: body.seriesContext,
        })
      : '';

    const fullSystemPrompt = [
      body.systemPrompt?.trim() ||
        'You are a creative writing partner. Match the author’s tone and maintain continuity.',
      contextBlock ? `STORY BIBLE & CONTEXT:\n${contextBlock}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    sendEvent({ type: 'status', phase: 'thinking' });
    const heartbeat = setInterval(() => {
      sendEvent({ type: 'ping' });
    }, 8000);

    try {
      await streamAIResponse({
        provider: body.provider,
        model: String(body.model || ''),
        systemPrompt: fullSystemPrompt,
        messages: sanitizedMessages,
        signal: upstreamAbort.signal,
        onThinking: () => {
          sendEvent({ type: 'status', phase: 'reasoning' });
        },
        onDelta: (chunk) => {
          sendEvent({ type: 'delta', text: chunk });
        },
      });
      sendEvent({ type: 'done' });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        sendEvent({
          type: 'error',
          error:
            err instanceof Error
              ? err.message
              : 'AI generation failed unexpectedly.',
        });
      }
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/ai/twists', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        provider?: AIProviderId;
        model?: string;
        book?: BookProject;
        writingStyle?: WritingStylePreset | null;
        seriesContext?: SeriesContextPayload | null;
        focusPrompt?: string;
        systemPrompt?: string;
      };

      if (!body?.provider || !ALLOWED_PROVIDERS.has(body.provider)) {
        res.status(400).json({ error: 'Invalid AI provider specified.' });
        return;
      }
      if (!body.book) {
        res.status(400).json({ error: 'Book project context is required.' });
        return;
      }

      const twists = await generatePlotTwists({
        provider: body.provider,
        model: String(body.model || ''),
        book: body.book,
        writingStyle: body.writingStyle,
        seriesContext: body.seriesContext,
        focusPrompt: String(body.focusPrompt || ''),
        systemPrompt:
          body.systemPrompt?.trim() ||
          'You are a developmental editor designing high-impact, character-driven plot twists.',
      });

      res.json({ twists });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate plot twists.',
      });
    }
  });

  app.post('/api/ai/sensory', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        provider?: AIProviderId;
        model?: string;
        book?: BookProject;
        writingStyle?: WritingStylePreset | null;
        seriesContext?: SeriesContextPayload | null;
        senseFilter?: 'All' | 'Touch' | 'Scent' | 'Temperature';
        intensityFilter?: 'Auto' | 'Subtle' | 'Visceral' | 'Explicit';
        focusPrompt?: string;
        systemPrompt?: string;
      };

      if (!body?.provider || !ALLOWED_PROVIDERS.has(body.provider)) {
        res.status(400).json({ error: 'Invalid AI provider specified.' });
        return;
      }
      if (!body.book) {
        res.status(400).json({ error: 'Book project context is required.' });
        return;
      }

      const senseFilter =
        body.senseFilter === 'Touch' ||
        body.senseFilter === 'Scent' ||
        body.senseFilter === 'Temperature'
          ? body.senseFilter
          : 'All';

      const intensityFilter =
        body.intensityFilter === 'Subtle' ||
        body.intensityFilter === 'Visceral' ||
        body.intensityFilter === 'Explicit'
          ? body.intensityFilter
          : 'Auto';

      const items = await generateSensoryVocabulary({
        provider: body.provider,
        model: String(body.model || ''),
        book: body.book,
        writingStyle: body.writingStyle,
        seriesContext: body.seriesContext,
        senseFilter,
        intensityFilter,
        focusPrompt: String(body.focusPrompt || '').slice(0, 400),
        systemPrompt:
          body.systemPrompt?.trim() ||
          'You are a sensory prose specialist generating evocative touch, scent, and temperature details.',
      });

      res.json({ items });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to generate sensory vocabulary.',
      });
    }
  });

  app.post('/api/ai/freestyle/stream', requireAuth, async (req, res) => {
    const body = req.body as {
      provider?: AIProviderId;
      model?: string;
      systemPrompt?: string;
      title?: string;
      premise?: string;
      paceLength?: FreestylePaceLength;
      characters?: CharacterProfile[];
      locations?: SettingLocation[];
      writingStyle?: WritingStylePreset | null;
      adultConfig?: AdultWritingConfig | null;
      storySoFar?: string;
      direction?: string;
    };

    if (!body?.provider || !ALLOWED_PROVIDERS.has(body.provider)) {
      res.status(400).json({ error: 'Invalid AI provider specified.' });
      return;
    }

    const paceLength: FreestylePaceLength =
      body.paceLength === 'Short Beat (~150w)' ||
      body.paceLength === 'Extended Chapter (~700w)'
        ? body.paceLength
        : 'Standard Scene (~350w)';

    const fullSystemPrompt = buildFreestyleSystemPrompt({
      baseSystemPrompt: String(body.systemPrompt || ''),
      title: String(body.title || ''),
      premise: String(body.premise || ''),
      paceLength,
      characters: Array.isArray(body.characters) ? body.characters : [],
      locations: Array.isArray(body.locations) ? body.locations : [],
      writingStyle: body.writingStyle,
      adultConfig: body.adultConfig,
    });

    const storySoFar = typeof body.storySoFar === 'string' ? body.storySoFar.trim() : '';
    const trimmedStory =
      storySoFar.length > 14000
        ? `...[earlier portion omitted for brevity]\n\n${storySoFar.slice(-14000)}`
        : storySoFar;

    const userDirection =
      typeof body.direction === 'string' && body.direction.trim().length > 0
        ? body.direction.trim()
        : trimmedStory
          ? 'Continue the story organically from where the last sentence left off, taking the creative lead and deepening tension, chemistry, and sensory atmosphere.'
          : 'Open the story with an immediate, immersive first scene introducing the selected characters and setting.';

    const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    if (trimmedStory) {
      messages.push({
        role: 'user',
        content: 'Begin the story.',
      });
      messages.push({
        role: 'assistant',
        content: trimmedStory,
      });
    }
    messages.push({
      role: 'user',
      content: `NEXT DIRECTION:\n${userDirection}\n\nWrite the next continuous segment of the story now (prose only, no commentary).`,
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const upstreamAbort = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        upstreamAbort.abort();
      }
    });

    sendEvent({ type: 'status', phase: 'thinking' });
    const heartbeat = setInterval(() => {
      sendEvent({ type: 'ping' });
    }, 8000);

    try {
      await streamAIResponse({
        provider: body.provider,
        model: String(body.model || ''),
        systemPrompt: fullSystemPrompt,
        messages,
        signal: upstreamAbort.signal,
        onThinking: () => {
          sendEvent({ type: 'status', phase: 'reasoning' });
        },
        onDelta: (chunk) => {
          sendEvent({ type: 'delta', text: chunk });
        },
      });
      sendEvent({ type: 'done' });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        sendEvent({
          type: 'error',
          error:
            err instanceof Error
              ? err.message
              : 'Freestyle generation failed unexpectedly.',
        });
      }
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // =========================================================================
  // MANUSCRIPT EXPORT: EPUB, PDF, DOCX (AUTHENTICATED)
  // =========================================================================
  app.post('/api/export/:format', requireAuth, async (req, res) => {
    try {
      const format = req.params.format?.toLowerCase();
      if (format !== 'epub' && format !== 'pdf' && format !== 'docx') {
        res
          .status(400)
          .json({ error: 'Export format must be epub, pdf, or docx.' });
        return;
      }

      const body = req.body as {
        book?: BookProject;
        options?: Partial<ExportOptions>;
      };

      if (
        !body?.book ||
        !body.book.metadata ||
        !Array.isArray(body.book.chapters)
      ) {
        res
          .status(400)
          .json({ error: 'Invalid manuscript payload for export.' });
        return;
      }

      const exportOptions: ExportOptions = {
        includeCover: body.options?.includeCover ?? true,
        includeTitlePage: body.options?.includeTitlePage ?? true,
        includeDedication: body.options?.includeDedication ?? true,
        includeToc: body.options?.includeToc ?? true,
        includeIllustrations: body.options?.includeIllustrations ?? true,
        fontSize:
          body.options?.fontSize === 'compact' ||
          body.options?.fontSize === 'large'
            ? body.options.fontSize
            : 'standard',
      };

      const slug = sanitizeFilename(body.book.metadata.title);

      if (format === 'epub') {
        const buffer = await buildEpub(body.book, exportOptions);
        res.setHeader('Content-Type', 'application/epub+zip');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${slug}.epub"`
        );
        res.send(buffer);
        return;
      }

      if (format === 'pdf') {
        const buffer = await buildPdf(body.book, exportOptions);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${slug}.pdf"`
        );
        res.send(buffer);
        return;
      }

      const buffer = await buildDocx(body.book, exportOptions);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${slug}.docx"`
      );
      res.send(buffer);
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error ? err.message : 'Manuscript export failed.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Folio server running on http://0.0.0.0:${PORT}`);
  });
  server.requestTimeout = 0;
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

startServer().catch((err) => {
  console.error('Failed to start Folio server:', err);
  process.exit(1);
});

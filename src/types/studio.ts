export type AIProviderId = 'gemini' | 'local' | 'openai' | 'grok';

export type ChapterStatus = 'Draft' | 'Revised' | 'Final';

export type TensionLevel = 'Calm' | 'Rising' | 'High' | 'Climax';

export type StudioView =
  | 'write'
  | 'characters'
  | 'outline'
  | 'prompts'
  | 'export'
  | 'settings';

export interface ChapterIllustration {
  id: string;
  imageUrl: string;
  caption: string;
  placement: 'before' | 'after';
}

export interface AlternateDraft {
  id: string;
  label: string;
  angle: string;
  content: string;
  createdAt: string;
  provider: AIProviderId;
  model: string;
}

export interface Chapter {
  id: string;
  title: string;
  subtitle?: string;
  status: ChapterStatus;
  summary: string;
  content: string;
  illustration?: ChapterIllustration;
  alternates: AlternateDraft[];
  updatedAt: string;
}

export interface CharacterArc {
  startingState: string;
  midpointShift: string;
  resolution: string;
}

export interface CharacterProfile {
  id: string;
  sharedSourceId?: string;
  name: string;
  role: string;
  archetype: string;
  appearanceAndVoice: string;
  motivation: string;
  flawOrWound: string;
  relationships: string;
  arc: CharacterArc;
  includeInContext: boolean;
}

export type ContinuityCategory =
  | 'World Rule'
  | 'Timeline Event'
  | 'Resolved Thread'
  | 'Open Mystery'
  | 'Location';

export interface ContinuityEntry {
  id: string;
  category: ContinuityCategory;
  title: string;
  details: string;
  sourceBookId?: string;
  includeInContext: boolean;
}

export interface StorySeries {
  id: string;
  title: string;
  description: string;
  premise: string;
  sharedCharacters: CharacterProfile[];
  continuityLedger: ContinuityEntry[];
  updatedAt: string;
}

export interface SeriesContextPayload {
  series: StorySeries;
  priorBooks: Array<{
    id: string;
    seriesOrder?: number;
    title: string;
    synopsis: string;
    chapterSummaries: Array<{ title: string; summary: string }>;
    characterResolutions: Array<{ name: string; resolution: string }>;
  }>;
}

export interface OutlineBeat {
  id: string;
  act: 'Act I' | 'Act II' | 'Act III';
  title: string;
  summary: string;
  chapterId?: string;
  characterIds: string[];
  tension: TensionLevel;
}

export interface SystemPromptPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  content: string;
}

export interface BookMetadata {
  title: string;
  subtitle: string;
  author: string;
  genre: string;
  synopsis: string;
  dedication: string;
  publisher: string;
  year: string;
  coverImageUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: AIProviderId;
  model?: string;
  timestamp: string;
}

export interface PlotTwistSuggestion {
  id: string;
  title: string;
  twistSummary: string;
  characterArcImpact: string;
  foreshadowingClue: string;
  pacingEffect: string;
  suggestedAct: 'Act I' | 'Act II' | 'Act III';
}

export interface BookProject {
  id: string;
  seriesId?: string;
  seriesOrder?: number;
  metadata: BookMetadata;
  chapters: Chapter[];
  characters: CharacterProfile[];
  outline: OutlineBeat[];
  activeChapterId: string;
  activePromptId: string;
  chatHistory: ChatMessage[];
  savedTwists: PlotTwistSuggestion[];
  updatedAt: string;
}

export interface WorkspaceData {
  books: BookProject[];
  series: StorySeries[];
  activeBookId: string;
  systemPrompts: SystemPromptPreset[];
}

export interface ProviderStatus {
  id: AIProviderId;
  name: string;
  configured: boolean;
  envVar: string;
  models: string[];
  defaultModel: string;
  endpointLabel?: string;
  note: string;
}

export interface ExportOptions {
  includeCover: boolean;
  includeTitlePage: boolean;
  includeDedication: boolean;
  includeToc: boolean;
  includeIllustrations: boolean;
  fontSize: 'compact' | 'standard' | 'large';
}

export type LocalLlmPresetId =
  | 'env'
  | 'custom'
  | 'ollama-local'
  | 'ollama-docker'
  | 'lmstudio-local'
  | 'lmstudio-docker'
  | 'llamacpp-local';

export interface SecretVarStatus {
  key: string;
  label: string;
  description: string;
  configured: boolean;
  source: 'env' | 'vault' | 'unset';
  updatedAt?: string;
  editable: boolean;
}

export interface CustomEnvVarSnapshot {
  key: string;
  isSecret: boolean;
  configured: boolean;
  value?: string;
  updatedAt: string;
}

export interface SettingsSnapshot {
  secrets: SecretVarStatus[];
  vaultEncryptionMode: 'env' | 'local-key';
  runtime: {
    localLlmPreset: LocalLlmPresetId;
    localLlmCustomUrl: string;
    localLlmModel: string;
    effectiveLocalLlmUrl: string;
    presets: Array<{
      id: LocalLlmPresetId;
      label: string;
      url: string;
      description: string;
    }>;
    dataDir: string;
    port: string;
    nodeEnv: string;
  };
  customVars: CustomEnvVarSnapshot[];
}

export type UserRole = 'admin' | 'writer';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthStatusResponse {
  setupRequired: boolean;
  authenticated: boolean;
  user: AuthUser | null;
}



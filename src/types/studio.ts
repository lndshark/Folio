export type AIProviderId = 'gemini' | 'local' | 'openai' | 'grok';

export type ChapterStatus = 'Draft' | 'Revised' | 'Final';

export type TensionLevel = 'Calm' | 'Rising' | 'High' | 'Climax';

export type StudioView =
  | 'write'
  | 'freestyle'
  | 'characters'
  | 'locations'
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

export interface CharacterImageAsset {
  id: string;
  imageUrl: string;
  caption?: string;
}

export interface CharacterProfile {
  id: string;
  sharedSourceId?: string;
  name: string;
  role: string;
  archetype: string;
  portraitUrl?: string;
  galleryImages?: CharacterImageAsset[];
  ageAndBuild?: string;
  appearanceAndVoice: string;
  motivation: string;
  flawOrWound: string;
  relationships: string;
  chemistryAndDynamics?: string;
  sensoryCuesAndKinks?: string;
  boundariesAndLimits?: string;
  arc: CharacterArc;
  includeInContext: boolean;
}

export type LocationCategory =
  | 'Suite / Bedroom'
  | 'Interior'
  | 'Semi-Private / Public'
  | 'Outdoor / Estate'
  | 'Speculative / Other';

export interface SettingLocation {
  id: string;
  sharedSourceId?: string;
  name: string;
  category: LocationCategory;
  atmosphereAndMood: string;
  lightingAndColor: string;
  sensoryDetails: string;
  privacyAndStakes: string;
  keyPropsAndLayout: string;
  includeInContext: boolean;
}

export interface WritingStylePreset {
  id: string;
  name: string;
  genreTag: string;
  description: string;
  proseCadence: string;
  sensoryEmphasis: string;
  dialogueStyle: string;
  pacingNotes: string;
  avoidances: string;
  exampleExcerpt: string;
}

export type HeatLevel =
  | 'Closed Door'
  | 'Sensual / Slow Burn'
  | 'Steamy / Explicit'
  | 'Unfiltered Explicit';

export type ExplicitVocabularyRegister =
  | 'Lyrical / Evocative'
  | 'Direct & Anatomical'
  | 'Raw / Vernacular';

export type EroticaPacingFocus =
  | 'Slow Tension & Foreplay'
  | 'Balanced Build & Release'
  | 'Immediate High Heat';

export type NarrativePovStyle =
  | 'Close Third'
  | 'First Person'
  | 'Dual / Alternating POV'
  | 'Second Person';

export interface AdultWritingConfig {
  enabled: boolean;
  heatLevel: HeatLevel;
  vocabularyRegister: ExplicitVocabularyRegister;
  pacingFocus: EroticaPacingFocus;
  povStyle: NarrativePovStyle;
  themesAndTropes: string;
  hardLimits: string;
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

export type SensoryCategory = 'Touch' | 'Scent' | 'Temperature';

export type SensoryIntensity = 'Subtle' | 'Visceral' | 'Explicit';

export interface SensoryDetailItem {
  id: string;
  sense: SensoryCategory;
  intensity: SensoryIntensity;
  phrase: string;
  sentenceExample: string;
}

export interface BookProject {
  id: string;
  seriesId?: string;
  seriesOrder?: number;
  metadata: BookMetadata;
  chapters: Chapter[];
  characters: CharacterProfile[];
  locations?: SettingLocation[];
  outline: OutlineBeat[];
  activeChapterId: string;
  activePromptId: string;
  activeStyleId?: string;
  adultConfig?: AdultWritingConfig;
  chatHistory: ChatMessage[];
  savedTwists: PlotTwistSuggestion[];
  updatedAt: string;
}

export type FreestylePaceLength =
  | 'Short Beat (~150w)'
  | 'Standard Scene (~350w)'
  | 'Extended Chapter (~700w)';

export interface FreestyleTurn {
  id: string;
  direction: string;
  prose: string;
  provider?: AIProviderId;
  model?: string;
  createdAt: string;
}

export interface FreestyleSession {
  id: string;
  title: string;
  premise: string;
  selectedCharacterIds: string[];
  selectedLocationIds: string[];
  styleId?: string;
  promptId: string;
  adultConfig: AdultWritingConfig;
  paceLength: FreestylePaceLength;
  turns: FreestyleTurn[];
  updatedAt: string;
}

export interface WorkspaceData {
  books: BookProject[];
  series: StorySeries[];
  activeBookId: string;
  systemPrompts: SystemPromptPreset[];
  writingStyles?: WritingStylePreset[];
  reusableCharacters?: CharacterProfile[];
  reusableLocations?: SettingLocation[];
  freestyleSessions?: FreestyleSession[];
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



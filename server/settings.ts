import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  CustomEnvVarSnapshot,
  LocalLlmPresetId,
  SecretVarStatus,
  SettingsSnapshot,
} from '../src/types/studio';

const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const VAULT_FILE = path.join(DATA_DIR, 'secrets.enc.json');
const LOCAL_KEY_FILE = path.join(DATA_DIR, '.vault.key');

export const LOCAL_LLM_PRESETS: Record<
  LocalLlmPresetId,
  { label: string; url: string | null; description: string }
> = {
  env: {
    label: 'Server Environment Default',
    url: null,
    description: 'Uses LOCAL_LLM_BASE_URL from your server or Docker .env.',
  },
  custom: {
    label: 'Custom Endpoint URL',
    url: null,
    description: 'Manually specified OpenAI-compatible API base URL.',
  },
  'ollama-local': {
    label: 'Ollama (Localhost)',
    url: 'http://localhost:11434/v1',
    description: 'Default Ollama OpenAI-compatible API on port 11434.',
  },
  'ollama-docker': {
    label: 'Ollama (Docker Host)',
    url: 'http://host.docker.internal:11434/v1',
    description: 'Connects from inside Docker to Ollama on the host machine.',
  },
  'lmstudio-local': {
    label: 'LM Studio (Localhost)',
    url: 'http://localhost:1234/v1',
    description: 'Default LM Studio local server on port 1234.',
  },
  'lmstudio-docker': {
    label: 'LM Studio (Docker Host)',
    url: 'http://host.docker.internal:1234/v1',
    description: 'Connects from inside Docker to LM Studio on the host machine.',
  },
  'llamacpp-local': {
    label: 'llama.cpp Server (Localhost)',
    url: 'http://localhost:8080/v1',
    description: 'Default llama-server OpenAI-compatible endpoint on port 8080.',
  },
};

export type ManagedSecretKey =
  | 'OPENAI_API_KEY'
  | 'XAI_API_KEY'
  | 'LOCAL_LLM_API_KEY';

const MANAGED_SECRET_KEYS = new Set<ManagedSecretKey>([
  'OPENAI_API_KEY',
  'XAI_API_KEY',
  'LOCAL_LLM_API_KEY',
]);

const RESERVED_OR_BLOCKED_KEYS = new Set([
  'PATH',
  'HOME',
  'USER',
  'SHELL',
  'PWD',
  'PORT',
  'NODE_ENV',
  'NODE_OPTIONS',
  'LD_PRELOAD',
  'LD_LIBRARY_PATH',
  'UV_THREADPOOL_SIZE',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'DATA_DIR',
  'APP_URL',
  'FOLIO_ENCRYPTION_KEY',
  'ADMIN_USERNAME',
  'ADMIN_PASSWORD',
  'GEMINI_API_KEY',
  'OPENAI_API_KEY',
  'XAI_API_KEY',
  'LOCAL_LLM_API_KEY',
  'LOCAL_LLM_BASE_URL',
  'LOCAL_LLM_MODEL',
]);

const SECRET_NAME_PATTERN = /(KEY|SECRET|TOKEN|PASS|PWD|CREDENTIAL|AUTH|PRIVATE)/i;
const ENV_KEY_PATTERN = /^[A-Z][A-Z0-9_]{1,48}$/;

interface PersistedNonSecretSettings {
  localLlmPreset: LocalLlmPresetId;
  localLlmCustomUrl: string;
  localLlmModel: string;
  customPlainVars: Array<{
    key: string;
    value: string;
    updatedAt: string;
  }>;
}

interface SecretVaultEntry {
  value: string;
  updatedAt: string;
}

interface EncryptedVaultPayload {
  secrets: Record<string, SecretVaultEntry>;
  clearedKeys: string[];
}

interface EncryptedEnvelope {
  version: 1;
  alg: 'aes-256-gcm';
  salt: string;
  iv: string;
  tag: string;
  ciphertext: string;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Derives a 256-bit AES key from FOLIO_ENCRYPTION_KEY if set, otherwise creates/reads
 * a restricted 0600 machine-local key inside DATA_DIR so the encrypted vault persists
 * across sessions and container restarts without ever storing plaintext API keys.
 */
function getMasterPassphrase(): { passphrase: string; mode: 'env' | 'local-key' } {
  const envKey = process.env.FOLIO_ENCRYPTION_KEY?.trim();
  if (envKey) {
    return { passphrase: envKey, mode: 'env' };
  }
  ensureDataDir();
  if (fs.existsSync(LOCAL_KEY_FILE)) {
    const existing = fs.readFileSync(LOCAL_KEY_FILE, 'utf8').trim();
    if (existing.length >= 32) {
      return { passphrase: existing, mode: 'local-key' };
    }
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(LOCAL_KEY_FILE, generated, { encoding: 'utf8', mode: 0o600 });
  return { passphrase: generated, mode: 'local-key' };
}

function readEncryptedVault(): EncryptedVaultPayload {
  ensureDataDir();
  if (!fs.existsSync(VAULT_FILE)) {
    return { secrets: {}, clearedKeys: [] };
  }
  try {
    const raw = fs.readFileSync(VAULT_FILE, 'utf8');
    const envelope = JSON.parse(raw) as EncryptedEnvelope;
    if (
      envelope.version !== 1 ||
      envelope.alg !== 'aes-256-gcm' ||
      !envelope.salt ||
      !envelope.iv ||
      !envelope.tag ||
      !envelope.ciphertext
    ) {
      return { secrets: {}, clearedKeys: [] };
    }
    const { passphrase } = getMasterPassphrase();
    const key = crypto.scryptSync(
      passphrase,
      Buffer.from(envelope.salt, 'hex'),
      32
    );
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(envelope.tag, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');

    const parsed = JSON.parse(decrypted) as Partial<EncryptedVaultPayload>;
    return {
      secrets: parsed.secrets && typeof parsed.secrets === 'object' ? parsed.secrets : {},
      clearedKeys: Array.isArray(parsed.clearedKeys) ? parsed.clearedKeys : [],
    };
  } catch {
    // If master encryption key changed or vault is unreadable, start cleanly without leaking
    return { secrets: {}, clearedKeys: [] };
  }
}

function writeEncryptedVault(payload: EncryptedVaultPayload): void {
  ensureDataDir();
  const { passphrase } = getMasterPassphrase();
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(passphrase, salt, 32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  const envelope: EncryptedEnvelope = {
    version: 1,
    alg: 'aes-256-gcm',
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: ciphertext.toString('base64'),
  };

  const tmpFile = `${VAULT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(envelope, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpFile, VAULT_FILE);
}

function defaultPersisted(): PersistedNonSecretSettings {
  return {
    localLlmPreset: 'env',
    localLlmCustomUrl: '',
    localLlmModel: process.env.LOCAL_LLM_MODEL?.trim() || 'llama3.2',
    customPlainVars: [],
  };
}

function readPersistedSettings(): PersistedNonSecretSettings {
  ensureDataDir();
  if (!fs.existsSync(SETTINGS_FILE)) {
    return defaultPersisted();
  }
  try {
    const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedNonSecretSettings>;
    const preset: LocalLlmPresetId =
      parsed.localLlmPreset && parsed.localLlmPreset in LOCAL_LLM_PRESETS
        ? parsed.localLlmPreset
        : 'env';
    const customUrl =
      typeof parsed.localLlmCustomUrl === 'string'
        ? parsed.localLlmCustomUrl.trim()
        : '';
    const model =
      typeof parsed.localLlmModel === 'string' && parsed.localLlmModel.trim()
        ? parsed.localLlmModel.trim()
        : process.env.LOCAL_LLM_MODEL?.trim() || 'llama3.2';
    const customPlainVars = Array.isArray(parsed.customPlainVars)
      ? parsed.customPlainVars.filter(
          (v) =>
            v &&
            typeof v.key === 'string' &&
            typeof v.value === 'string' &&
            ENV_KEY_PATTERN.test(v.key) &&
            !SECRET_NAME_PATTERN.test(v.key)
        )
      : [];
    return {
      localLlmPreset: preset,
      localLlmCustomUrl: customUrl,
      localLlmModel: model,
      customPlainVars,
    };
  } catch {
    return defaultPersisted();
  }
}

function writePersistedSettings(data: PersistedNonSecretSettings): void {
  ensureDataDir();
  const tmpFile = `${SETTINGS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, SETTINGS_FILE);
}

export function isSecretKeyName(key: string): boolean {
  return SECRET_NAME_PATTERN.test(key);
}

export function getEffectiveSecret(key: ManagedSecretKey): string | undefined {
  const vault = readEncryptedVault();
  if (vault.clearedKeys.includes(key)) {
    return undefined;
  }
  const saved = vault.secrets[key];
  if (saved?.value) return saved.value;
  const fromEnv = process.env[key]?.trim();
  return fromEnv || undefined;
}

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  '169.254.170.2',
  'metadata.google.internal',
  'metadata.goog',
  'fd00:ec2::254',
  '[fd00:ec2::254]',
]);

export function validateAndNormalizeLocalLlmUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Custom Local LLM endpoint URL cannot be empty.');
  }
  if (trimmed.length > 300) {
    throw new Error('Endpoint URL is too long (max 300 characters).');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(
      'Enter a valid http:// or https:// endpoint URL (e.g. http://localhost:11434/v1).'
    );
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Local LLM endpoint must use http:// or https://.');
  }
  if (parsed.username || parsed.password) {
    throw new Error(
      'Do not embed credentials in the URL. Store tokens in the encrypted LOCAL_LLM_API_KEY field instead.'
    );
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    BLOCKED_METADATA_HOSTS.has(host) ||
    host.startsWith('169.254.')
  ) {
    throw new Error('This endpoint host is not permitted.');
  }
  parsed.search = '';
  parsed.hash = '';
  return parsed.toString().replace(/\/+$/, '');
}

export function getEffectiveLocalLlmBaseUrl(): string | null {
  const persisted = readPersistedSettings();
  const presetInfo = LOCAL_LLM_PRESETS[persisted.localLlmPreset];
  const candidate =
    persisted.localLlmPreset === 'env'
      ? process.env.LOCAL_LLM_BASE_URL?.trim() || ''
      : persisted.localLlmPreset === 'custom'
        ? persisted.localLlmCustomUrl || ''
        : presetInfo?.url || '';
  if (!candidate) return null;
  try {
    return validateAndNormalizeLocalLlmUrl(candidate);
  } catch {
    return null;
  }
}

export function getEffectiveLocalLlmModel(): string {
  const persisted = readPersistedSettings();
  return (
    persisted.localLlmModel ||
    process.env.LOCAL_LLM_MODEL?.trim() ||
    'llama3.2'
  );
}

export function setManagedSecret(key: string, value: string): void {
  if (!MANAGED_SECRET_KEYS.has(key as ManagedSecretKey)) {
    throw new Error(`Unsupported secret variable: ${key}`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error('Secret value cannot be empty.');
  }
  if (trimmed.length > 512) {
    throw new Error('Secret value exceeds maximum allowed length.');
  }
  const vault = readEncryptedVault();
  vault.clearedKeys = vault.clearedKeys.filter((k) => k !== key);
  vault.secrets[key] = {
    value: trimmed,
    updatedAt: new Date().toISOString(),
  };
  writeEncryptedVault(vault);
}

export function clearManagedSecret(key: string): void {
  if (!MANAGED_SECRET_KEYS.has(key as ManagedSecretKey)) {
    throw new Error(`Unsupported secret variable: ${key}`);
  }
  const vault = readEncryptedVault();
  delete vault.secrets[key];
  if (!vault.clearedKeys.includes(key)) {
    vault.clearedKeys.push(key);
  }
  writeEncryptedVault(vault);
}

export function updateRuntimeConfig(patch: {
  localLlmPreset?: LocalLlmPresetId;
  localLlmCustomUrl?: string;
  localLlmModel?: string;
}): void {
  const current = readPersistedSettings();
  const nextPreset: LocalLlmPresetId =
    patch.localLlmPreset && patch.localLlmPreset in LOCAL_LLM_PRESETS
      ? patch.localLlmPreset
      : current.localLlmPreset;

  let nextCustomUrl = current.localLlmCustomUrl;
  if (typeof patch.localLlmCustomUrl === 'string') {
    const rawUrl = patch.localLlmCustomUrl.trim();
    if (nextPreset === 'custom') {
      nextCustomUrl = validateAndNormalizeLocalLlmUrl(rawUrl);
    } else if (rawUrl) {
      nextCustomUrl = validateAndNormalizeLocalLlmUrl(rawUrl);
    } else {
      nextCustomUrl = '';
    }
  } else if (nextPreset === 'custom') {
    nextCustomUrl = validateAndNormalizeLocalLlmUrl(current.localLlmCustomUrl);
  }

  const nextModel =
    typeof patch.localLlmModel === 'string' && patch.localLlmModel.trim()
      ? patch.localLlmModel.trim().slice(0, 120)
      : current.localLlmModel;

  writePersistedSettings({
    ...current,
    localLlmPreset: nextPreset,
    localLlmCustomUrl: nextCustomUrl,
    localLlmModel: nextModel,
  });
}

export function upsertCustomEnvVar(params: {
  key: string;
  value: string;
  isSecret: boolean;
}): void {
  const key = params.key.trim().toUpperCase();
  if (!ENV_KEY_PATTERN.test(key)) {
    throw new Error(
      'Variable name must be UPPER_SNAKE_CASE (2–49 letters, digits, or underscores, starting with a letter).'
    );
  }
  if (RESERVED_OR_BLOCKED_KEYS.has(key)) {
    throw new Error(
      `${key} is a reserved system or provider variable and cannot be added as a custom variable.`
    );
  }

  const trimmedValue = params.value.trim();
  if (!trimmedValue) {
    throw new Error('Environment variable value cannot be empty.');
  }
  if (trimmedValue.length > 512) {
    throw new Error('Value exceeds maximum length (512 characters).');
  }

  const treatAsSecret = params.isSecret || isSecretKeyName(key);
  const now = new Date().toISOString();
  const persisted = readPersistedSettings();
  const vault = readEncryptedVault();

  if (treatAsSecret) {
    const remainingPlain = persisted.customPlainVars.filter(
      (v) => v.key !== key
    );
    if (remainingPlain.length !== persisted.customPlainVars.length) {
      writePersistedSettings({ ...persisted, customPlainVars: remainingPlain });
    }
    vault.secrets[`custom:${key}`] = { value: trimmedValue, updatedAt: now };
    writeEncryptedVault(vault);
  } else {
    if (`custom:${key}` in vault.secrets) {
      delete vault.secrets[`custom:${key}`];
      writeEncryptedVault(vault);
    }
    const filtered = persisted.customPlainVars.filter((v) => v.key !== key);
    writePersistedSettings({
      ...persisted,
      customPlainVars: [
        ...filtered,
        { key, value: trimmedValue, updatedAt: now },
      ].sort((a, b) => a.key.localeCompare(b.key)),
    });
  }
}

export function deleteCustomEnvVar(rawKey: string): void {
  const key = rawKey.trim().toUpperCase();
  const vault = readEncryptedVault();
  if (`custom:${key}` in vault.secrets) {
    delete vault.secrets[`custom:${key}`];
    writeEncryptedVault(vault);
  }
  const persisted = readPersistedSettings();
  const filtered = persisted.customPlainVars.filter((v) => v.key !== key);
  if (filtered.length !== persisted.customPlainVars.length) {
    writePersistedSettings({ ...persisted, customPlainVars: filtered });
  }
}

function buildSecretStatus(
  vault: EncryptedVaultPayload,
  key: ManagedSecretKey,
  label: string,
  description: string
): SecretVarStatus {
  if (vault.clearedKeys.includes(key)) {
    return {
      key,
      label,
      description,
      configured: false,
      source: 'unset',
      editable: true,
    };
  }
  const saved = vault.secrets[key];
  if (saved?.value) {
    return {
      key,
      label,
      description,
      configured: true,
      source: 'vault',
      updatedAt: saved.updatedAt,
      editable: true,
    };
  }
  const hasEnv = Boolean(process.env[key]?.trim());
  return {
    key,
    label,
    description,
    configured: hasEnv,
    source: hasEnv ? 'env' : 'unset',
    editable: true,
  };
}

export function getPublicSettingsSnapshot(): SettingsSnapshot {
  const persisted = readPersistedSettings();
  const vault = readEncryptedVault();
  const keyMeta = getMasterPassphrase();
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
  );

  const secrets: SecretVarStatus[] = [
    {
      key: 'GEMINI_API_KEY',
      label: 'Gemini API Key',
      description:
        'Managed externally by your host environment (Settings > Secrets or Docker .env). Never readable or editable from the browser.',
      configured: geminiConfigured,
      source: geminiConfigured ? 'env' : 'unset',
      editable: false,
    },
    buildSecretStatus(
      vault,
      'OPENAI_API_KEY',
      'OpenAI API Key',
      'Encrypted with AES-256-GCM at rest and persisted across restarts. Write-only once set.'
    ),
    buildSecretStatus(
      vault,
      'XAI_API_KEY',
      'Grok (xAI) API Key',
      'Encrypted with AES-256-GCM at rest and persisted across restarts. Write-only once set.'
    ),
    buildSecretStatus(
      vault,
      'LOCAL_LLM_API_KEY',
      'Local LLM Bearer Token',
      'Optional token for secured Ollama, vLLM, or OpenAI-compatible endpoints. Encrypted & write-only.'
    ),
  ];

  const customVars: CustomEnvVarSnapshot[] = [];

  for (const [storageKey, entry] of Object.entries(vault.secrets)) {
    if (!storageKey.startsWith('custom:')) continue;
    const envName = storageKey.slice('custom:'.length);
    customVars.push({
      key: envName,
      isSecret: true,
      configured: true,
      updatedAt: entry.updatedAt,
    });
  }

  for (const entry of persisted.customPlainVars) {
    customVars.push({
      key: entry.key,
      isSecret: false,
      configured: true,
      value: entry.value,
      updatedAt: entry.updatedAt,
    });
  }

  customVars.sort((a, b) => a.key.localeCompare(b.key));

  return {
    secrets,
    vaultEncryptionMode: keyMeta.mode,
    runtime: {
      localLlmPreset: persisted.localLlmPreset,
      localLlmCustomUrl: persisted.localLlmCustomUrl,
      localLlmModel: persisted.localLlmModel,
      effectiveLocalLlmUrl:
        getEffectiveLocalLlmBaseUrl() || 'Not configured',
      presets: (Object.keys(LOCAL_LLM_PRESETS) as LocalLlmPresetId[]).map(
        (id) => ({
          id,
          label: LOCAL_LLM_PRESETS[id].label,
          url:
            id === 'custom'
              ? persisted.localLlmCustomUrl
              : LOCAL_LLM_PRESETS[id].url ||
                process.env.LOCAL_LLM_BASE_URL ||
                '',
          description: LOCAL_LLM_PRESETS[id].description,
        })
      ),
      dataDir: process.env.DATA_DIR || './data',
      port: String(process.env.PORT || 3000),
      nodeEnv: process.env.NODE_ENV || 'development',
    },
    customVars,
  };
}

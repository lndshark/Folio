import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import type { AuthUser, UserRole } from '../src/types/studio';

const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || './data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

interface StoredUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionRecord {
  token: string;
  userId: string;
  expiresAt: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionToken?: string;
}

const activeSessions = new Map<string, SessionRecord>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPassword(password: string, saltHex?: string): {
  salt: string;
  hash: string;
} {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return { salt, hash: derived.toString('hex') };
}

function verifyPassword(
  password: string,
  saltHex: string,
  expectedHashHex: string
): boolean {
  const { hash } = hashPassword(password, saltHex);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function readUsers(): StoredUserRecord[] {
  ensureDataDir();
  if (!fs.existsSync(USERS_FILE)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUserRecord[]): void {
  ensureDataDir();
  const tmpFile = `${USERS_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(users, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  fs.renameSync(tmpFile, USERS_FILE);
}

function toPublicUser(record: StoredUserRecord): AuthUser {
  return {
    id: record.id,
    username: record.username,
    displayName: record.displayName,
    role: record.role,
    createdAt: record.createdAt,
  };
}

function getEnvAdminConfig(): { username: string; password: string } | null {
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
  return { username, password };
}

function createSession(userId: string): string {
  // Prune expired sessions periodically
  const now = Date.now();
  for (const [tok, sess] of activeSessions.entries()) {
    if (sess.expiresAt <= now) {
      activeSessions.delete(tok);
    }
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    token,
    userId,
    expiresAt: now + SESSION_TTL_MS,
  });
  return token;
}

export function isSetupRequired(): boolean {
  if (getEnvAdminConfig()) return false;
  return readUsers().length === 0;
}

export function bootstrapAdminUser(params: {
  username: string;
  displayName: string;
  password: string;
}): { user: AuthUser; token: string } {
  if (!isSetupRequired()) {
    throw new Error('Admin account has already been configured.');
  }

  const username = params.username.trim().toLowerCase();
  const displayName = params.displayName.trim() || username;
  const password = params.password;

  if (!USERNAME_PATTERN.test(username)) {
    throw new Error(
      'Username must be 3–32 characters (letters, numbers, dots, hyphens, underscores).'
    );
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const { salt, hash } = hashPassword(password);
  const record: StoredUserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    username,
    displayName,
    role: 'admin',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };

  writeUsers([record]);
  const token = createSession(record.id);
  return { user: toPublicUser(record), token };
}

export function loginUser(params: {
  username: string;
  password: string;
}): { user: AuthUser; token: string } {
  const username = params.username.trim().toLowerCase();
  const password = params.password;

  if (!username || typeof password !== 'string' || !password) {
    throw new Error('Username and password are required.');
  }

  const users = readUsers();
  const envAdmin = getEnvAdminConfig();

  // Configured ADMIN_PASSWORD always overrides or provisions the env admin cleanly
  if (envAdmin && username === envAdmin.username) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envAdmin.password, 'utf8');
    const envMatch = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (envMatch) {
      let existing = users.find((u) => u.username === envAdmin.username);
      if (!existing) {
        const { salt, hash } = hashPassword(envAdmin.password);
        existing = {
          id: `usr_${crypto.randomBytes(8).toString('hex')}`,
          username: envAdmin.username,
          displayName: 'Administrator',
          role: 'admin',
          passwordSalt: salt,
          passwordHash: hash,
          createdAt: new Date().toISOString(),
        };
        writeUsers([existing, ...users]);
      } else if (existing.role !== 'admin') {
        existing.role = 'admin';
        writeUsers(users);
      }
      const token = createSession(existing.id);
      return { user: toPublicUser(existing), token };
    }
  }

  const found = users.find((u) => u.username === username);
  if (
    !found ||
    !verifyPassword(password, found.passwordSalt, found.passwordHash)
  ) {
    throw new Error('Invalid username or password.');
  }

  const token = createSession(found.id);
  return { user: toPublicUser(found), token };
}

export function logoutSession(token?: string): void {
  if (token) {
    activeSessions.delete(token);
  }
}

export function resolveUserFromToken(token?: string): AuthUser | null {
  if (!token) return null;
  const sess = activeSessions.get(token);
  if (!sess) return null;
  if (sess.expiresAt <= Date.now()) {
    activeSessions.delete(token);
    return null;
  }
  const users = readUsers();
  const found = users.find((u) => u.id === sess.userId);
  if (!found) {
    activeSessions.delete(token);
    return null;
  }
  return toPublicUser(found);
}

export function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return undefined;
  const match = header.match(/^Bearer\s+([A-Za-z0-9._-]+)$/);
  return match?.[1];
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  const user = resolveUserFromToken(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    next();
  });
}

export function listUsers(): AuthUser[] {
  return readUsers().map(toPublicUser);
}

export function createManagedUser(params: {
  username: string;
  displayName: string;
  role: UserRole;
  password: string;
}): AuthUser {
  const username = params.username.trim().toLowerCase();
  const displayName = params.displayName.trim() || username;
  const role: UserRole = params.role === 'admin' ? 'admin' : 'writer';

  if (!USERNAME_PATTERN.test(username)) {
    throw new Error(
      'Username must be 3–32 characters (letters, numbers, dots, hyphens, underscores).'
    );
  }
  if (typeof params.password !== 'string' || params.password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const users = readUsers();
  if (users.some((u) => u.username === username)) {
    throw new Error(`Username "${username}" already exists.`);
  }

  const { salt, hash } = hashPassword(params.password);
  const record: StoredUserRecord = {
    id: `usr_${crypto.randomBytes(8).toString('hex')}`,
    username,
    displayName,
    role,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };

  writeUsers([...users, record]);
  return toPublicUser(record);
}

export function updateManagedUser(
  targetId: string,
  actingUserId: string,
  patch: {
    displayName?: string;
    role?: UserRole;
    newPassword?: string;
  }
): AuthUser {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === targetId);
  if (idx === -1) {
    throw new Error('User not found.');
  }

  const target = { ...users[idx] };

  if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
    target.displayName = patch.displayName.trim().slice(0, 64);
  }

  if (patch.role && (patch.role === 'admin' || patch.role === 'writer')) {
    if (target.role === 'admin' && patch.role !== 'admin') {
      const adminCount = users.filter((u) => u.role === 'admin').length;
      if (adminCount <= 1) {
        throw new Error('Cannot demote the only remaining administrator.');
      }
      if (target.id === actingUserId) {
        throw new Error('You cannot remove your own administrator role.');
      }
    }
    target.role = patch.role;
  }

  if (typeof patch.newPassword === 'string' && patch.newPassword.length > 0) {
    if (patch.newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long.');
    }
    const { salt, hash } = hashPassword(patch.newPassword);
    target.passwordSalt = salt;
    target.passwordHash = hash;
  }

  users[idx] = target;
  writeUsers(users);
  return toPublicUser(target);
}

export function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): void {
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx === -1) {
    throw new Error('Account not found.');
  }
  const user = users[idx];
  if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
    throw new Error('Current password is incorrect.');
  }
  const { salt, hash } = hashPassword(newPassword);
  users[idx] = { ...user, passwordSalt: salt, passwordHash: hash };
  writeUsers(users);
}

export function deleteManagedUser(targetId: string, actingUserId: string): void {
  if (targetId === actingUserId) {
    throw new Error('You cannot delete your own active account.');
  }
  const users = readUsers();
  const target = users.find((u) => u.id === targetId);
  if (!target) {
    throw new Error('User not found.');
  }
  if (target.role === 'admin') {
    const adminCount = users.filter((u) => u.role === 'admin').length;
    if (adminCount <= 1) {
      throw new Error('Cannot delete the only remaining administrator.');
    }
  }
  const remaining = users.filter((u) => u.id !== targetId);
  writeUsers(remaining);

  // Revoke any active sessions belonging to the deleted user
  for (const [tok, sess] of activeSessions.entries()) {
    if (sess.userId === targetId) {
      activeSessions.delete(tok);
    }
  }
}

import fs from 'fs';
import path from 'path';
import { MEDIA_ROOT } from './mediaStore.ts';

const WORKSPACE_FILE = path.resolve(MEDIA_ROOT, 'workspace-state.json');
const OAUTH_STORE_FILE = path.resolve(MEDIA_ROOT, '.oauth-tokens.json');

export interface OAuthTokenRecord {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  scope?: string;
  accountName?: string;
  accountId?: string;
  channels?: Array<{ id: string; title: string; thumbnailUrl?: string }>;
  updatedAt: string;
}

export interface ServerOAuthStore {
  youtube?: OAuthTokenRecord;
  tiktok?: OAuthTokenRecord;
}

function ensureRoot(): void {
  fs.mkdirSync(MEDIA_ROOT, { recursive: true });
}

export function readServerWorkspaceState(): Record<string, unknown> | null {
  try {
    ensureRoot();
    if (!fs.existsSync(WORKSPACE_FILE)) {
      return null;
    }
    const raw = fs.readFileSync(WORKSPACE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function writeServerWorkspaceState(state: Record<string, unknown>): void {
  ensureRoot();
  const tmpFile = `${WORKSPACE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, WORKSPACE_FILE);
}

export function readOAuthStore(): ServerOAuthStore {
  try {
    ensureRoot();
    if (!fs.existsSync(OAUTH_STORE_FILE)) return {};
    const raw = fs.readFileSync(OAUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ServerOAuthStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeOAuthStore(next: ServerOAuthStore): void {
  ensureRoot();
  const tmpFile = `${OAUTH_STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, OAUTH_STORE_FILE);
}

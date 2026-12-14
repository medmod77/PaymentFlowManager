import { PurchaseRequest, MeetingMinutes, CashRequisition, FactorySettings, AppUser, AuditLogEntry } from '../types';
import { defaultPriorityConfig } from './priorityScorer';
import { defaultHistoricalRecords } from './smaStockoutCalculator';
import { getCurrentPersianDate } from './persianDate';

/**
 * Central data layer.
 *
 * The application server (server/server.cjs) owns the database. This module keeps an
 * in-memory cache that is hydrated once at start-up and refreshed by polling, so every
 * workstation on the local network sees the same records.
 */

const API_BASE = '/api';
const POLL_INTERVAL_MS = 5000;

export const DEFAULT_SIGNATURE_MANAGER =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="60" viewBox="0 0 160 60"><path d="M12,42 Q45,8 75,36 T135,22 Q152,48 118,44 M55,30 Q90,5 125,32" stroke="%231e3a8a" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>';

export const DEFAULT_SIGNATURE_FINANCE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="60" viewBox="0 0 160 60"><path d="M18,34 Q58,12 88,38 T142,26 M30,45 Q70,25 120,40" stroke="%23047857" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';

export const DEFAULT_SIGNATURE_WAREHOUSE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="60" viewBox="0 0 160 60"><path d="M14,38 Q42,10 70,34 T128,24 M40,22 Q65,48 105,32" stroke="%23b45309" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';

export const defaultUsers: AppUser[] = [
  {
    id: 'user-admin',
    name: 'مدیر سیستم',
    username: 'admin',
    role: 'FINANCE',
    title: 'مدیر سیستم',
    department: 'اداری و خدمات',
    avatarBg: 'bg-emerald-600',
    permissions: {
      canRegisterPurchase: true,
      canFinanceComplete: true,
      canManagerApprove: true,
      canCashRequisition: true,
      canMeetingMinutes: true,
      canAccessAnalytics: true,
      canAccessSettings: true,
    },
    notes: 'کاربر مدیر پیش‌فرض سامانه',
  },
];

export const defaultSettings: FactorySettings = {
  factoryName: 'کارخانه',
  location: '',
  managerName: '',
  managerTitle: 'مدیر مجتمع و کارخانه',
  managerSignatureUrl: DEFAULT_SIGNATURE_MANAGER,
  financeManagerName: '',
  financeManagerTitle: 'مدیر مالی و اداری کارخانه',
  financeManagerSignatureUrl: DEFAULT_SIGNATURE_FINANCE,
  warehouseManagerName: '',
  warehouseManagerTitle: 'سرپرست انبار مرکزی',
  warehouseManagerSignatureUrl: DEFAULT_SIGNATURE_WAREHOUSE,
  pettyCashTotalBudgetTomans: 0,
  monthlyDepartmentsBudget: {},
  priorityConfig: defaultPriorityConfig,
  // Seeded with the starting item list; the manager edits them in Settings › انبار.
  warehouseStockRecords: defaultHistoricalRecords,
  users: defaultUsers,
};

/* ------------------------------ in-memory cache --------------------------- */

type CollectionName = 'requests' | 'meetings' | 'cashRequisitions' | 'settings' | 'auditLogs';

const cache: {
  requests: PurchaseRequest[];
  meetings: MeetingMinutes[];
  cashRequisitions: CashRequisition[];
  settings: FactorySettings;
  auditLogs: AuditLogEntry[];
} = {
  requests: [],
  meetings: [],
  cashRequisitions: [],
  settings: defaultSettings,
  auditLogs: [],
};

const revisions: Record<CollectionName, number> = {
  requests: 0,
  meetings: 0,
  cashRequisitions: 0,
  settings: 0,
  auditLogs: 0,
};

let usersCache: AppUser[] = [...defaultUsers];
let usersRevision = -1;
let ready = false;

/* ------------------------------- change events ---------------------------- */

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeToData(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(): void {
  listeners.forEach((l) => {
    try {
      l();
    } catch {
      /* a broken subscriber must not stop the others */
    }
  });
}

export function isDataReady(): boolean {
  return ready;
}

export function getCachedUsers(): AppUser[] {
  return usersCache;
}

/* --------------------------------- transport ------------------------------ */

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(API_BASE + path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

async function apiSend<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const message = (data && (data.error as string)) || `درخواست ناموفق بود (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

/* --------------------------------- bootstrap ------------------------------ */

export async function bootstrap(): Promise<void> {
  const data = await apiGet<any>('/bootstrap');
  applyServerSnapshot(data);
  ready = true;
  emit();
}

/**
 * Restored backups and hand-edited records can arrive without the nested objects the UI
 * reads unconditionally. Filling them in here keeps every consumer simple.
 */
function normalizeRequests(value: unknown): PurchaseRequest[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw) => {
    const req = raw as PurchaseRequest;
    return {
      ...req,
      status: req.status || 'SUBMITTED_BY_WAREHOUSE',
      managerApproval: req.managerApproval || { approved: false },
      financeDetails: req.financeDetails || { completed: false },
    };
  });
}

function applyServerSnapshot(data: any): void {
  if (Array.isArray(data.requests)) cache.requests = normalizeRequests(data.requests);
  if (Array.isArray(data.meetings)) cache.meetings = data.meetings;
  if (Array.isArray(data.cashRequisitions)) cache.cashRequisitions = data.cashRequisitions;
  if (Array.isArray(data.auditLogs)) cache.auditLogs = data.auditLogs;
  if (data.settings && typeof data.settings === 'object') {
    cache.settings = { ...defaultSettings, ...data.settings };
  }
  if (Array.isArray(data.users) && data.users.length > 0) usersCache = data.users;
  if (typeof data.usersRevision === 'number') usersRevision = data.usersRevision;
  cache.settings = { ...cache.settings, users: usersCache };

  for (const name of Object.keys(revisions) as CollectionName[]) {
    const key = name + 'Revision';
    if (typeof data[key] === 'number') revisions[name] = data[key];
  }
}

/** Re-fetch anything changed on another workstation and push it into the React tree. */
async function poll(): Promise<void> {
  if (document.hidden) return;
  try {
    const data = await apiGet<any>('/bootstrap');
    let changed = false;
    for (const name of Object.keys(revisions) as CollectionName[]) {
      const key = name + 'Revision';
      if (typeof data[key] === 'number' && data[key] !== revisions[name]) {
        changed = true;
        break;
      }
    }
    if (!changed && typeof data.usersRevision === 'number' && data.usersRevision !== usersRevision) {
      changed = true;
    }
    if (!changed) return;
    applyServerSnapshot(data);
    emit();
  } catch {
    /* server briefly unavailable - keep local state and retry next tick */
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

export function startSyncLoop(): () => void {
  if (pollTimer === null) {
    pollTimer = setInterval(poll, POLL_INTERVAL_MS);
  }
  return () => {
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };
}

/* --------------------------------- writers -------------------------------- */

function pushCollection(name: CollectionName, value: unknown): void {
  apiSend<any>('PUT', '/data/' + name, { value })
    .then((res) => {
      if (typeof res?.revision === 'number') revisions[name] = res.revision;
    })
    .catch((err) => console.error('[pfm] failed to save ' + name, err));
}

export function saveRequests(requests: PurchaseRequest[]): void {
  cache.requests = requests;
  pushCollection('requests', requests);
}

export function saveMeetings(meetings: MeetingMinutes[]): void {
  cache.meetings = meetings;
  pushCollection('meetings', meetings);
}

export function saveCashRequisitions(reqs: CashRequisition[]): void {
  cache.cashRequisitions = reqs;
  pushCollection('cashRequisitions', reqs);
}

export function saveSettings(settings: FactorySettings): void {
  cache.settings = settings;
  // Accounts live in their own server table, not inside the settings document.
  const { users: _users, ...document } = settings as FactorySettings & { users?: AppUser[] };
  pushCollection('settings', document);
}

export function saveAuditLogs(logs: AuditLogEntry[]): void {
  const trimmed = logs.slice(0, 300);
  cache.auditLogs = trimmed;
  pushCollection('auditLogs', trimmed);
}

/* --------------------------------- readers -------------------------------- */

export function getStoredRequests(): PurchaseRequest[] {
  return cache.requests;
}

export function getStoredMeetings(): MeetingMinutes[] {
  return cache.meetings;
}

export function getStoredCashRequisitions(): CashRequisition[] {
  return cache.cashRequisitions;
}

export function getStoredSettings(): FactorySettings {
  return cache.settings;
}

export const AUDIT_LOGS_STORAGE_KEY = 'pfm-audit-logs';

export function getStoredAuditLogs(): AuditLogEntry[] {
  return cache.auditLogs;
}

export function logAuditEvent(
  entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'persianDate'>
): AuditLogEntry {
  const currentLogs = getStoredAuditLogs();
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const newEntry: AuditLogEntry = {
    ...entry,
    id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    timestamp: now.toISOString(),
    persianDate: `${getCurrentPersianDate()} - ${timeStr}`,
  };
  saveAuditLogs([newEntry, ...currentLogs]);
  return newEntry;
}

export function clearAuditLogs(): void {
  saveAuditLogs([]);
}

/* --------------------------------- accounts ------------------------------- */

export async function authenticate(username: string, password: string): Promise<AppUser> {
  const res = await apiSend<{ user: AppUser }>('POST', '/login', { username, password });
  return res.user;
}

export async function createUser(user: AppUser & { password?: string }): Promise<AppUser> {
  const res = await apiSend<{ user: AppUser }>('POST', '/users', user);
  usersCache = [...usersCache, res.user];
  return res.user;
}

export async function updateUser(
  id: string,
  patch: Partial<AppUser> & { password?: string }
): Promise<AppUser> {
  const res = await apiSend<{ user: AppUser }>('PUT', '/users/' + encodeURIComponent(id), patch);
  usersCache = usersCache.map((u) => (u.id === id ? res.user : u));
  return res.user;
}

export async function deleteUser(id: string): Promise<void> {
  await apiSend('DELETE', '/users/' + encodeURIComponent(id));
  usersCache = usersCache.filter((u) => u.id !== id);
}

export async function refreshUsers(): Promise<AppUser[]> {
  const res = await apiGet<{ users: AppUser[] }>('/users');
  usersCache = res.users;
  return usersCache;
}

/* --------------------------------- backup --------------------------------- */

export function exportSystemBackup(): string {
  const backup = {
    version: '3.0',
    factoryName: cache.settings?.factoryName || 'کارخانه',
    exportedAt: new Date().toISOString(),
    requests: cache.requests,
    meetings: cache.meetings,
    cashRequisitions: cache.cashRequisitions,
    settings: cache.settings,
    auditLogs: cache.auditLogs,
  };
  return JSON.stringify(backup, null, 2);
}

export function importSystemBackup(jsonString: string): boolean {
  try {
    const data = JSON.parse(jsonString);
    if (data.requests) saveRequests(data.requests);
    if (data.meetings) saveMeetings(data.meetings);
    if (data.cashRequisitions) saveCashRequisitions(data.cashRequisitions);
    if (data.settings) saveSettings(data.settings);
    if (data.auditLogs) saveAuditLogs(data.auditLogs);
    return true;
  } catch (e) {
    console.error('Backup import error:', e);
    return false;
  }
}

export function resetToDemoData() {
  saveRequests([]);
  saveMeetings([]);
  saveCashRequisitions([]);
  saveAuditLogs([]);
  return {
    requests: [] as PurchaseRequest[],
    meetings: [] as MeetingMinutes[],
    cashRequisitions: [] as CashRequisition[],
    settings: cache.settings,
    auditLogs: [] as AuditLogEntry[],
  };
}

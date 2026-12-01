import type { HardwareRecoveryState, KennyState, NavGoal, SavedMap, Waypoint } from '../types';
import {
  buildOfflineGoal,
  createOfflineWaypoint,
  deleteOfflineWaypoint,
  loadCachedMap,
  loadCachedState,
  saveCachedMap,
  saveCachedState,
  updateOfflineUserPose,
} from './offlineStore';

const REQUEST_TIMEOUT_MS = 12000;
const LAN_PROBE_TIMEOUT_MS = 2200;
const CLOUD_HEALTH_TIMEOUT_MS = 4000;
const DEFAULT_API_BASE = 'https://kenny-new-api.onrender.com/api';
const DEFAULT_LAN_API_BASE = 'http://kenny.local:3001/api';

const DEFAULT_LAN_CANDIDATES = [
  'http://kenny.local:3001/api',
  'http://raspberrypi.local:3001/api',
  'http://192.168.4.1:3001/api',
  'http://10.42.0.1:3001/api',
  'http://192.168.43.1:3001/api',
  'http://172.20.10.2:3001/api',
];

export type ConnectionPreference = 'auto' | 'lan' | 'cloud';
export type ActiveConnectionMode = 'cloud' | 'lan' | 'offline';

let activeConnectionMode: ActiveConnectionMode = 'offline';
let activeLanBase: string | null = null;

export function normalizeLanApiUrl(raw: string): string {
  let cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (!/^https?:\/\//i.test(cleaned)) {
    cleaned = `http://${cleaned}`;
  }
  try {
    const u = new URL(cleaned);
    if (!u.port && !cleaned.endsWith('/api')) {
      u.port = '3001';
    }
    const path = u.pathname.replace(/\/+$/, '');
    if (!path || path === '/') {
      u.pathname = '/api';
    }
    return u.toString().replace(/\/+$/, '');
  } catch {
    return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
  }
}

export function getApiBase(): string {
  const custom = localStorage.getItem('kenny_api_base');
  if (custom && custom.trim()) {
    return custom.trim().replace(/\/+$/, '');
  }
  return DEFAULT_API_BASE;
}

export function setApiBase(url: string) {
  const cleaned = url.trim().replace(/\/+$/, '');
  if (!cleaned || cleaned === DEFAULT_API_BASE) {
    localStorage.removeItem('kenny_api_base');
  } else {
    localStorage.setItem('kenny_api_base', cleaned);
  }
}

export function getLanApiBase(): string {
  const custom = localStorage.getItem('kenny_lan_api_base');
  if (custom && custom.trim()) {
    return normalizeLanApiUrl(custom);
  }
  return DEFAULT_LAN_API_BASE;
}

export function setLanApiBase(url: string) {
  const cleaned = normalizeLanApiUrl(url);
  if (!cleaned || cleaned === DEFAULT_LAN_API_BASE) {
    localStorage.removeItem('kenny_lan_api_base');
  } else {
    localStorage.setItem('kenny_lan_api_base', cleaned);
  }
  activeLanBase = cleaned || DEFAULT_LAN_API_BASE;
}

export function getConnectionPreference(): ConnectionPreference {
  const pref = localStorage.getItem('kenny_connection_pref');
  if (pref === 'lan' || pref === 'cloud' || pref === 'auto') return pref;
  return 'auto';
}

export function setConnectionPreference(pref: ConnectionPreference) {
  localStorage.setItem('kenny_connection_pref', pref);
  if (pref === 'lan') {
    activeConnectionMode = 'lan';
    activeLanBase = getLanApiBase();
  } else if (pref === 'cloud') {
    activeConnectionMode = 'cloud';
  }
}

export function getActiveConnectionMode(): ActiveConnectionMode {
  return activeConnectionMode;
}

export function getActiveApiBase(): string {
  const pref = getConnectionPreference();
  if (pref === 'lan') return activeLanBase || getLanApiBase();
  if (pref === 'cloud') return getApiBase();
  if (activeConnectionMode === 'lan') return activeLanBase || getLanApiBase();
  return getApiBase();
}

export function rememberLanUrls(urls?: string[]) {
  if (!Array.isArray(urls) || urls.length === 0) return;
  const cleaned = urls.map((u) => normalizeLanApiUrl(u)).filter(Boolean);
  if (cleaned.length === 0) return;
  try {
    localStorage.setItem('kenny_known_lan_urls', JSON.stringify(cleaned.slice(0, 8)));
  } catch {
    // ignore storage errors
  }
}

function getLanCandidateUrls(): string[] {
  const list: string[] = [];
  const add = (u?: string | null) => {
    if (!u) return;
    const norm = normalizeLanApiUrl(u);
    if (norm && !list.includes(norm)) list.push(norm);
  };
  add(activeLanBase);
  add(getLanApiBase());
  try {
    const raw = localStorage.getItem('kenny_known_lan_urls');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) parsed.forEach((u) => add(String(u)));
    }
  } catch {
    // ignore
  }
  DEFAULT_LAN_CANDIDATES.forEach((u) => add(u));
  return list;
}

export function getApiToken(): string {
  return (localStorage.getItem('kenny_api_token') || '').trim();
}

export function setApiToken(token: string) {
  const cleaned = token.trim();
  if (!cleaned) {
    localStorage.removeItem('kenny_api_token');
  } else {
    localStorage.setItem('kenny_api_token', cleaned);
  }
}

export function getDeviceId(): string {
  let id = localStorage.getItem('kenny_device_id');
  if (!id) {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    id = `Mobile-${suffix}`;
    localStorage.setItem('kenny_device_id', id);
  }
  return id;
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const token = getApiToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchWithTimeout(
  input: string,
  init?: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = buildAuthHeaders(init?.headers as Record<string, string> | undefined);
    return await fetch(input, { ...init, headers, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchApi(
  path: string,
  init?: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const primary = getActiveApiBase();
  try {
    const res = await fetchWithTimeout(`${primary}${path}`, init, timeoutMs);
    if (res.ok) return res;
    throw new Error(`HTTP ${res.status}`);
  } catch (err) {
    // In Auto mode, if Cloud fails (e.g. internet dropped), immediately try LAN fallback
    if (getConnectionPreference() === 'auto' && primary === getApiBase()) {
      const lanFound = await scanLanForKenny();
      if (lanFound) {
        return fetchWithTimeout(`${lanFound}${path}`, init, Math.min(timeoutMs, 5000));
      }
    }
    throw err;
  }
}

export interface KennyHealthStatus {
  apiReachable: boolean;
  robotConnected: boolean;
  robotLastSeenAt: string | null;
  connectionMode: ActiveConnectionMode;
  activeUrl: string | null;
}

async function probeEndpointHealth(
  baseUrl: string,
  timeoutMs: number
): Promise<{
  ok: boolean;
  robotConnected: boolean;
  robotLastSeenAt: string | null;
  lanUrls?: string[];
} | null> {
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/health?t=${Date.now()}`,
      { cache: 'no-store' },
      timeoutMs
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      robotConnected?: boolean;
      robotLastSeenAt?: string | null;
      lanUrls?: string[];
    };
    if (Array.isArray(data.lanUrls)) {
      rememberLanUrls(data.lanUrls);
    }
    return {
      ok: Boolean(data.ok ?? true),
      robotConnected: Boolean(data.robotConnected),
      robotLastSeenAt: data.robotLastSeenAt ?? null,
      lanUrls: data.lanUrls,
    };
  } catch {
    return null;
  }
}

export async function scanLanForKenny(extraUrl?: string): Promise<string | null> {
  const candidates = getLanCandidateUrls();
  if (extraUrl) {
    const norm = normalizeLanApiUrl(extraUrl);
    if (norm && !candidates.includes(norm)) candidates.unshift(norm);
  }
  const results = await Promise.all(
    candidates.map(async (url) => {
      const h = await probeEndpointHealth(url, LAN_PROBE_TIMEOUT_MS);
      return h && h.ok ? url : null;
    })
  );
  const found = results.find((u): u is string => Boolean(u)) ?? null;
  if (found) {
    activeLanBase = found;
    activeConnectionMode = 'lan';
    setLanApiBase(found);
  }
  return found;
}

export async function fetchHealth(): Promise<KennyHealthStatus> {
  const pref = getConnectionPreference();

  if (pref === 'lan') {
    const lanUrl = activeLanBase || getLanApiBase();
    const h = await probeEndpointHealth(lanUrl, LAN_PROBE_TIMEOUT_MS);
    if (h && h.ok) {
      activeLanBase = lanUrl;
      activeConnectionMode = 'lan';
      return {
        apiReachable: true,
        robotConnected: h.robotConnected,
        robotLastSeenAt: h.robotLastSeenAt,
        connectionMode: 'lan',
        activeUrl: lanUrl,
      };
    }
    const scanned = await scanLanForKenny();
    if (scanned) {
      return {
        apiReachable: true,
        robotConnected: true,
        robotLastSeenAt: new Date().toISOString(),
        connectionMode: 'lan',
        activeUrl: scanned,
      };
    }
    activeConnectionMode = 'offline';
    return {
      apiReachable: false,
      robotConnected: false,
      robotLastSeenAt: null,
      connectionMode: 'offline',
      activeUrl: null,
    };
  }

  if (pref === 'cloud') {
    const cloudUrl = getApiBase();
    const h = await probeEndpointHealth(cloudUrl, CLOUD_HEALTH_TIMEOUT_MS);
    if (h && h.ok) {
      activeConnectionMode = 'cloud';
      return {
        apiReachable: true,
        robotConnected: h.robotConnected,
        robotLastSeenAt: h.robotLastSeenAt,
        connectionMode: 'cloud',
        activeUrl: cloudUrl,
      };
    }
    activeConnectionMode = 'offline';
    return {
      apiReachable: false,
      robotConnected: false,
      robotLastSeenAt: null,
      connectionMode: 'offline',
      activeUrl: null,
    };
  }

  // Auto mode: if already on LAN, verify LAN first; otherwise try Cloud then auto-fallback to LAN
  if (activeConnectionMode === 'lan' && activeLanBase) {
    const lanH = await probeEndpointHealth(activeLanBase, LAN_PROBE_TIMEOUT_MS);
    if (lanH && lanH.ok) {
      return {
        apiReachable: true,
        robotConnected: lanH.robotConnected,
        robotLastSeenAt: lanH.robotLastSeenAt,
        connectionMode: 'lan',
        activeUrl: activeLanBase,
      };
    }
  }

  const cloudUrl = getApiBase();
  const cloudH = await probeEndpointHealth(cloudUrl, CLOUD_HEALTH_TIMEOUT_MS);
  if (cloudH && cloudH.ok && cloudH.robotConnected) {
    activeConnectionMode = 'cloud';
    return {
      apiReachable: true,
      robotConnected: true,
      robotLastSeenAt: cloudH.robotLastSeenAt,
      connectionMode: 'cloud',
      activeUrl: cloudUrl,
    };
  }

  // Cloud unreachable OR robot not connected to cloud -> try direct LAN / hotspot!
  const lanFound = await scanLanForKenny();
  if (lanFound) {
    return {
      apiReachable: true,
      robotConnected: true,
      robotLastSeenAt: new Date().toISOString(),
      connectionMode: 'lan',
      activeUrl: lanFound,
    };
  }

  if (cloudH && cloudH.ok) {
    activeConnectionMode = 'cloud';
    return {
      apiReachable: true,
      robotConnected: false,
      robotLastSeenAt: cloudH.robotLastSeenAt,
      connectionMode: 'cloud',
      activeUrl: cloudUrl,
    };
  }

  activeConnectionMode = 'offline';
  return {
    apiReachable: false,
    robotConnected: false,
    robotLastSeenAt: null,
    connectionMode: 'offline',
    activeUrl: null,
  };
}

export async function fetchMap(): Promise<{ map: SavedMap; offline: boolean }> {
  try {
    const res = await fetchApi('/map');
    if (!res.ok) throw new Error('Failed to fetch Kenny saved map');
    const data = (await res.json()) as SavedMap;
    saveCachedMap(data);
    return { map: data, offline: false };
  } catch {
    return { map: loadCachedMap(), offline: true };
  }
}

export async function uploadCustomMap(payload: {
  name: string;
  resolution: number;
  widthMeters: number;
  heightMeters: number;
  imageDataUrl: string | null;
}): Promise<{ map: SavedMap; offline: boolean }> {
  try {
    const res = await fetchApi('/map', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to sync custom map');
    const data = (await res.json()) as SavedMap;
    saveCachedMap(data);
    return { map: data, offline: false };
  } catch {
    const current = loadCachedMap();
    const localMap: SavedMap = {
      ...current,
      id: `offline-map-${Date.now()}`,
      name: payload.name || 'Custom_Saved_Map.yaml',
      resolution: payload.resolution || 0.05,
      widthMeters: payload.widthMeters || current.widthMeters,
      heightMeters: payload.heightMeters || current.heightMeters,
      imageDataUrl: payload.imageDataUrl,
      walls: payload.imageDataUrl ? [] : current.walls,
      obstacles: payload.imageDataUrl ? [] : current.obstacles,
      rooms: payload.imageDataUrl ? [] : current.rooms,
      updatedAt: new Date().toISOString(),
    };
    saveCachedMap(localMap);
    return { map: localMap, offline: true };
  }
}

export async function fetchState(): Promise<{ state: KennyState; offline: boolean }> {
  try {
    const res = await fetchApi('/state');
    if (!res.ok) throw new Error('Failed to fetch Kenny state');
    const data = (await res.json()) as KennyState;
    rememberLanUrls(data.lanUrls);
    saveCachedState(data);
    return { state: data, offline: false };
  } catch {
    return { state: loadCachedState(), offline: true };
  }
}

export async function sendGoal(payload: {
  x: number;
  y: number;
  yaw: number;
  label: string;
  returnToBase?: boolean;
}): Promise<{ ok: boolean; goal: NavGoal; state: KennyState; offline: boolean }> {
  try {
    const res = await fetchApi('/goal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        deviceId: getDeviceId(),
      }),
    });
    if (!res.ok) throw new Error('Failed to send goal to Kenny API');
    const data = (await res.json()) as { ok: boolean; goal: NavGoal; state: KennyState };
    rememberLanUrls(data.state?.lanUrls);
    saveCachedState(data.state);
    return { ...data, offline: false };
  } catch {
    const { goal, state } = buildOfflineGoal(loadCachedState(), loadCachedMap(), {
      ...payload,
      deviceId: getDeviceId(),
    });
    return { ok: true, goal, state, offline: true };
  }
}

export async function cancelGoal(): Promise<{ ok: boolean; state: KennyState; offline: boolean }> {
  try {
    const res = await fetchApi('/goal', { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to cancel goal');
    const data = (await res.json()) as { ok: boolean; state: KennyState };
    rememberLanUrls(data.state?.lanUrls);
    saveCachedState(data.state);
    return { ...data, offline: false };
  } catch {
    const current = loadCachedState();
    const nextState: KennyState = {
      ...current,
      roaming: false,
      roamPausedForRequest: false,
      status: 'canceled',
      activeGoal: current.activeGoal ? { ...current.activeGoal, status: 'canceled' } : null,
      plannedPath: [],
      remainingMeters: 0,
      lastUpdatedAt: new Date().toISOString(),
    };
    saveCachedState(nextState);
    return { ok: true, state: nextState, offline: true };
  }
}

export async function setRoamingMode(
  enabled: boolean
): Promise<{ ok: boolean; roaming: boolean; state: KennyState; offline: boolean }> {
  try {
    const res = await fetchApi('/roam', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    if (!res.ok) throw new Error('Failed to toggle roaming mode');
    const data = (await res.json()) as { ok: boolean; roaming: boolean; state: KennyState };
    rememberLanUrls(data.state?.lanUrls);
    saveCachedState(data.state);
    return { ...data, offline: false };
  } catch {
    const current = loadCachedState();
    const nextState: KennyState = {
      ...current,
      roaming: enabled,
      roamPausedForRequest: false,
      status: !enabled && current.activeGoal?.isRoam ? 'idle' : current.status,
      plannedPath: !enabled && current.activeGoal?.isRoam ? [] : current.plannedPath,
      remainingMeters: !enabled && current.activeGoal?.isRoam ? 0 : current.remainingMeters,
      navState: enabled ? 'ROAMING' : 'IDLE',
      navDetail: enabled ? 'Roaming mode active (offline preview)' : 'Roaming mode stopped',
      lastUpdatedAt: new Date().toISOString(),
    };
    saveCachedState(nextState);
    return { ok: true, roaming: enabled, state: nextState, offline: true };
  }
}

export async function requestFindMissingHardware(payload: {
  missing: string[];
  codes: string[];
}): Promise<{
  ok: boolean;
  dispatchedToRobot: boolean;
  recovery: HardwareRecoveryState;
  state: KennyState;
  offline: boolean;
}> {
  const label =
    payload.codes.length > 0
      ? payload.codes.join(', ')
      : payload.missing.length > 0
        ? payload.missing.join(', ')
        : 'Hardware';
  try {
    const res = await fetchApi('/hardware/find', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to request hardware discovery');
    const data = (await res.json()) as {
      ok: boolean;
      dispatchedToRobot: boolean;
      recovery: HardwareRecoveryState;
      state: KennyState;
    };
    rememberLanUrls(data.state?.lanUrls);
    saveCachedState(data.state);
    return { ...data, offline: false };
  } catch {
    const current = loadCachedState();
    const recovery: HardwareRecoveryState = {
      status: 'error',
      target: payload.missing,
      codes: payload.codes,
      message: `Cannot reach Kenny API to find ${label} (offline)`,
      updatedAt: new Date().toISOString(),
    };
    const nextState: KennyState = {
      ...current,
      hardwareRecovery: recovery,
      lastUpdatedAt: recovery.updatedAt,
    };
    saveCachedState(nextState);
    return { ok: false, dispatchedToRobot: false, recovery, state: nextState, offline: true };
  }
}

export async function resetMap(): Promise<{
  ok: boolean;
  dispatchedToRobot: boolean;
  map: SavedMap;
  state: KennyState;
  message: string;
  offline: boolean;
}> {
  try {
    const res = await fetchApi('/map/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) throw new Error('Failed to reset map');
    const data = (await res.json()) as {
      ok: boolean;
      dispatchedToRobot?: boolean;
      map: SavedMap;
      state: KennyState;
      message?: string;
    };
    rememberLanUrls(data.state?.lanUrls);
    saveCachedMap(data.map);
    saveCachedState(data.state);
    return {
      ok: Boolean(data.ok),
      dispatchedToRobot: Boolean(data.dispatchedToRobot),
      map: data.map,
      state: data.state,
      message: data.message || 'Map reset — rebuilding from live LiDAR',
      offline: false,
    };
  } catch {
    const now = new Date().toISOString();
    const blankMap: SavedMap = {
      id: `kenny-slam-reset-${Date.now()}`,
      name: 'Kenny SLAM Map',
      resolution: 0.05,
      widthMeters: 10,
      heightMeters: 10,
      origin: [-5, -5, 0],
      coordinateFrame: 'ros',
      imageDataUrl: null,
      rooms: [],
      walls: [],
      wallSegments: [],
      obstacles: [],
      updatedAt: now,
    };
    const current = loadCachedState();
    const nextState: KennyState = {
      ...current,
      activeGoal: null,
      plannedPath: [],
      walkingPeople: [],
      roaming: false,
      roamPausedForRequest: false,
      status: 'idle',
      navState: 'IDLE',
      navDetail: 'Map cleared locally (offline)',
      remainingMeters: 0,
      progress: 0,
      lastUpdatedAt: now,
    };
    saveCachedMap(blankMap);
    saveCachedState(nextState);
    return {
      ok: true,
      dispatchedToRobot: false,
      map: blankMap,
      state: nextState,
      message: 'Map cleared locally (offline)',
      offline: true,
    };
  }
}

export async function updateUserPose(pose: { x: number; y: number; yaw?: number }) {
  const fullPose = { x: pose.x, y: pose.y, yaw: pose.yaw ?? 0 };
  updateOfflineUserPose(loadCachedState(), fullPose);
  try {
    const res = await fetchApi('/user-pose', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fullPose),
    });
    if (!res.ok) throw new Error('Failed to update user location');
    return res.json();
  } catch {
    return fullPose;
  }
}

export async function setBaseDock(payload: {
  x: number;
  y: number;
  yaw?: number;
  name?: string;
}): Promise<{ ok: boolean; dock: Waypoint; state: KennyState; offline: boolean }> {
  const dockPayload = {
    x: Number(payload.x.toFixed(2)),
    y: Number(payload.y.toFixed(2)),
    yaw: Number((payload.yaw ?? 0).toFixed(3)),
    name: payload.name || 'Base Dock',
  };
  try {
    const res = await fetchApi('/dock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dockPayload),
    });
    if (!res.ok) throw new Error('Failed to update Base Dock');
    const data = (await res.json()) as { ok: boolean; dock: Waypoint; state: KennyState };
    saveCachedState(data.state);
    return { ...data, offline: false };
  } catch {
    const current = loadCachedState();
    const dock: Waypoint = {
      id: 'wp-dock',
      name: dockPayload.name,
      x: dockPayload.x,
      y: dockPayload.y,
      yaw: dockPayload.yaw,
      category: 'dock',
    };
    const others = current.waypoints.filter((w) => w.category !== 'dock' && w.id !== 'wp-dock');
    const nextState: KennyState = {
      ...current,
      waypoints: [dock, ...others],
      lastUpdatedAt: new Date().toISOString(),
    };
    saveCachedState(nextState);
    return { ok: true, dock, state: nextState, offline: true };
  }
}

export async function createWaypoint(payload: {
  name: string;
  x: number;
  y: number;
  yaw: number;
}): Promise<{ waypoint: Waypoint; state: KennyState; offline: boolean }> {
  try {
    const res = await fetchApi('/waypoints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to save waypoint');
    const wp = (await res.json()) as Waypoint;
    const current = loadCachedState();
    const nextState = { ...current, waypoints: [...current.waypoints, wp] };
    saveCachedState(nextState);
    return { waypoint: wp, state: nextState, offline: false };
  } catch {
    const res = createOfflineWaypoint(loadCachedState(), payload);
    return { ...res, offline: true };
  }
}

export async function deleteWaypoint(id: string): Promise<{ state: KennyState; offline: boolean }> {
  try {
    const res = await fetchApi(`/waypoints/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete waypoint');
    const nextState = deleteOfflineWaypoint(loadCachedState(), id);
    return { state: nextState, offline: false };
  } catch {
    const nextState = deleteOfflineWaypoint(loadCachedState(), id);
    return { state: nextState, offline: true };
  }
}

export function subscribeEvents(handlers: {
  onConnected?: (data: { map: SavedMap; state: KennyState }) => void;
  onState?: (state: KennyState) => void;
  onMap?: (map: SavedMap) => void;
  onGoalSynced?: (data: { goal: NavGoal; state: KennyState }) => void;
  onGoalReached?: (state: KennyState) => void;
  onError?: () => void;
}): () => void {
  const baseUrl = getActiveApiBase();
  let es: EventSource | null = null;
  try {
    const token = getApiToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    es = new EventSource(`${baseUrl}/events${qs}`);
  } catch {
    handlers.onError?.();
    return () => {};
  }

  es.addEventListener('connected', (e) => {
    try {
      const payload = JSON.parse((e as MessageEvent).data) as { map: SavedMap; state: KennyState };
      rememberLanUrls(payload.state?.lanUrls);
      saveCachedMap(payload.map);
      saveCachedState(payload.state);
      handlers.onConnected?.(payload);
    } catch {
      // ignore malformed event
    }
  });

  es.addEventListener('state', (e) => {
    try {
      const s = JSON.parse((e as MessageEvent).data) as KennyState;
      rememberLanUrls(s.lanUrls);
      saveCachedState(s);
      handlers.onState?.(s);
    } catch {
      // ignore
    }
  });

  es.addEventListener('map', (e) => {
    try {
      const m = JSON.parse((e as MessageEvent).data) as SavedMap;
      saveCachedMap(m);
      handlers.onMap?.(m);
    } catch {
      // ignore
    }
  });

  es.addEventListener('goal_synced', (e) => {
    try {
      const payload = JSON.parse((e as MessageEvent).data) as { goal: NavGoal; state: KennyState };
      saveCachedState(payload.state);
      handlers.onGoalSynced?.(payload);
    } catch {
      // ignore
    }
  });

  es.addEventListener('goal_reached', (e) => {
    try {
      const s = JSON.parse((e as MessageEvent).data) as KennyState;
      saveCachedState(s);
      handlers.onGoalReached?.(s);
    } catch {
      // ignore
    }
  });

  es.onerror = () => {
    handlers.onError?.();
  };

  return () => es?.close();
}

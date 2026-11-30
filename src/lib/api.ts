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
const DEFAULT_API_BASE = 'https://kenny-new-api.onrender.com/api';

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
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Device is offline');
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = buildAuthHeaders(init?.headers as Record<string, string> | undefined);
    return await fetch(input, { ...init, headers, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export interface KennyHealthStatus {
  apiReachable: boolean;
  robotConnected: boolean;
  robotLastSeenAt: string | null;
}

export async function fetchHealth(): Promise<KennyHealthStatus> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { apiReachable: false, robotConnected: false, robotLastSeenAt: null };
  }
  try {
    const res = await fetchWithTimeout(
      `${getApiBase()}/health?t=${Date.now()}`,
      { cache: 'no-store' },
      6000
    );
    if (!res.ok) {
      return { apiReachable: false, robotConnected: false, robotLastSeenAt: null };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      robotConnected?: boolean;
      robotLastSeenAt?: string | null;
    };
    return {
      apiReachable: Boolean(data.ok ?? true),
      robotConnected: Boolean(data.robotConnected),
      robotLastSeenAt: data.robotLastSeenAt ?? null,
    };
  } catch {
    return { apiReachable: false, robotConnected: false, robotLastSeenAt: null };
  }
}

export async function fetchMap(): Promise<{ map: SavedMap; offline: boolean }> {
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/map`);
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
    const res = await fetchWithTimeout(`${getApiBase()}/map`, {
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
    const res = await fetchWithTimeout(`${getApiBase()}/state`);
    if (!res.ok) throw new Error('Failed to fetch Kenny state');
    const data = (await res.json()) as KennyState;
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
    const res = await fetchWithTimeout(`${getApiBase()}/goal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        deviceId: getDeviceId(),
      }),
    });
    if (!res.ok) throw new Error('Failed to send goal to Kenny API');
    const data = (await res.json()) as { ok: boolean; goal: NavGoal; state: KennyState };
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
    const res = await fetchWithTimeout(`${getApiBase()}/goal`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to cancel goal');
    const data = (await res.json()) as { ok: boolean; state: KennyState };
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
    const res = await fetchWithTimeout(`${getApiBase()}/roam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    if (!res.ok) throw new Error('Failed to toggle roaming mode');
    const data = (await res.json()) as { ok: boolean; roaming: boolean; state: KennyState };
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
    const res = await fetchWithTimeout(`${getApiBase()}/hardware/find`, {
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

export async function updateUserPose(pose: { x: number; y: number; yaw?: number }) {
  const fullPose = { x: pose.x, y: pose.y, yaw: pose.yaw ?? 0 };
  updateOfflineUserPose(loadCachedState(), fullPose);
  try {
    const res = await fetchWithTimeout(`${getApiBase()}/user-pose`, {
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
    const res = await fetchWithTimeout(`${getApiBase()}/dock`, {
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
    const res = await fetchWithTimeout(`${getApiBase()}/waypoints`, {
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
    const res = await fetchWithTimeout(`${getApiBase()}/waypoints/${encodeURIComponent(id)}`, {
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
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    handlers.onError?.();
    return () => {};
  }

  let es: EventSource | null = null;
  try {
    const token = getApiToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    es = new EventSource(`${getApiBase()}/events${qs}`);
  } catch {
    handlers.onError?.();
    return () => {};
  }

  es.addEventListener('connected', (e) => {
    try {
      const payload = JSON.parse((e as MessageEvent).data) as { map: SavedMap; state: KennyState };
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

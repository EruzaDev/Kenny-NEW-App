import { useCallback, useEffect, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { BottomNav, type AppTab } from './components/BottomNav';
import { LandingScreen } from './components/LandingScreen';
import { HomeScreen } from './components/HomeScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AboutScreen } from './components/AboutScreen';
import {
  cancelGoal,
  fetchHealth,
  fetchMap,
  fetchState,
  getActiveConnectionMode,
  requestFindMissingHardware,
  resetMap,
  sendGoal,
  setBaseDock,
  setRoamingMode,
  subscribeEvents,
  uploadCustomMap,
  type ActiveConnectionMode,
} from './lib/api';
import { buildOfflineGoal, loadCachedMap, loadCachedState, saveCachedState } from './lib/offlineStore';
import type { KennyState, Pose2D, SavedMap, Waypoint } from './types';

export function App() {
  const [showLanding, setShowLanding] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  // Hydrate immediately from local cache so the app works 100% offline on cold launch
  const [map, setMap] = useState<SavedMap | null>(() => loadCachedMap());
  const [state, setState] = useState<KennyState | null>(() => loadCachedState());
  const [networkOnline, setNetworkOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [apiConnected, setApiConnected] = useState(false);
  const [robotConnected, setRobotConnected] = useState<boolean>(false);
  const [connectionMode, setConnectionMode] = useState<ActiveConnectionMode>('offline');
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);
  const [syncing, setSyncing] = useState(false);
  const [sending, setSending] = useState(false);
  const [findingHardware, setFindingHardware] = useState(false);
  const [resettingMap, setResettingMap] = useState(false);
  const [draftPin, setDraftPin] = useState<Pose2D | null>(null);
  const [pinLabel, setPinLabel] = useState('Pinpoint Goal');
  const [streamVersion, setStreamVersion] = useState(0);
  const [tripsCount, setTripsCount] = useState<number>(142);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const lastMapIdRef = useRef<string | null>(map?.id ?? null);
  const lastActiveUrlRef = useRef<string | null>(null);

  const connected = connectionMode === 'lan' ? apiConnected : networkOnline && apiConnected;
  const kennyOnline = connected && robotConnected;

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const checkKennyStatus = useCallback(async () => {
    const hasInternet = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setNetworkOnline(hasInternet);
    const health = await fetchHealth();
    setApiConnected(health.apiReachable);
    setRobotConnected(health.apiReachable && health.robotConnected);
    setConnectionMode(health.connectionMode);
    setCheckingStatus(false);
    if (health.activeUrl && health.activeUrl !== lastActiveUrlRef.current) {
      const prevUrl = lastActiveUrlRef.current;
      lastActiveUrlRef.current = health.activeUrl;
      if (prevUrl !== null) {
        setStreamVersion((v) => v + 1);
      }
      if (health.connectionMode === 'lan' && prevUrl !== health.activeUrl) {
        showToast('Connected directly to KENNY over LAN / Wi-Fi');
      }
    }
    return health;
  }, [showToast]);

  // Track device network online/offline transitions
  useEffect(() => {
    const onOnline = () => {
      setNetworkOnline(true);
      setStreamVersion((v) => v + 1);
      checkKennyStatus();
    };
    const onOffline = () => {
      setNetworkOnline(false);
      // Immediately probe LAN/hotspot in case Kenny is reachable on local Wi-Fi without internet
      checkKennyStatus().then((h) => {
        if (!h.apiReachable) {
          showToast('No internet or LAN — using cached SLAM map');
        }
      });
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [checkKennyStatus, showToast]);

  // Periodically check whether KENNY is online (and re-check when app returns to foreground)
  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      if (!active) return;
      await checkKennyStatus();
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 6000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    const onFocus = () => runCheck();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [checkKennyStatus, streamVersion]);

  // Initial load + Live SSE subscription (gracefully falls back to LAN or offline cache)
  const loadInitial = useCallback(async () => {
    setSyncing(true);
    try {
      const health = await fetchHealth();
      setConnectionMode(health.connectionMode);
      if (health.activeUrl) lastActiveUrlRef.current = health.activeUrl;
      const [mapRes, stateRes] = await Promise.all([fetchMap(), fetchState()]);
      setMap(mapRes.map);
      setState(stateRes.state);
      const hasInternet = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setNetworkOnline(hasInternet);
      const isOnline =
        !mapRes.offline &&
        !stateRes.offline &&
        health.apiReachable &&
        (health.connectionMode === 'lan' || hasInternet);
      setApiConnected(isOnline);
      setRobotConnected(isOnline && Boolean(health.robotConnected));
      setConnectionMode(getActiveConnectionMode());
      setCheckingStatus(false);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
    const unsubscribe = subscribeEvents({
      onConnected: ({ map: m, state: s }) => {
        lastMapIdRef.current = m.id;
        setMap(m);
        setState(s);
        setApiConnected(true);
        setRobotConnected(Boolean(s.robotConnected));
        setCheckingStatus(false);
      },
      onState: (s) => {
        setState(s);
        setApiConnected(true);
        setRobotConnected(Boolean(s.robotConnected));
        setCheckingStatus(false);
      },
      onMap: (m) => {
        const isNewMap = lastMapIdRef.current !== m.id;
        lastMapIdRef.current = m.id;
        setMap(m);
        if (isNewMap) {
          showToast(`Synced map: ${m.name}`);
        }
      },
      onGoalSynced: ({ goal, state: s }) => {
        setState(s);
        setApiConnected(true);
        setRobotConnected(Boolean(s.robotConnected));
        showToast(`Kenny locked "${goal.label}"`);
      },
      onGoalReached: (s) => {
        setState(s);
        setRobotConnected(Boolean(s.robotConnected));
        setTripsCount((t) => t + 1);
        showToast(`Kenny arrived at ${s.activeGoal?.label ?? 'target'}`);
      },
      onError: () => {
        setApiConnected(false);
        setRobotConnected(false);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [loadInitial, showToast, streamVersion]);

  // Local offline navigation + roaming simulation so goal preview works seamlessly without a server
  useEffect(() => {
    if (connected) return;
    if (state?.roaming && !state.roamPausedForRequest && state.status !== 'navigating' && map) {
      const pickTimer = window.setTimeout(() => {
        setState((prev) => {
          if (!prev || !prev.roaming || prev.roamPausedForRequest || prev.status === 'navigating') {
            return prev;
          }
          const ox = map.origin?.[0] ?? 0;
          const oy = map.origin?.[1] ?? 0;
          const angle = Math.random() * Math.PI * 2;
          const dist = 1.1 + Math.random() * 1.4;
          const margin = Math.min(0.4, map.widthMeters * 0.08, map.heightMeters * 0.08);
          const nx = Number(
            Math.max(ox + margin, Math.min(ox + map.widthMeters - margin, prev.pose.x + Math.cos(angle) * dist)).toFixed(2)
          );
          const ny = Number(
            Math.max(oy + margin, Math.min(oy + map.heightMeters - margin, prev.pose.y + Math.sin(angle) * dist)).toFixed(2)
          );
          const { goal, state: built } = buildOfflineGoal(prev, map, {
            x: nx,
            y: ny,
            yaw: Number(Math.atan2(ny - prev.pose.y, nx - prev.pose.x).toFixed(3)),
            label: 'Roaming Nearby',
            deviceId: 'Kenny Roam',
          });
          const next: KennyState = {
            ...built,
            roaming: true,
            roamPausedForRequest: false,
            navState: 'ROAMING',
            navDetail: `Roaming nearby (${nx.toFixed(1)}m, ${ny.toFixed(1)}m)`,
            activeGoal: { ...goal, isRoam: true },
          };
          saveCachedState(next);
          return next;
        });
      }, 900);
      return () => window.clearTimeout(pickTimer);
    }

    if (state?.status !== 'navigating' || !state.activeGoal) return;

    const timer = window.setInterval(() => {
      setState((prev) => {
        if (!prev || prev.status !== 'navigating' || !prev.activeGoal) return prev;
        const target = prev.activeGoal;
        const dx = target.x - prev.pose.x;
        const dy = target.y - prev.pose.y;
        const dist = Math.hypot(dx, dy);
        const step = 0.24;

        if (dist <= step) {
          const done: KennyState = {
            ...prev,
            status: 'reached',
            pose: { x: target.x, y: target.y, yaw: target.yaw },
            activeGoal: { ...target, status: 'reached' },
            progress: 1,
            remainingMeters: 0,
            lastUpdatedAt: new Date().toISOString(),
          };
          saveCachedState(done);
          if (!target.isRoam) {
            setTripsCount((t) => t + 1);
            showToast(`Arrived at ${target.label}`);
          }
          return done;
        }

        const total = target.distanceMeters || dist;
        const nextPose = {
          x: Number((prev.pose.x + (dx / dist) * step).toFixed(2)),
          y: Number((prev.pose.y + (dy / dist) * step).toFixed(2)),
          yaw: Number(Math.atan2(dy, dx).toFixed(3)),
        };
        const remaining = Number(
          Math.hypot(target.x - nextPose.x, target.y - nextPose.y).toFixed(2)
        );
        const next: KennyState = {
          ...prev,
          pose: nextPose,
          remainingMeters: remaining,
          progress:
            total > 0 ? Number(Math.max(0, Math.min(0.99, 1 - remaining / total)).toFixed(3)) : 0,
          lastUpdatedAt: new Date().toISOString(),
        };
        saveCachedState(next);
        return next;
      });
    }, 110);

    return () => window.clearInterval(timer);
  }, [connected, map, state?.roaming, state?.roamPausedForRequest, state?.status, state?.activeGoal?.id, showToast]);

  const dispatchGoal = useCallback(
    async (pose: Pose2D, label: string, returnToBase = false) => {
      setSending(true);
      try {
        const result = await sendGoal({
          x: pose.x,
          y: pose.y,
          yaw: pose.yaw,
          label: label.trim() || 'Pinpoint Goal',
          returnToBase,
        });
        setState(result.state);
        setApiConnected(!result.offline);
        setDraftPin(null);
        if (result.offline) {
          showToast(`Navigating to ${result.goal.label} (offline preview)`);
        } else {
          showToast(`Dispatched Kenny to ${result.goal.label}`);
        }
      } finally {
        setSending(false);
      }
    },
    [showToast]
  );

  const handlePlacePin = useCallback((pose: Pose2D) => {
    setDraftPin(pose);
    setPinLabel('Pinpoint Goal');
  }, []);

  const handleSendDraftGoal = useCallback(() => {
    if (!draftPin) return;
    dispatchGoal(draftPin, pinLabel);
  }, [draftPin, pinLabel, dispatchGoal]);

  const handleSetBaseFromPin = useCallback(async () => {
    if (!draftPin) return;
    const res = await setBaseDock({
      x: draftPin.x,
      y: draftPin.y,
      yaw: draftPin.yaw,
      name: 'Base Dock',
    });
    setState(res.state);
    setDraftPin(null);
    showToast(`Base Dock set to (${res.dock.x.toFixed(2)}m, ${res.dock.y.toFixed(2)}m)`);
  }, [draftPin, showToast]);

  const handleSendToDock = useCallback(() => {
    const isRos = map?.coordinateFrame === 'ros';
    const dock = state?.waypoints.find((w) => w.category === 'dock') ?? {
      x: isRos ? 0 : 1.5,
      y: isRos ? 0 : 7.8,
      yaw: 0,
      name: 'Base Dock',
    };
    dispatchGoal({ x: dock.x, y: dock.y, yaw: dock.yaw }, dock.name, isRos);
  }, [state, map, dispatchGoal]);

  const handleTargetWaypoint = useCallback(
    (wp: Waypoint) => {
      dispatchGoal({ x: wp.x, y: wp.y, yaw: wp.yaw }, wp.name);
    },
    [dispatchGoal]
  );

  const handleCancelGoal = useCallback(async () => {
    const res = await cancelGoal();
    setState(res.state);
    showToast('Emergency Stop — navigation halted');
  }, [showToast]);

  const handleToggleRoaming = useCallback(async () => {
    const nextEnabled = !state?.roaming;
    setSending(true);
    try {
      const res = await setRoamingMode(nextEnabled);
      setState(res.state);
      setApiConnected(!res.offline);
      showToast(
        nextEnabled
          ? 'Roaming Mode ON — Kenny will roam nearby free paths'
          : 'Roaming Mode OFF'
      );
    } finally {
      setSending(false);
    }
  }, [state?.roaming, showToast]);

  const handleResetMap = useCallback(async () => {
    setResettingMap(true);
    try {
      const res = await resetMap();
      setMap(res.map);
      setState(res.state);
      setDraftPin(null);
      setApiConnected(!res.offline);
      showToast(res.message || 'Map reset — rebuilding from live LiDAR');
    } finally {
      setResettingMap(false);
    }
  }, [showToast]);

  const handleFindMissingHardware = useCallback(
    async (missingItems: string[], missingCodes: string[]) => {
      setFindingHardware(true);
      try {
        const res = await requestFindMissingHardware({
          missing: missingItems,
          codes: missingCodes,
        });
        setState(res.state);
        setApiConnected(!res.offline);
        const label = missingCodes.length > 0 ? missingCodes.join(', ') : missingItems.join(', ') || 'HWD';
        if (res.offline) {
          showToast(`Offline — could not send find request for ${label}`);
        } else {
          showToast(res.recovery?.message || `Searching for missing ${label} on Kenny Pi5…`);
        }
      } finally {
        setFindingHardware(false);
      }
    },
    [showToast]
  );

  const handleUploadMapFile = useCallback(
    (file: File, widthMeters: number, heightMeters: number) => {
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : null;
        const res = await uploadCustomMap({
          name: file.name,
          resolution: 0.05,
          widthMeters,
          heightMeters,
          imageDataUrl: dataUrl,
        });
        setMap(res.map);
        showToast(`Loaded map: ${res.map.name}`);
      };
      reader.readAsDataURL(file);
    },
    [showToast]
  );

  if (showLanding) {
    return (
      <LandingScreen
        tripsCount={tripsCount}
        internetOnline={connected}
        kennyOnline={kennyOnline}
        checkingStatus={checkingStatus}
        onOpenApp={() => {
          setShowLanding(false);
          setActiveTab('home');
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
      />
    );
  }

  return (
    <div className="bg-surface text-on-surface flex flex-col min-h-[100dvh] w-full antialiased">
      <AppHeader
        connected={kennyOnline}
        internetOnline={connected}
        connectionMode={connectionMode}
        syncing={syncing || checkingStatus}
        onResync={loadInitial}
        onShowLanding={() => {
          setShowLanding(true);
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
      />

      <main className="flex flex-col relative w-full pt-20 pb-28 bg-surface min-h-[100dvh]">
        {activeTab === 'home' && (
          <HomeScreen
            map={map}
            state={state}
            internetOnline={connected}
            kennyOnline={kennyOnline}
            connectionMode={connectionMode}
            draftPin={draftPin}
            pinLabel={pinLabel}
            sending={sending}
            onPlacePin={handlePlacePin}
            onClearPin={() => setDraftPin(null)}
            onPinLabelChange={setPinLabel}
            onSendGoal={handleSendDraftGoal}
            onSetBase={handleSetBaseFromPin}
            onSendToDock={handleSendToDock}
            onToggleRoaming={handleToggleRoaming}
            onCancelGoal={handleCancelGoal}
            onTargetWaypoint={handleTargetWaypoint}
            onResync={loadInitial}
            resettingMap={resettingMap}
            onResetMap={handleResetMap}
            findingHardware={findingHardware}
            onFindMissingHardware={handleFindMissingHardware}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            connected={kennyOnline}
            apiConnected={connected}
            connectionMode={connectionMode}
            map={map}
            onApiBaseChanged={() => setStreamVersion((v) => v + 1)}
            onResync={loadInitial}
            onUploadMapFile={handleUploadMapFile}
            onNotify={showToast}
          />
        )}

        {activeTab === 'about' && <AboutScreen onNotify={showToast} />}
      </main>

      {/* Kinetic Habitat Pill Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-24 left-1/2 -translate-x-1/2 bg-inverse-surface text-inverse-on-surface px-4 py-2 rounded-full text-[12px] font-bold shadow-xl flex items-center gap-2 z-50 transition-all duration-300 pointer-events-none whitespace-nowrap max-w-[90vw] truncate ${
          toastMsg ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <span className="material-symbols-outlined text-[16px] text-primary-fixed shrink-0">
          check_circle
        </span>
        <span className="truncate">{toastMsg ?? ''}</span>
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}

export default App;

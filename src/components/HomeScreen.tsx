import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveConnectionMode } from '../lib/api';
import type { KennyState, Pose2D, SavedMap, Waypoint } from '../types';
import { KennyRobotAnimation } from './KennyRobotAnimation';

interface HomeScreenProps {
  map: SavedMap | null;
  state: KennyState | null;
  internetOnline: boolean;
  kennyOnline: boolean;
  connectionMode?: ActiveConnectionMode;
  draftPin: Pose2D | null;
  pinLabel: string;
  sending: boolean;
  onPlacePin: (pose: Pose2D) => void;
  onClearPin: () => void;
  onPinLabelChange: (label: string) => void;
  onSendGoal: () => void;
  onSetBase: () => void;
  onSendToDock: () => void;
  onToggleRoaming: () => void;
  onCancelGoal: () => void;
  onTargetWaypoint: (wp: Waypoint) => void;
  onResync: () => void;
  resettingMap?: boolean;
  onResetMap?: () => void;
  findingHardware?: boolean;
  onFindMissingHardware?: (missingItems: string[], missingCodes: string[]) => void;
}

interface ViewTransform {
  scale: number;
  x: number;
  y: number;
}

const MIN_SCALE = 0.85;
const MAX_SCALE = 4.5;
const DRAG_THRESHOLD_PX = 6;

export function HomeScreen({
  map,
  state,
  internetOnline,
  kennyOnline,
  connectionMode = 'offline',
  draftPin,
  pinLabel,
  sending,
  onPlacePin,
  onClearPin,
  onPinLabelChange,
  onSendGoal,
  onSetBase,
  onSendToDock,
  onToggleRoaming,
  onCancelGoal,
  onTargetWaypoint,
  onResync,
  resettingMap = false,
  onResetMap,
  findingHardware = false,
  onFindMissingHardware,
}: HomeScreenProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<ViewTransform>({ scale: 1, x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [confirmResetMap, setConfirmResetMap] = useState(false);

  useEffect(() => {
    if (!confirmResetMap) return;
    const timer = window.setTimeout(() => setConfirmResetMap(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmResetMap]);

  const pointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const dragStateRef = useRef<{
    startClientX: number;
    startClientY: number;
    startSvgX: number;
    startSvgY: number;
    startView: ViewTransform;
    moved: boolean;
    wasPinch: boolean;
    pinchStartDist: number;
    pinchStartMidSvg: { x: number; y: number };
    pinchStartView: ViewTransform;
  } | null>(null);

  // Lock page scroll & handle Escape while fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const widthMeters = Math.max(0.5, map?.widthMeters ?? 16);
  const heightMeters = Math.max(0.5, map?.heightMeters ?? 12);
  const originX = map?.origin?.[0] ?? 0;
  const originY = map?.origin?.[1] ?? 0;
  const isRosFrame = map?.coordinateFrame === 'ros';

  // Aspect-ratio-preserving projection into 400x300 SVG viewBox with padding
  const PAD = 14;
  const scale = Math.min((400 - PAD * 2) / widthMeters, (300 - PAD * 2) / heightMeters);
  const offsetX = (400 - widthMeters * scale) / 2;
  const offsetY = (300 - heightMeters * scale) / 2;

  const toSvgX = useCallback(
    (mx: number) => offsetX + (mx - originX) * scale,
    [offsetX, originX, scale]
  );
  const toSvgY = useCallback(
    (my: number) =>
      isRosFrame
        ? offsetY + (heightMeters - (my - originY)) * scale
        : offsetY + (my - originY) * scale,
    [isRosFrame, offsetY, heightMeters, originY, scale]
  );

  const clientToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 200, y: 150 };
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const local = pt.matrixTransform(ctm.inverse());
      return { x: local.x, y: local.y };
    }
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 400,
      y: ((clientY - rect.top) / rect.height) * 300,
    };
  }, []);

  const zoomAtSvgPoint = useCallback((factor: number, focusX: number, focusY: number) => {
    setView((prev) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: focusX - (focusX - prev.x) * ratio,
        y: focusY - (focusY - prev.y) * ratio,
      };
    });
  }, []);

  const resetView = useCallback(() => {
    setView({ scale: 1, x: 0, y: 0 });
  }, []);

  const handleTapAtClient = useCallback(
    (clientX: number, clientY: number) => {
      const svgPt = clientToSvg(clientX, clientY);
      const contentX = (svgPt.x - view.x) / view.scale;
      const contentY = (svgPt.y - view.y) / view.scale;

      // If tapping directly on an existing draft pin, remove it
      if (draftPin) {
        const pinSvgX = toSvgX(draftPin.x);
        const pinSvgY = toSvgY(draftPin.y);
        const hitRadius = 15 / Math.max(1, view.scale * 0.7);
        if (Math.hypot(contentX - pinSvgX, contentY - pinSvgY) <= hitRadius) {
          onClearPin();
          return;
        }
      }

      const rawX = originX + (contentX - offsetX) / scale;
      const rawY = isRosFrame
        ? originY + heightMeters - (contentY - offsetY) / scale
        : originY + (contentY - offsetY) / scale;
      const margin = Math.min(0.25, widthMeters * 0.04, heightMeters * 0.04);
      const mx = Number(
        Math.max(originX + margin, Math.min(originX + widthMeters - margin, rawX)).toFixed(2)
      );
      const my = Number(
        Math.max(originY + margin, Math.min(originY + heightMeters - margin, rawY)).toFixed(2)
      );
      const robot = state?.pose ?? { x: originX + widthMeters / 2, y: originY + heightMeters / 2 };
      const yaw = Number(Math.atan2(my - robot.y, mx - robot.x).toFixed(2));
      onPlacePin({ x: mx, y: my, yaw });
    },
    [
      clientToSvg,
      view,
      draftPin,
      toSvgX,
      toSvgY,
      onClearPin,
      originX,
      originY,
      offsetX,
      offsetY,
      scale,
      isRosFrame,
      heightMeters,
      widthMeters,
      state?.pose,
      onPlacePin,
    ]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    const pts = Array.from(pointersRef.current.values());
    if (pts.length === 1) {
      const svgPt = clientToSvg(e.clientX, e.clientY);
      dragStateRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startSvgX: svgPt.x,
        startSvgY: svgPt.y,
        startView: view,
        moved: false,
        wasPinch: false,
        pinchStartDist: 0,
        pinchStartMidSvg: { x: 200, y: 150 },
        pinchStartView: view,
      };
    } else if (pts.length === 2) {
      const p1 = pts[0];
      const p2 = pts[1];
      const dist = Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY);
      const midSvg = clientToSvg((p1.clientX + p2.clientX) / 2, (p1.clientY + p2.clientY) / 2);
      dragStateRef.current = {
        startClientX: p1.clientX,
        startClientY: p1.clientY,
        startSvgX: midSvg.x,
        startSvgY: midSvg.y,
        startView: view,
        moved: true,
        wasPinch: true,
        pinchStartDist: Math.max(1, dist),
        pinchStartMidSvg: midSvg,
        pinchStartView: view,
      };
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    const drag = dragStateRef.current;
    if (!drag) return;

    const pts = Array.from(pointersRef.current.values());
    if (pts.length >= 2) {
      const p1 = pts[0];
      const p2 = pts[1];
      const dist = Math.hypot(p2.clientX - p1.clientX, p2.clientY - p1.clientY);
      const midSvg = clientToSvg((p1.clientX + p2.clientX) / 2, (p1.clientY + p2.clientY) / 2);
      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, drag.pinchStartView.scale * (dist / drag.pinchStartDist))
      );
      const ratio = nextScale / drag.pinchStartView.scale;
      const contentX = (drag.pinchStartMidSvg.x - drag.pinchStartView.x) / drag.pinchStartView.scale;
      const contentY = (drag.pinchStartMidSvg.y - drag.pinchStartView.y) / drag.pinchStartView.scale;
      setView({
        scale: nextScale,
        x: midSvg.x - contentX * nextScale,
        y: midSvg.y - contentY * nextScale,
      });
      void ratio;
      return;
    }

    if (drag.wasPinch) return;

    const distPx = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    if (!drag.moved && distPx > DRAG_THRESHOLD_PX) {
      drag.moved = true;
      setIsDragging(true);
    }

    if (drag.moved) {
      const currSvg = clientToSvg(e.clientX, e.clientY);
      setView({
        scale: drag.startView.scale,
        x: drag.startView.x + (currSvg.x - drag.startSvgX),
        y: drag.startView.y + (currSvg.y - drag.startSvgY),
      });
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    const wasTracked = pointersRef.current.has(e.pointerId);
    pointersRef.current.delete(e.pointerId);
    const drag = dragStateRef.current;

    if (wasTracked && pointersRef.current.size === 0) {
      if (e.type === 'pointerup' && drag && !drag.moved && !drag.wasPinch) {
        handleTapAtClient(e.clientX, e.clientY);
      }
      dragStateRef.current = null;
      setIsDragging(false);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const svgPt = clientToSvg(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    zoomAtSvgPoint(factor, svgPt.x, svgPt.y);
  };

  const robotPose = state?.pose ?? { x: isRosFrame ? 0 : 1.6, y: isRosFrame ? 0 : 7.8, yaw: 0 };
  const rx = toSvgX(robotPose.x);
  const ry = toSvgY(robotPose.y);
  const headingDeg = Math.round(((robotPose.yaw * 180) / Math.PI + 360) % 360);
  const svgHeadingDeg = isRosFrame ? -headingDeg + 90 : headingDeg + 90;

  const dockWp = state?.waypoints.find((w) => w.category === 'dock') ?? {
    id: 'wp-dock',
    name: 'Base Dock',
    x: isRosFrame ? 0 : 1.5,
    y: isRosFrame ? 0 : 7.8,
    yaw: 0,
    category: 'dock' as const,
  };
  const quickRoomWps = (state?.waypoints ?? [])
    .filter((w) => w.category !== 'dock')
    .slice(0, 2);

  const pathD =
    state?.plannedPath && state.plannedPath.length > 1
      ? state.plannedPath
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toSvgX(p.x).toFixed(1)} ${toSvgY(p.y).toFixed(1)}`)
          .join(' ')
      : '';

  const isNavigating = state?.status === 'navigating';
  const isRoaming = Boolean(state?.roaming);
  const roamPausedForRequest = Boolean(state?.roamPausedForRequest);
  const isActivelyRoaming = isRoaming && !roamPausedForRequest;
  const isRobotMoving = isNavigating || isActivelyRoaming;
  const progressPct = Math.round((state?.progress ?? 0) * 100);
  const isViewTransformed =
    Math.abs(view.scale - 1) > 0.02 || Math.abs(view.x) > 1 || Math.abs(view.y) > 1;

  const statusPillText = isNavigating
    ? `${isActivelyRoaming && state?.activeGoal?.isRoam ? 'Roaming' : 'En route'} • ${state?.remainingMeters.toFixed(1) ?? '0.0'}m`
    : isActivelyRoaming
      ? 'Roaming • Picking nearby path'
      : `Pose: x=${robotPose.x.toFixed(1)}m, y=${robotPose.y.toFixed(1)}m (${headingDeg}°)`;

  const draftPinChip = draftPin && (
    <div className="mt-3 flex flex-col gap-2 rounded-xl bg-surface-container-low px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
            push_pin
          </span>
          <input
            type="text"
            value={pinLabel}
            onChange={(e) => onPinLabelChange(e.target.value)}
            aria-label="Pinpoint label"
            className="bg-transparent text-[13px] font-bold text-on-surface focus:outline-none min-w-0 flex-1"
            placeholder="Pinpoint name"
          />
          <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
            ({draftPin.x.toFixed(1)}, {draftPin.y.toFixed(1)}m)
          </span>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onSetBase}
          title="Move Base Dock to this pin"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 hover:bg-amber-200 text-[11px] font-bold shrink-0 active:scale-95 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[14px]">home_pin</span>
          <span>Set Base</span>
        </button>
        <button
          type="button"
          onClick={onClearPin}
          aria-label="Remove pin"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-error-container text-on-error-container hover:opacity-90 text-[11px] font-bold shrink-0 active:scale-95 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[14px]">location_off</span>
          <span>Remove Pin</span>
        </button>
      </div>
    </div>
  );

  const navProgressBar = isNavigating && state?.activeGoal && (
    <div className="mt-3 flex flex-col gap-1.5 rounded-xl bg-primary-fixed/30 px-3 py-2">
      <div className="flex items-center justify-between text-[12px]">
        <span className="font-bold text-on-primary-fixed truncate">
          {state.navDetail || `Heading to ${state.activeGoal.label}`}
        </span>
        <span className="font-mono font-bold text-primary shrink-0 ml-2">
          {progressPct}% • {state.remainingMeters.toFixed(1)}m
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-white/80 overflow-hidden">
        <div
          className="h-full rounded-full bg-primary-container transition-all duration-300"
          style={{ width: `${Math.max(6, progressPct)}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="flex flex-col w-full max-w-md mx-auto px-margin space-y-4">
      {/* Interactive Map Canvas Card (supports Fullscreen) */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-[100] bg-surface-container-lowest p-4 pt-safe pb-safe flex flex-col overflow-hidden'
            : 'relative w-full rounded-2xl bg-surface-container-lowest p-4 shadow-kh-card border border-slate-200/70 overflow-hidden'
        }
      >
        {/* Map Top HUD Bar */}
        <div className="flex items-center justify-between gap-2 mb-2.5 z-10 relative shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full shadow-sm shrink-0 ${
              kennyOnline && connectionMode === 'lan'
                ? 'bg-sky-100 text-sky-900 border border-sky-300/70'
                : kennyOnline
                  ? 'bg-primary-fixed/60 text-on-primary-fixed'
                  : 'bg-error-container text-on-error-container'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                kennyOnline && connectionMode === 'lan'
                  ? 'bg-sky-600 animate-pulse'
                  : kennyOnline
                    ? 'bg-primary-container animate-pulse'
                    : 'bg-error'
              }`}
            />
            <span className="text-[10px] tracking-wide uppercase font-bold">
              {kennyOnline && connectionMode === 'lan'
                ? 'KENNY LAN • Direct Wi-Fi'
                : kennyOnline
                  ? 'KENNY Online • Room Map'
                  : !internetOnline
                    ? 'Offline • No Internet/LAN'
                    : 'KENNY Offline'}
            </span>
          </span>

          <div className="flex items-center gap-1.5 min-w-0">
            {(state?.walkingPeople?.length ?? 0) > 0 && (
              <div
                title="Walking people detected by LiDAR"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-orange-100 text-orange-900 border border-orange-300/80 text-[10px] font-bold shadow-sm shrink-0"
              >
                <span className="material-symbols-outlined text-[14px] text-orange-600">
                  directions_walk
                </span>
                <span>
                  {state?.walkingPeople?.length} Walking
                </span>
              </div>
            )}
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-[11px] shadow-sm min-w-0">
              <span className="material-symbols-outlined text-[15px] text-primary shrink-0">
                explore
              </span>
              <span className="font-bold truncate">{statusPillText}</span>
            </div>
            {isFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                aria-label="Exit fullscreen map"
                title="Exit Fullscreen"
                className="w-8 h-8 rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">fullscreen_exit</span>
              </button>
            )}
          </div>
        </div>

        {/* Architectural Floor Plan / Live SLAM Occupancy SVG */}
        <div
          className={
            isFullscreen
              ? 'relative w-full flex-1 min-h-0 rounded-xl bg-surface-container-low overflow-hidden'
              : 'relative w-full aspect-[4/3] rounded-xl bg-surface-container-low overflow-hidden'
          }
        >
          <svg
            ref={svgRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onWheel={handleWheel}
            className={`w-full h-full select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            fill="none"
            viewBox="0 0 400 300"
            preserveAspectRatio="xMidYMid meet"
            xmlns="http://www.w3.org/2000/svg"
            role="application"
            aria-label="KENNY 2D LiDAR SLAM map. Drag to pan, pinch or scroll to zoom, tap to drop or remove a pinpoint."
          >
            <defs>
              <pattern height="16" id="kh-slam-grid" patternUnits="userSpaceOnUse" width="16">
                <path
                  d="M 16 0 L 0 0 0 16"
                  fill="none"
                  stroke="#bbcabf"
                  strokeOpacity="0.45"
                  strokeWidth="0.6"
                />
                <circle cx="0" cy="0" fill="#6c7a71" fillOpacity="0.35" r="0.8" />
              </pattern>
              <radialGradient
                id="kh-sweep-cone"
                cx="0"
                cy="0"
                r="115"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#00f5d4" stopOpacity="0.45" />
                <stop offset="50%" stopColor="#10b981" stopOpacity="0.18" />
                <stop offset="90%" stopColor="#00bbf9" stopOpacity="0.05" />
                <stop offset="100%" stopColor="#00f5d4" stopOpacity="0" />
              </radialGradient>
              <filter id="kh-laser-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Static Base Background */}
            <rect fill="#eff4ff" height="100%" width="100%" />

            {/* Pan & Zoom Transform Group */}
            <g transform={`translate(${view.x.toFixed(1)}, ${view.y.toFixed(1)}) scale(${view.scale.toFixed(3)})`}>
              <rect fill="url(#kh-slam-grid)" x="-400" y="-300" width="1200" height="900" />

              {/* Custom Uploaded Map Image if provided */}
              {map?.imageDataUrl && (
                <image
                  href={map.imageDataUrl}
                  x="0"
                  y="0"
                  width="400"
                  height="300"
                  preserveAspectRatio="xMidYMid meet"
                  opacity="0.9"
                />
              )}

              {/* Mapped Room Free-Space Zones */}
              {map?.rooms.map((room) => {
                const hasPoly = Array.isArray(room.points) && room.points.length >= 3;
                const polyStr = hasPoly
                  ? room.points!.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`).join(' ')
                  : '';
                const labelX = hasPoly
                  ? toSvgX(room.centerX ?? room.x + room.w / 2)
                  : toSvgX(room.x + 0.35);
                const labelY = hasPoly
                  ? toSvgY(room.centerY ?? room.y + room.h / 2)
                  : toSvgY(room.y + 0.75);
                const rx0 = toSvgX(room.x);
                const ry0 = isRosFrame ? toSvgY(room.y + room.h) : toSvgY(room.y);
                const rw = Math.max(4, room.w * scale);
                const rh = Math.max(4, room.h * scale);

                return (
                  <g key={room.id}>
                    {hasPoly ? (
                      <polygon
                        points={polyStr}
                        fill="#ffffff"
                        fillOpacity="0.93"
                        stroke="#10b981"
                        strokeOpacity="0.45"
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <rect
                        x={rx0}
                        y={ry0}
                        width={rw}
                        height={rh}
                        rx="4"
                        fill="#ffffff"
                        fillOpacity="0.88"
                        stroke="#10b981"
                        strokeDasharray="3 3"
                        strokeOpacity="0.4"
                        strokeWidth="0.9"
                      />
                    )}
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor={hasPoly ? 'middle' : 'start'}
                      fill="#4b5e54"
                      fontSize="8.5"
                      fontWeight="700"
                      letterSpacing="0.8"
                    >
                      {room.name.toUpperCase()}
                    </text>
                    {hasPoly && typeof room.areaSqm === 'number' && room.areaSqm > 0.5 && (
                      <text
                        x={labelX}
                        y={labelY + 10}
                        textAnchor="middle"
                        fill="#7b8f84"
                        fontSize="6.8"
                        fontWeight="600"
                      >
                        {room.areaSqm.toFixed(1)} m²
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Scanned Obstacles / Furniture Blocks */}
              {map?.obstacles.map((obs, idx) => {
                const hasPoly = Array.isArray(obs.points) && obs.points.length >= 3;
                const ox0 = toSvgX(obs.x);
                const oy0 = isRosFrame ? toSvgY(obs.y + obs.h) : toSvgY(obs.y);
                const ow = Math.max(5, obs.w * scale);
                const oh = Math.max(5, obs.h * scale);
                return (
                  <g key={`obs-${idx}`}>
                    {hasPoly ? (
                      <polygon
                        points={obs
                          .points!.map((p) => `${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`)
                          .join(' ')}
                        fill="#dce8fb"
                        fillOpacity="0.92"
                        stroke="#006c49"
                        strokeOpacity="0.42"
                        strokeWidth="1.1"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <rect
                        x={ox0}
                        y={oy0}
                        width={ow}
                        height={oh}
                        rx="4"
                        fill="#dce8fb"
                        fillOpacity="0.92"
                        stroke="#006c49"
                        strokeOpacity="0.42"
                        strokeWidth="1.1"
                      />
                    )}
                    {obs.label && (
                      <text
                        x={ox0 + ow / 2}
                        y={oy0 + oh / 2 + 2.5}
                        textAnchor="middle"
                        fill="#3c4a42"
                        fontSize="7"
                        fontWeight="600"
                      >
                        {obs.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Crisp Architectural Wall Segments */}
              {map?.wallSegments && map.wallSegments.length > 0 && (
                <g>
                  {map.wallSegments
                    .filter((seg) => seg.kind === 'frontier')
                    .map((seg, idx) => (
                      <line
                        key={`wfront-${idx}`}
                        x1={toSvgX(seg.x1)}
                        y1={toSvgY(seg.y1)}
                        x2={toSvgX(seg.x2)}
                        y2={toSvgY(seg.y2)}
                        stroke="#7aa595"
                        strokeOpacity="0.7"
                        strokeWidth="1.2"
                        strokeDasharray="4 3"
                        strokeLinecap="round"
                      />
                    ))}
                  {map.wallSegments
                    .filter((seg) => seg.kind !== 'frontier')
                    .map((seg, idx) => (
                      <line
                        key={`wseg-${idx}`}
                        x1={toSvgX(seg.x1)}
                        y1={toSvgY(seg.y1)}
                        x2={toSvgX(seg.x2)}
                        y2={toSvgY(seg.y2)}
                        stroke="#006c49"
                        strokeOpacity="0.96"
                        strokeWidth={Math.max(4.5, Math.min(8, (seg.thickness ?? 0.16) * scale))}
                        strokeLinecap="round"
                      />
                    ))}
                </g>
              )}

              {/* Scanned LiDAR Perimeter & Interior Wall Blocks */}
              {map?.walls.map((w, idx) => (
                <rect
                  key={`wall-${idx}`}
                  x={toSvgX(w.x)}
                  y={isRosFrame ? toSvgY(w.y + w.h) : toSvgY(w.y)}
                  width={Math.max(2.5, w.w * scale)}
                  height={Math.max(2.5, w.h * scale)}
                  rx="1.5"
                  fill="#006c49"
                  fillOpacity="0.88"
                />
              ))}

              {/* Base Docking Station */}
              <g transform={`translate(${toSvgX(dockWp.x)}, ${toSvgY(dockWp.y)})`}>
                <rect
                  fill="#ffddb8"
                  fillOpacity="0.85"
                  height="20"
                  rx="5"
                  stroke="#fea619"
                  strokeWidth="1.5"
                  width="20"
                  x="-10"
                  y="-10"
                />
                <circle cx="0" cy="0" fill="#855300" r="3" />
                <text
                  fill="#855300"
                  fontSize="7.5"
                  fontWeight="800"
                  letterSpacing="0.6"
                  textAnchor="middle"
                  x="0"
                  y="18"
                >
                  BASE
                </text>
              </g>

              {/* Planned / Active Odometry Trajectory */}
              {pathD && (
                <path
                  d={pathD}
                  fill="none"
                  stroke="#10b981"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                />
              )}

              {/* Active Synced Goal Marker */}
              {state?.activeGoal && state.activeGoal.status !== 'canceled' && (
                <g
                  transform={`translate(${toSvgX(state.activeGoal.x)}, ${toSvgY(state.activeGoal.y)})`}
                >
                  <circle
                    cx="0"
                    cy="0"
                    r="11"
                    fill="#10b981"
                    fillOpacity="0.2"
                    stroke="#10b981"
                    strokeWidth="1.5"
                  />
                  <circle cx="0" cy="0" r="3.5" fill="#006c49" />
                </g>
              )}

              {/* Draft Pinpoint Dropped by User (tap again to remove) */}
              {draftPin && (
                <g transform={`translate(${toSvgX(draftPin.x)}, ${toSvgY(draftPin.y)})`}>
                  <circle
                    cx="0"
                    cy="0"
                    r="14"
                    fill="#10b981"
                    fillOpacity="0.22"
                    className="animate-ping"
                  />
                  <circle cx="0" cy="0" r="7" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
                  <circle cx="0" cy="0" r="2.5" fill="#ffffff" />
                  <text
                    x="0"
                    y="-11"
                    textAnchor="middle"
                    fill="#006c49"
                    fontSize="8"
                    fontWeight="800"
                  >
                    PIN
                  </text>
                </g>
              )}

              {/* LiDAR-Detected Walking People (moving clusters in map frame) */}
              {(state?.walkingPeople ?? []).map((person) => {
                const px = toSvgX(person.x);
                const py = toSvgY(person.y);
                const vxEnd = toSvgX(person.x + person.vx * 0.65);
                const vyEnd = toSvgY(person.y + person.vy * 0.65);
                return (
                  <g key={person.id} className="pointer-events-none">
                    {/* Velocity direction vector */}
                    {(Math.abs(person.vx) > 0.05 || Math.abs(person.vy) > 0.05) && (
                      <line
                        x1={px}
                        y1={py}
                        x2={vxEnd}
                        y2={vyEnd}
                        stroke="#ea580c"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray="3 2"
                      />
                    )}
                    {/* Pulsing walking-person radar ring */}
                    <circle
                      cx={px}
                      cy={py}
                      r="13"
                      fill="#f97316"
                      fillOpacity="0.22"
                      className="animate-ping"
                    />
                    <circle
                      cx={px}
                      cy={py}
                      r="7.5"
                      fill="#ea580c"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    {/* Simple person head/shoulders glyph */}
                    <circle cx={px} cy={py - 2.2} r="1.8" fill="#ffffff" />
                    <path
                      d={`M ${px - 3} ${py + 3.2} Q ${px} ${py + 0.2} ${px + 3} ${py + 3.2}`}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <text
                      x={px}
                      y={py - 11}
                      textAnchor="middle"
                      fill="#9a3412"
                      fontSize="7.5"
                      fontWeight="800"
                    >
                      WALK {person.speed.toFixed(1)}m/s
                    </text>
                  </g>
                );
              })}

              {/* LiDAR Dynamic Scan Cone & Pulse Rings centered on KENNY */}
              <g transform={`translate(${rx}, ${ry})`} className="pointer-events-none">
                <circle cx="0" cy="0" fill="none" stroke="#00f5d4" className="animate-lidar-wave" />
                <circle
                  cx="0"
                  cy="0"
                  fill="none"
                  stroke="#10b981"
                  className="animate-lidar-wave-delayed"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="42"
                  fill="none"
                  stroke="#00f5d4"
                  strokeDasharray="2 4"
                  strokeOpacity="0.35"
                  strokeWidth="1"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="76"
                  fill="none"
                  stroke="#00bbf9"
                  strokeDasharray="3 5"
                  strokeOpacity="0.28"
                  strokeWidth="1"
                />
                <g className="animate-lidar-rotate">
                  <path
                    d="M 0 0 L 82 -68 L 102 -28 Z"
                    fill="url(#kh-sweep-cone)"
                    opacity="0.75"
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2="104"
                    y2="-24"
                    stroke="#00f5d4"
                    strokeWidth="2"
                    strokeLinecap="round"
                    filter="url(#kh-laser-glow)"
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2="104"
                    y2="-24"
                    stroke="#ffffff"
                    strokeWidth="0.8"
                    strokeLinecap="round"
                  />
                  <circle cx="104" cy="-24" r="2.2" fill="#ffffff" filter="url(#kh-laser-glow)" />
                </g>
              </g>

              {/* Robot Pose & Heading Marker (KENNY SLAM Node) */}
              <g transform={`translate(${rx}, ${ry})`} className="pointer-events-none">
                <circle className="animate-ping" cx="0" cy="0" fill="#00f5d4" fillOpacity="0.3" r="14" />
                <circle cx="0" cy="0" fill="#006c49" r="10.5" stroke="#ffffff" strokeWidth="2.2" />
                <polygon
                  fill="#00f5d4"
                  points="0,-8.5 3.5,-2 -3.5,-2"
                  transform={`rotate(${svgHeadingDeg})`}
                />
                <circle cx="0" cy="0" fill="#00f5d4" r="3" />
              </g>
            </g>
          </svg>

          {/* Top-Left Fullscreen & Zoom Controls */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1 z-10">
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Map'}
              className="w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur shadow-sm flex items-center justify-center text-on-surface active:scale-95 transition-transform hover:bg-surface-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isFullscreen ? 'fullscreen_exit' : 'fullscreen'}
              </span>
            </button>
            {isViewTransformed && (
              <button
                type="button"
                onClick={resetView}
                title="Reset pan & zoom"
                aria-label="Reset pan and zoom"
                className="px-2.5 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur shadow-sm flex items-center gap-1 text-on-surface text-[10px] font-bold active:scale-95 transition-transform hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px] text-primary">
                  center_focus_strong
                </span>
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Top-Right LiDAR Resolution & Rate Badges */}
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-10 pointer-events-none">
            <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest/90 backdrop-blur text-on-surface-variant text-[10px] font-bold border border-outline-variant/40 shadow-sm">
              Res: {Math.round((map?.resolution ?? 0.05) * 100)}cm/grid
            </span>
            <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest/90 backdrop-blur text-primary text-[10px] font-bold border border-outline-variant/40 shadow-sm flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" />
              15 Hz
            </span>
          </div>

          {/* Bottom-Left Room Quick-Jump Tags */}
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 z-10">
            {quickRoomWps.map((wp, idx) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => onTargetWaypoint(wp)}
                className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur text-on-surface text-[11px] font-semibold shadow-sm active:scale-95 transition-transform flex items-center gap-1 hover:bg-surface-container cursor-pointer max-w-[100px]"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    idx === 0 ? 'bg-primary' : 'bg-secondary-container'
                  }`}
                />
                <span className="truncate">{wp.name}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={onSendToDock}
              className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur text-on-surface text-[11px] font-semibold shadow-sm active:scale-95 transition-transform flex items-center gap-1 hover:bg-surface-container cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
              Dock
            </button>
          </div>

          {/* Bottom-Right Zoom & Resync Controls */}
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 z-10">
            <button
              type="button"
              onClick={() => zoomAtSvgPoint(1.25, 200, 150)}
              title="Zoom in"
              aria-label="Zoom in"
              className="w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur shadow-sm flex items-center justify-center text-on-surface active:scale-95 transition-transform hover:bg-surface-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
            </button>
            <button
              type="button"
              onClick={() => zoomAtSvgPoint(0.8, 200, 150)}
              title="Zoom out"
              aria-label="Zoom out"
              className="w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur shadow-sm flex items-center justify-center text-on-surface active:scale-95 transition-transform hover:bg-surface-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">remove</span>
            </button>
            <button
              type="button"
              onClick={onResync}
              title="Resync SLAM Map"
              aria-label="Resync SLAM Map"
              className="w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur shadow-sm flex items-center justify-center text-on-surface active:scale-95 transition-transform hover:bg-surface-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">restart_alt</span>
            </button>
            {onResetMap && (
              <button
                type="button"
                disabled={resettingMap}
                onClick={() => {
                  if (!confirmResetMap) {
                    setConfirmResetMap(true);
                    return;
                  }
                  setConfirmResetMap(false);
                  resetView();
                  onResetMap();
                }}
                title={confirmResetMap ? 'Tap again to confirm map reset' : 'Reset SLAM Map'}
                aria-label={confirmResetMap ? 'Confirm reset SLAM map' : 'Reset SLAM map'}
                className={
                  confirmResetMap
                    ? 'px-2.5 h-8 rounded-full bg-error text-on-error shadow-sm flex items-center gap-1 text-[10px] font-bold active:scale-95 transition-all cursor-pointer disabled:opacity-60'
                    : 'w-8 h-8 rounded-full bg-surface-container-lowest/90 backdrop-blur shadow-sm flex items-center justify-center text-error active:scale-95 transition-transform hover:bg-error-container/60 cursor-pointer disabled:opacity-60'
                }
              >
                <span className="material-symbols-outlined text-[17px]">
                  {resettingMap ? 'hourglass_top' : 'delete_sweep'}
                </span>
                {confirmResetMap && <span>Reset Map?</span>}
              </button>
            )}
          </div>
        </div>

        {/* Draft Pin Chip & Progress Bar (shown inside card in both inline and fullscreen modes) */}
        <div className="shrink-0">
          {draftPinChip}
          {navProgressBar}

          {/* Fullscreen Action Buttons */}
          {isFullscreen && (
            <div className="mt-3 flex items-center gap-2">
              {isNavigating ? (
                <button
                  type="button"
                  onClick={onCancelGoal}
                  className="flex-1 min-h-[48px] rounded-full bg-error hover:bg-tertiary text-on-error text-[15px] font-bold flex items-center justify-center gap-2 shadow-kh-emergency active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">stop_circle</span>
                  <span>Emergency Stop</span>
                </button>
              ) : draftPin ? (
                <button
                  type="button"
                  disabled={sending}
                  onClick={onSendGoal}
                  className="flex-1 min-h-[48px] rounded-full bg-primary-container hover:bg-primary text-white text-[15px] font-semibold flex items-center justify-center gap-2 shadow-kh-cta active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">navigation</span>
                  <span>{sending ? 'Sending Goal…' : `Send KENNY to ${pinLabel || 'Pinpoint'}`}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={sending}
                  onClick={onSendToDock}
                  className="flex-1 min-h-[48px] rounded-full bg-surface-container text-on-surface text-[15px] font-semibold flex items-center justify-center gap-2 hover:bg-surface-container-high active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
                    home_pin
                  </span>
                  <span>Send to Dock</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live 4WD Kenny Running / Idle / Debug Animation Card */}
      <KennyRobotAnimation
        isMoving={isRobotMoving}
        isRoaming={isRoaming}
        roamPausedForRequest={roamPausedForRequest}
        status={state?.status ?? 'idle'}
        goalLabel={state?.activeGoal?.label}
        remainingMeters={state?.remainingMeters ?? 0}
        navState={state?.navState}
        navDetail={state?.navDetail}
        missingSensors={state?.missingSensors}
        sensorHealth={state?.sensorHealth}
        hardwareFault={state?.hardwareFault}
        hardwareRecovery={state?.hardwareRecovery}
        findingHardware={findingHardware}
        onFindMissingHardware={onFindMissingHardware}
      />

      {/* Primary Interactive Control Actions (inline mode) */}
      <div className="flex flex-col gap-2 w-full">
        {draftPin ? (
          <button
            type="button"
            disabled={sending}
            onClick={onSendGoal}
            className="w-full min-h-[54px] rounded-full bg-primary-container hover:bg-primary text-white text-[16px] font-semibold flex items-center justify-center gap-2 shadow-kh-cta active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">navigation</span>
            <span>{sending ? 'Sending Goal…' : `Send KENNY to ${pinLabel || 'Pinpoint'}`}</span>
          </button>
        ) : isNavigating ? (
          <button
            type="button"
            onClick={onCancelGoal}
            className="w-full min-h-[54px] rounded-full bg-error hover:bg-tertiary text-on-error text-[16px] font-bold flex items-center justify-center gap-2 shadow-kh-emergency active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">stop_circle</span>
            <span>Emergency Stop</span>
          </button>
        ) : (
          <div className="w-full min-h-[48px] rounded-full bg-surface-container text-on-surface-variant text-[13px] font-semibold flex items-center justify-center gap-2 px-4">
            <span className="material-symbols-outlined text-[18px] text-primary">touch_app</span>
            <span>Tap map to drop a pin • Drag to pan</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 w-full">
          <button
            type="button"
            disabled={sending}
            onClick={onToggleRoaming}
            aria-pressed={isRoaming}
            className={`w-full min-h-[50px] rounded-full text-[15px] font-semibold flex items-center justify-center gap-2 shadow-kh-card border active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer ${
              isRoaming
                ? 'bg-primary text-white border-primary shadow-kh-cta'
                : 'bg-surface-container-lowest text-on-surface border-slate-200/70 hover:bg-surface-container-low'
            }`}
          >
            <span
              className={`material-symbols-outlined text-[20px] ${
                isRoaming ? 'text-primary-fixed animate-spin-slow' : 'text-primary'
              }`}
            >
              explore
            </span>
            <span>{isRoaming ? 'Roaming: ON' : 'Roam Mode'}</span>
          </button>

          <button
            type="button"
            disabled={sending}
            onClick={onSendToDock}
            className="w-full min-h-[50px] rounded-full bg-surface-container-lowest text-on-surface text-[15px] font-semibold flex items-center justify-center gap-2 shadow-kh-card border border-slate-200/70 hover:bg-surface-container-low active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              home_pin
            </span>
            <span>Send to Dock</span>
          </button>
        </div>
      </div>
    </div>
  );
}

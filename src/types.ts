export interface Pose2D {
  x: number; // meters in map frame
  y: number; // meters in map frame
  yaw: number; // radians
}

export interface Point2D {
  x: number;
  y: number;
}

export interface MapRoom {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  points?: Point2D[]; // architectural room polygon vertices in map meters
  centerX?: number;
  centerY?: number;
  areaSqm?: number;
}

export interface MapObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  points?: Point2D[];
}

export interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind?: 'wall' | 'frontier';
  thickness?: number;
}

export interface SavedMap {
  id: string;
  name: string;
  resolution: number; // meters per cell/pixel
  widthMeters: number;
  heightMeters: number;
  origin: [number, number, number];
  coordinateFrame?: 'ros' | 'screen';
  updatedAt: string;
  imageDataUrl?: string | null;
  rooms: MapRoom[];
  walls: MapObstacle[];
  wallSegments?: WallSegment[];
  obstacles: MapObstacle[];
}

export type GoalStatus = 'pending' | 'synced' | 'navigating' | 'reached' | 'canceled';

export interface NavGoal {
  id: string;
  x: number;
  y: number;
  yaw: number;
  label: string;
  sourceDevice: string;
  createdAt: string;
  syncedBackAt: string;
  status: GoalStatus;
  distanceMeters?: number;
  isRoam?: boolean;
}

export interface Waypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  yaw: number;
  category: 'dock' | 'room' | 'custom';
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  direction: 'outbound' | 'inbound' | 'robot';
  title: string;
  detail: string;
  status: 'ok' | 'info' | 'warn';
}

export interface HardwareRecoveryState {
  status: 'idle' | 'searching' | 'fixed' | 'autofix_triggered' | 'error' | string;
  target?: string[];
  codes?: string[];
  message: string;
  updatedAt: string;
}

export interface WalkingPerson {
  id: string;
  x: number; // meters in map frame
  y: number; // meters in map frame
  vx: number; // m/s
  vy: number; // m/s
  speed: number; // m/s
  distance: number; // meters from Kenny
  width?: number; // cluster width in meters
  confidence?: number;
}

export interface KennyState {
  robotName: string;
  online: boolean;
  robotConnected?: boolean;
  connectionMode?: 'cloud' | 'lan';
  lanUrls?: string[];
  armed?: boolean;
  roaming?: boolean;
  roamPausedForRequest?: boolean;
  navState?: string;
  navDetail?: string;
  missingSensors?: string[];
  sensorHealth?: Record<string, boolean | string>;
  hardwareFault?: string | null;
  hardwareRecovery?: HardwareRecoveryState | null;
  walkingPeople?: WalkingPerson[];
  battery: number;
  status: 'idle' | 'navigating' | 'reached' | 'canceled';
  pose: Pose2D;
  userPose: Pose2D;
  activeGoal: NavGoal | null;
  plannedPath: Array<{ x: number; y: number }>;
  progress: number; // 0 to 1
  remainingMeters: number;
  waypoints: Waypoint[];
  syncLog: SyncLogEntry[];
  lastUpdatedAt: string;
}

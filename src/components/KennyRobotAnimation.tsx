import type { HardwareRecoveryState } from '../types';

interface KennyRobotAnimationProps {
  isMoving: boolean;
  isRoaming: boolean;
  roamPausedForRequest: boolean;
  status: 'idle' | 'navigating' | 'reached' | 'canceled';
  goalLabel?: string | null;
  remainingMeters?: number;
  navState?: string;
  navDetail?: string;
  missingSensors?: string[];
  sensorHealth?: Record<string, boolean | string>;
  hardwareFault?: string | null;
  hardwareRecovery?: HardwareRecoveryState | null;
  findingHardware?: boolean;
  onFindMissingHardware?: (missingItems: string[], missingCodes: string[]) => void;
}

interface MissingHardwareItem {
  raw: string;
  name: string;
  code: string; // 3-letter uppercase hint
}

const HARDWARE_LABEL_MAP: Record<string, string> = {
  lidar: 'LiDAR',
  rplidar: 'LiDAR',
  ldr: 'LiDAR',
  left_esp32: 'Left ESP32',
  'left esp32': 'Left ESP32',
  left_wheel: 'Left ESP32',
  'left wheel': 'Left ESP32',
  left_motor: 'Left ESP32',
  lmc: 'Left ESP32',
  right_esp32: 'Right ESP32',
  'right esp32': 'Right ESP32',
  right_wheel: 'Right ESP32',
  'right wheel': 'Right ESP32',
  right_motor: 'Right ESP32',
  rmc: 'Right ESP32',
  mcu: 'Microcontroller',
  microcontroller: 'Microcontroller',
  esp32: 'ESP32',
  esp: 'ESP32',
  arduino: 'Arduino',
  ard: 'Arduino',
  stm32: 'STM32',
  stm: 'STM32',
  imu: 'IMU',
  camera: 'Camera',
  cam: 'Camera',
  rgb: 'Camera',
  depth: 'Depth Camera',
  astra: 'Depth Camera',
  dep: 'Depth Camera',
  ultrasonic: 'Ultrasonic',
  sonar: 'Ultrasonic',
  usr: 'Ultrasonic',
  motor: 'Motor Driver',
  motors: 'Motor Driver',
  mtr: 'Motor Driver',
  encoder: 'Encoder',
  encoders: 'Encoders',
  enc: 'Encoders',
  servo: 'Gesture Servo',
  gesture: 'Gesture Servo',
  gesture_servo: 'Gesture Servo',
  srv: 'Gesture Servo',
  serial: 'Serial / MCU',
  ser: 'Serial / MCU',
  ekf: 'EKF',
  ros: 'ROS Mapping',
  mapping: 'ROS Mapping',
  debugger: 'Nav Bridge',
  nav: 'Nav Bridge',
  i2c: 'I2C Bus',
};

const HARDWARE_CODE_MAP: Record<string, string> = {
  lidar: 'LDR',
  rplidar: 'LDR',
  ldr: 'LDR',
  left_esp32: 'LMC',
  'left esp32': 'LMC',
  left_wheel: 'LMC',
  'left wheel': 'LMC',
  left_motor: 'LMC',
  lmc: 'LMC',
  right_esp32: 'RMC',
  'right esp32': 'RMC',
  right_wheel: 'RMC',
  'right wheel': 'RMC',
  right_motor: 'RMC',
  rmc: 'RMC',
  esp32: 'ESP',
  esp: 'ESP',
  mcu: 'MCU',
  microcontroller: 'MCU',
  arduino: 'ARD',
  ard: 'ARD',
  stm32: 'STM',
  stm: 'STM',
  imu: 'IMU',
  camera: 'CAM',
  cam: 'CAM',
  rgb: 'CAM',
  depth: 'DEP',
  astra: 'DEP',
  dep: 'DEP',
  ultrasonic: 'USR',
  sonar: 'USR',
  usr: 'USR',
  motor: 'MTR',
  motors: 'MTR',
  'motor driver': 'MTR',
  mtr: 'MTR',
  encoder: 'ENC',
  encoders: 'ENC',
  enc: 'ENC',
  servo: 'SRV',
  gesture: 'SRV',
  gesture_servo: 'SRV',
  'gesture servo': 'SRV',
  srv: 'SRV',
  serial: 'SER',
  'serial / mcu': 'SER',
  ser: 'SER',
  ekf: 'EKF',
  ros: 'ROS',
  mapping: 'ROS',
  'ros mapping': 'ROS',
  debugger: 'NAV',
  nav: 'NAV',
  'nav bridge': 'NAV',
  i2c: 'I2C',
  'i2c bus': 'I2C',
};

function formatHardwareName(raw: string): string {
  const trimmed = raw.trim();
  const key = trimmed.toLowerCase();
  const mapped = HARDWARE_LABEL_MAP[key];
  if (mapped) return mapped;
  return trimmed
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getHardwareThreeLetterHint(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (HARDWARE_CODE_MAP[key]) return HARDWARE_CODE_MAP[key];

  // Substring checks for descriptive names like "left wheel esp32"
  if (key.includes('lidar')) return 'LDR';
  if (key.includes('left') && (key.includes('esp') || key.includes('wheel') || key.includes('motor'))) return 'LMC';
  if (key.includes('right') && (key.includes('esp') || key.includes('wheel') || key.includes('motor'))) return 'RMC';
  if (key.includes('esp32') || key.includes('esp')) return 'ESP';
  if (key.includes('arduino')) return 'ARD';
  if (key.includes('stm32')) return 'STM';
  if (key.includes('microcontroller') || /\bmcu\b/.test(key)) return 'MCU';
  if (key.includes('imu')) return 'IMU';
  if (key.includes('depth') || key.includes('astra')) return 'DEP';
  if (key.includes('cam') || key.includes('rgb')) return 'CAM';
  if (key.includes('servo') || key.includes('gesture')) return 'SRV';
  if (key.includes('ultra') || key.includes('sonar')) return 'USR';
  if (key.includes('encod')) return 'ENC';
  if (key.includes('motor') || key.includes('wheel')) return 'MTR';
  if (key.includes('serial')) return 'SER';
  if (key.includes('i2c')) return 'I2C';

  // Fallback: derive a 3-letter uppercase hint from words or consonants
  const words = key.replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean);
  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  }
  const letters = key.replace(/[^a-z0-9]/g, '').toUpperCase();
  if (letters.length >= 3) {
    return letters.slice(0, 3);
  }
  return (letters + 'HWD').slice(0, 3);
}

function detectMissingHardware({
  navState,
  navDetail,
  missingSensors,
  sensorHealth,
  hardwareFault,
}: Pick<
  KennyRobotAnimationProps,
  'navState' | 'navDetail' | 'missingSensors' | 'sensorHealth' | 'hardwareFault'
>): {
  needsDebugging: boolean;
  missingItems: MissingHardwareItem[];
  faultMessage: string | null;
} {
  const byCode = new Map<string, MissingHardwareItem>();
  const addItem = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const code = getHardwareThreeLetterHint(trimmed);
    if (!byCode.has(code)) {
      byCode.set(code, {
        raw: trimmed,
        name: formatHardwareName(trimmed),
        code,
      });
    }
  };

  if (Array.isArray(missingSensors)) {
    for (const item of missingSensors) {
      if (item && item.trim()) addItem(item);
    }
  }

  if (sensorHealth && typeof sensorHealth === 'object') {
    for (const [key, value] of Object.entries(sensorHealth)) {
      if (
        value === false ||
        (typeof value === 'string' &&
          /missing|offline|error|fail|disconnect|timeout|fault|not.?found/i.test(value))
      ) {
        addItem(key);
      }
    }
  }

  const stateFault =
    typeof navState === 'string' &&
    /error|fault|missing|sensor|mcu|hardware|debug|waiting_hardware/i.test(navState);

  const detailFault =
    typeof navDetail === 'string' &&
    /missing|no lidar|no sensor|sensor.*(fail|error|offline|disconnect|missing)|microcontroller|esp32|arduino|stm32|\bmcu\b|serial.*(fail|error|disconnect|lost)|check.*(sensor|bridge|mcu|lidar|motor)|searching for robot components/i.test(
      navDetail
    );

  const explicitFault = typeof hardwareFault === 'string' && hardwareFault.trim().length > 0;

  // If a fault text exists without structured missingSensors, infer 3-letter hints from text
  if (byCode.size === 0 && (explicitFault || detailFault)) {
    const combined = `${hardwareFault || ''} ${navDetail || ''}`.toLowerCase();
    if (combined.includes('lidar')) addItem('LiDAR');
    if (combined.includes('left esp32') || combined.includes('left wheel')) addItem('Left ESP32');
    if (combined.includes('right esp32') || combined.includes('right wheel')) addItem('Right ESP32');
    if (combined.includes('imu')) addItem('IMU');
    if (combined.includes('camera') || combined.includes('rgb')) addItem('Camera');
    if (combined.includes('arduino')) addItem('Arduino');
    if (combined.includes('servo')) addItem('Gesture Servo');
    if (combined.includes('esp32') && !byCode.has('LMC') && !byCode.has('RMC')) addItem('ESP32');
    if (/\bmcu\b|microcontroller/.test(combined)) addItem('MCU');
    if (byCode.size === 0) addItem('HWD');
  }

  const missingItems = Array.from(byCode.values());
  const needsDebugging = missingItems.length > 0 || explicitFault || stateFault || detailFault;

  const faultMessage = explicitFault
    ? hardwareFault!.trim()
    : detailFault && navDetail
      ? navDetail.trim()
      : null;

  return { needsDebugging, missingItems, faultMessage };
}

function WheelSvg({
  cx,
  cy,
  r,
  spinning,
  farSide = false,
}: {
  cx: number;
  cy: number;
  r: number;
  spinning: boolean;
  farSide?: boolean;
}) {
  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={farSide ? 0.68 : 1}>
      <g className={spinning ? 'animate-kenny-wheel' : undefined}>
        {/* Outer rubber tire */}
        <circle
          cx="0"
          cy="0"
          r={r}
          fill={farSide ? '#1e293b' : '#0f172a'}
          stroke={farSide ? '#334155' : '#1e293b'}
          strokeWidth="1.5"
        />
        {/* Tire tread notches */}
        <circle
          cx="0"
          cy="0"
          r={r - 1}
          fill="none"
          stroke={farSide ? '#475569' : '#334155'}
          strokeWidth="2.2"
          strokeDasharray="3 3"
        />
        {/* Inner rim */}
        <circle
          cx="0"
          cy="0"
          r={r * 0.56}
          fill={farSide ? '#475569' : '#e2e8f0'}
          stroke="#006c49"
          strokeWidth="1.2"
        />
        {/* 4WD spokes so rotation is unmistakable */}
        <line
          x1={-r * 0.48}
          y1="0"
          x2={r * 0.48}
          y2="0"
          stroke={farSide ? '#0f172a' : '#006c49'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="0"
          y1={-r * 0.48}
          x2="0"
          y2={r * 0.48}
          stroke={farSide ? '#0f172a' : '#006c49'}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Center hub cap */}
        <circle cx="0" cy="0" r={r * 0.22} fill={farSide ? '#10b981' : '#00f5d4'} />
      </g>
    </g>
  );
}

export function KennyRobotAnimation({
  isMoving,
  isRoaming,
  roamPausedForRequest,
  status,
  goalLabel,
  remainingMeters = 0,
  navState,
  navDetail,
  missingSensors,
  sensorHealth,
  hardwareFault,
  hardwareRecovery,
  findingHardware = false,
  onFindMissingHardware,
}: KennyRobotAnimationProps) {
  const { needsDebugging, missingItems, faultMessage } = detectMissingHardware({
    navState,
    navDetail,
    missingSensors,
    sensorHealth,
    hardwareFault,
  });

  const missingNames = missingItems.map((item) => item.name);
  const missingCodes = missingItems.map((item) => item.code);
  const recoveryStatus = findingHardware ? 'searching' : hardwareRecovery?.status || 'idle';
  const isSearchingHardware = recoveryStatus === 'searching';
  const isAutoFixTriggered = recoveryStatus === 'autofix_triggered';
  const canTriggerFind = needsDebugging && Boolean(onFindMissingHardware) && !isSearchingHardware;

  const handleFindClick = () => {
    if (!canTriggerFind || !onFindMissingHardware) return;
    onFindMissingHardware(
      missingNames.length > 0 ? missingNames : ['Hardware'],
      missingCodes.length > 0 ? missingCodes : ['HWD']
    );
  };

  const isDriving = isMoving && !needsDebugging;
  const isIdle = !isDriving && !needsDebugging;

  let badgeText = 'STANDBY';
  let badgeClass = 'bg-surface-container text-on-surface-variant';
  let subtitle = '4WD parked • ready for goal or roam';

  if (needsDebugging) {
    const codeSummary = missingCodes.length > 0 ? missingCodes.slice(0, 3).join(' · ') : 'HWD';
    if (isSearchingHardware) {
      badgeText = `FINDING ${codeSummary}`;
      badgeClass = 'bg-sky-100 text-sky-900 border border-sky-300/80 animate-pulse';
      subtitle = hardwareRecovery?.message || `Searching for missing ${codeSummary} on Pi5…`;
    } else if (isAutoFixTriggered) {
      badgeText = `FIXING ${codeSummary}`;
      badgeClass = 'bg-violet-100 text-violet-900 border border-violet-300/80';
      subtitle = hardwareRecovery?.message || `Auto-fix prompt opened for missing ${codeSummary}`;
    } else {
      badgeText = `MISSING ${codeSummary}`;
      badgeClass = 'bg-amber-100 text-amber-900 border border-amber-300/80';
      if (missingItems.length > 0) {
        subtitle = `Missing ${missingCodes.join(', ')} • tap to find & fix`;
      } else if (faultMessage) {
        subtitle = `Missing ${codeSummary} • ${faultMessage}`;
      } else {
        subtitle = `Missing ${codeSummary} • tap to find & fix`;
      }
    }
  } else if (isDriving) {
    if (isRoaming && !roamPausedForRequest) {
      badgeText = 'ROAMING';
      badgeClass = 'bg-primary-fixed text-on-primary-fixed';
      subtitle = 'Exploring nearby free path';
    } else {
      badgeText = 'EN ROUTE';
      badgeClass = 'bg-primary-fixed text-on-primary-fixed';
      subtitle = goalLabel
        ? `Heading to ${goalLabel}${remainingMeters > 0 ? ` • ${remainingMeters.toFixed(1)}m` : ''}`
        : 'Navigating to set goal';
    }
  } else if (isRoaming && roamPausedForRequest) {
    badgeText = 'WAITING GESTURE';
    badgeClass = 'bg-secondary-fixed text-on-secondary-fixed';
    subtitle = 'Show OK or Like hand gesture to resume roaming';
  } else if (status === 'reached') {
    badgeText = 'DONE';
    badgeClass = 'bg-primary-fixed/60 text-on-primary-fixed';
    subtitle = goalLabel ? `Arrived at ${goalLabel} • 4WD stopped` : 'Goal reached • 4WD stopped';
  } else if (status === 'canceled') {
    badgeText = 'STOPPED';
    badgeClass = 'bg-error-container text-on-error-container';
    subtitle = 'Drive halted • 4WD parked';
  }

  const bodyAnimClass = needsDebugging
    ? 'animate-kenny-debug-tilt'
    : isDriving
      ? 'animate-kenny-bounce'
      : 'animate-kenny-idle-body';

  return (
    <div
      role={canTriggerFind ? 'button' : undefined}
      tabIndex={canTriggerFind ? 0 : undefined}
      onClick={canTriggerFind ? handleFindClick : undefined}
      onKeyDown={
        canTriggerFind
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleFindClick();
              }
            }
          : undefined
      }
      aria-label={
        needsDebugging
          ? `Missing ${missingCodes.join(', ') || 'HWD'}. Tap to find and auto-fix.`
          : undefined
      }
      className={`w-full rounded-2xl bg-surface-container-lowest px-4 py-3 shadow-kh-card border flex items-center gap-3 overflow-hidden transition-all ${
        needsDebugging
          ? isSearchingHardware
            ? 'border-sky-300/90'
            : isAutoFixTriggered
              ? 'border-violet-300/90 cursor-pointer hover:border-violet-400 active:scale-[0.99]'
              : 'border-amber-300/90 cursor-pointer hover:border-amber-400 hover:bg-amber-50/30 active:scale-[0.99]'
          : 'border-slate-200/70'
      }`}
    >
      {/* 4WD Upright Creeper-Silhouette Kenny Robot SVG */}
      <div
        className={`relative w-[132px] h-[82px] shrink-0 rounded-xl border overflow-hidden ${
          needsDebugging
            ? 'bg-amber-50/70 border-amber-200/80'
            : 'bg-surface-container-low/80 border-slate-200/60'
        }`}
      >
        <svg
          viewBox="0 0 156 96"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={
            needsDebugging
              ? 'Kenny 4WD robot missing sensor or microcontroller, needs debugging'
              : isDriving
                ? 'Kenny 4WD robot driving'
                : 'Kenny 4WD robot idling'
          }
        >
          {/* Soft floor shadow */}
          <ellipse
            cx="82"
            cy="84"
            rx="40"
            ry="4.5"
            fill="#0b1c30"
            fillOpacity="0.12"
            className={isIdle ? 'animate-kenny-idle-shadow' : undefined}
          />

          {/* Scrolling floor track (moves when Kenny is running, freezes when stopped) */}
          <line
            x1="6"
            y1="86"
            x2="150"
            y2="86"
            stroke={needsDebugging ? '#d97706' : '#94a3b8'}
            strokeOpacity={needsDebugging ? 0.45 : 1}
            strokeWidth="1.6"
            strokeDasharray="10 8"
            strokeLinecap="round"
            className={isDriving ? 'animate-kenny-road' : undefined}
          />

          {/* Speed streaks behind Kenny when driving */}
          {isDriving && (
            <g>
              <line
                x1="34"
                y1="30"
                x2="16"
                y2="30"
                stroke="#10b981"
                strokeWidth="2"
                strokeLinecap="round"
                className="animate-kenny-streak-1"
              />
              <line
                x1="38"
                y1="46"
                x2="14"
                y2="46"
                stroke="#00f5d4"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="animate-kenny-streak-2"
              />
              <line
                x1="32"
                y1="62"
                x2="18"
                y2="62"
                stroke="#10b981"
                strokeWidth="1.6"
                strokeLinecap="round"
                className="animate-kenny-streak-3"
              />
            </g>
          )}

          {/* Far-side wheels (rear-left & front-left) — visible slightly offset so all 4 wheels show */}
          <WheelSvg cx={63} cy={73} r={9.5} spinning={isDriving} farSide />
          <WheelSvg cx={107} cy={73} r={9.5} spinning={isDriving} farSide />

          {/* Animated Chassis + Tall Upright Creeper-Like Robotic Body */}
          <g className={bodyAnimClass}>
            {/* Lower 4WD drivetrain deck */}
            <rect
              x="49"
              y="62"
              width="66"
              height="13"
              rx="4"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="1.4"
            />
            {/* Drivetrain accent strip */}
            <rect
              x="55"
              y="66.5"
              width="54"
              height="3.2"
              rx="1.6"
              fill={needsDebugging ? '#f59e0b' : '#10b981'}
              fillOpacity="0.85"
            />

            {/* Tall upright boxy torso (creeper-proportioned robot bin body) */}
            <rect
              x="60"
              y="18"
              width="42"
              height="45"
              rx="6"
              fill="#006c49"
              stroke="#00422b"
              strokeWidth="1.6"
            />
            {/* Front beveled armor panel */}
            <rect x="64" y="22" width="34" height="37" rx="4" fill="#10b981" fillOpacity="0.28" />
            {/* Side depth highlight */}
            <rect x="61.5" y="20" width="6" height="41" rx="2.5" fill="#4edea3" fillOpacity="0.22" />

            {/* Hinged Trash Lid on top */}
            <rect
              x="57"
              y="12"
              width="48"
              height="7.5"
              rx="3"
              fill="#0b1c30"
              stroke={needsDebugging ? '#f59e0b' : '#10b981'}
              strokeWidth="1.2"
            />

            {/* Idle LiDAR radar ping ring */}
            {isIdle && (
              <circle
                cx="81"
                cy="9"
                r="3"
                fill="none"
                stroke="#00f5d4"
                className="animate-kenny-lidar-idle"
              />
            )}

            {/* LiDAR Turret Dome on top of lid */}
            <rect
              x="74"
              y="5.5"
              width="14"
              height="7"
              rx="3"
              fill="#1e293b"
              stroke={needsDebugging ? '#f59e0b' : '#00f5d4'}
              strokeWidth="1"
            />
            <circle
              cx="81"
              cy="9"
              r="2.2"
              fill={needsDebugging ? '#f59e0b' : isDriving ? '#00f5d4' : '#6ffbbe'}
              className={isDriving || needsDebugging ? 'animate-pulse' : undefined}
            />

            {/* Upper Sensor Visor / Friendly Robot Eyes (facing forward/right) */}
            <rect x="72" y="25" width="25" height="10" rx="3" fill="#0b1c30" />
            {needsDebugging ? (
              <>
                {/* Quizzical amber debugging eyes */}
                <rect x="76" y="27.2" width="5.5" height="5.2" rx="1.4" fill="#fea619" />
                <rect x="87" y="29.4" width="5.5" height="2.6" rx="1.1" fill="#fea619" />
              </>
            ) : (
              <>
                <rect
                  x="76"
                  y="28"
                  width="5.5"
                  height="4.2"
                  rx="1.2"
                  fill={isDriving ? '#00f5d4' : '#4edea3'}
                  className={isIdle ? 'animate-kenny-idle-eye' : undefined}
                />
                <rect
                  x="87"
                  y="28"
                  width="5.5"
                  height="4.2"
                  rx="1.2"
                  fill={isDriving ? '#00f5d4' : '#4edea3'}
                  className={isIdle ? 'animate-kenny-idle-eye' : undefined}
                />
              </>
            )}

            {/* Subtle robotic chest grille / status bars */}
            <rect
              x="74"
              y="40"
              width="21"
              height="2.4"
              rx="1.2"
              fill={needsDebugging ? '#fbbf24' : '#6ffbbe'}
              fillOpacity="0.7"
              className={isIdle ? 'animate-kenny-chest-pulse' : undefined}
            />
            <rect
              x="74"
              y="45"
              width="16"
              height="2.4"
              rx="1.2"
              fill={needsDebugging ? '#fbbf24' : '#6ffbbe'}
              fillOpacity="0.5"
              className={isIdle ? 'animate-kenny-chest-pulse' : undefined}
            />
            <rect
              x="74"
              y="50"
              width="12"
              height="2.4"
              rx="1.2"
              fill={needsDebugging ? '#fbbf24' : '#6ffbbe'}
              fillOpacity="0.35"
            />

            {/* Front bumper sensor LED */}
            <circle
              cx="113"
              cy="68.5"
              r="2"
              fill={needsDebugging ? '#ef4444' : isDriving ? '#fea619' : '#64748b'}
              className={needsDebugging ? 'animate-pulse' : undefined}
            />
          </g>

          {/* Near-side wheels (rear-right & front-right) — foreground of the 4WD base */}
          <WheelSvg cx={56} cy={76} r={10.5} spinning={isDriving} />
          <WheelSvg cx={100} cy={76} r={10.5} spinning={isDriving} />

          {/* Floating Question Mark Badge when a sensor or microcontroller is missing */}
          {needsDebugging && (
            <g className="animate-kenny-question">
              <circle
                cx="124"
                cy="21"
                r="13.5"
                fill="#f59e0b"
                fillOpacity="0.18"
                className="animate-pulse"
              />
              <circle
                cx="124"
                cy="21"
                r="10.5"
                fill="#fef3c7"
                stroke="#d97706"
                strokeWidth="1.8"
              />
              <text
                x="124"
                y={missingCodes.length === 1 ? '24.2' : '25.5'}
                textAnchor="middle"
                fill="#b45309"
                fontSize={missingCodes.length === 1 ? '8.5' : '14'}
                fontWeight="900"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {missingCodes.length === 1 ? missingCodes[0] : '?'}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Live Motion Status Info */}
      <div className="flex flex-col min-w-0 flex-1 gap-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-on-surface truncate">Kenny 4WD</span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase shrink-0 ${badgeClass}`}
          >
            {needsDebugging ? (
              <span className="text-[11px] leading-none font-black">
                {isSearchingHardware ? '…' : '!'}
              </span>
            ) : (
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isDriving
                    ? 'bg-primary animate-pulse'
                    : isRoaming && roamPausedForRequest
                      ? 'bg-secondary-container animate-pulse'
                      : 'bg-current opacity-60'
                }`}
              />
            )}
            {badgeText}
          </span>
        </div>
        <p className="text-[12px] text-on-surface-variant leading-snug line-clamp-2">{subtitle}</p>
        {needsDebugging && missingItems.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {missingItems.map((item) => (
              <span
                key={item.code}
                title={`Missing ${item.name} — tap to find & fix`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-100/90 text-amber-900 border border-amber-300/80 text-[10px] font-mono font-extrabold tracking-wider"
              >
                {item.code}
              </span>
            ))}
            <span className="text-[10px] font-semibold text-amber-800 ml-auto">
              {isSearchingHardware
                ? 'Finding…'
                : isAutoFixTriggered
                  ? 'Auto-fix sent'
                  : 'Tap to find'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[10px] font-mono text-on-surface-variant/80">
            <span>4-Wheel Drive</span>
            <span>•</span>
            <span className={needsDebugging ? 'text-amber-700 font-bold' : undefined}>
              {needsDebugging
                ? isSearchingHardware
                  ? 'Finding Hardware…'
                  : 'Tap to Find & Fix'
                : isDriving
                  ? 'Motors Active'
                  : 'Motors Idle'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

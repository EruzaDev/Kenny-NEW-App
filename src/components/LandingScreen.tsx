import { useState } from 'react';
import { KennyLogo } from './KennyLogo';

interface LandingScreenProps {
  onOpenApp: () => void;
  tripsCount: number;
  internetOnline: boolean;
  kennyOnline: boolean;
  checkingStatus: boolean;
}

export function LandingScreen({
  onOpenApp,
  tripsCount,
  internetOnline,
  kennyOnline,
  checkingStatus,
}: LandingScreenProps) {
  const [radarIdx, setRadarIdx] = useState(0);

  const radarStates = [
    '15 Hz • 360° Scan',
    '5cm Grid • Locked',
    `${tripsCount}+ Trips • Ready`,
    'LiDAR Quality: 99.4%',
  ];

  const handleCycleRadar = () => {
    setRadarIdx((i) => (i + 1) % radarStates.length);
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#f6faff] text-on-surface flex flex-col">
      {/* Floating Frosted Glass Ambient Color Blobs Background */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-12 -left-20 w-80 h-80 rounded-full bg-gradient-to-tr from-[#10b981]/30 to-[#4edea3]/25 blur-[75px] animate-orb-1" />
        <div className="absolute top-[28%] -right-24 w-80 h-80 rounded-full bg-gradient-to-br from-[#06b6d4]/25 via-[#60a5fa]/20 to-[#6ffbbe]/25 blur-[80px] animate-orb-2" />
        <div className="absolute top-[62%] -left-16 w-80 h-80 rounded-full bg-gradient-to-tr from-[#10b981]/25 via-[#a7f3d0]/30 to-[#38bdf8]/20 blur-[75px] animate-orb-3" />
        <div className="absolute -bottom-16 right-4 w-72 h-72 rounded-full bg-gradient-to-bl from-[#006c49]/20 to-[#6ffbbe]/25 blur-[70px] animate-orb-1" />
      </div>

      {/* Header with Liquid Frosting */}
      <header className="fixed top-0 w-full z-50 pt-safe bg-white/60 backdrop-blur-2xl border-b border-white/70 shadow-[0_4px_20px_rgba(16,185,129,0.05)]">
        <div className="max-w-md mx-auto h-16 px-margin flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <KennyLogo className="w-9 h-9 shrink-0" />
            <span className="text-[20px] font-extrabold tracking-tight text-on-surface drop-shadow-sm">
              KENNY
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenApp}
            className="min-h-[40px] px-4 rounded-full bg-primary/90 hover:bg-primary text-on-primary text-[12px] font-bold flex items-center justify-center shadow-[0_4px_14px_rgba(0,108,73,0.25)] border border-white/30 backdrop-blur-sm transition-all active:scale-95 cursor-pointer"
          >
            Open App
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col justify-center relative w-full max-w-md mx-auto pt-16 pb-safe z-10">
        <div className="flex flex-col w-full px-margin py-8 gap-8">
          {/* Hero Section */}
          <section className="flex flex-col items-center text-center gap-6">
            {/* Live Status Pill */}
            <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-white/70 backdrop-blur-xl border border-white/90 text-on-primary-fixed shadow-[0_4px_15px_rgba(16,185,129,0.08),inset_0_1px_1px_rgba(255,255,255,0.9)]">
              <span className="relative flex h-2.5 w-2.5">
                {kennyOnline && (
                  <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-primary-container opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    checkingStatus
                      ? 'bg-secondary-container animate-pulse'
                      : kennyOnline
                        ? 'bg-primary'
                        : 'bg-error'
                  }`}
                />
              </span>
              <span
                className={`text-[11px] tracking-wider uppercase font-bold ${
                  checkingStatus
                    ? 'text-secondary'
                    : kennyOnline
                      ? 'text-primary'
                      : 'text-error'
                }`}
              >
                {checkingStatus
                  ? 'CHECKING KENNY…'
                  : kennyOnline
                    ? 'KENNY ONLINE • SLAM v2.4'
                    : !internetOnline
                      ? 'OFFLINE • NO INTERNET'
                      : 'KENNY OFFLINE'}
              </span>
            </div>

            {/* Headline & Subtitle */}
            <div className="flex flex-col gap-2 max-w-sm">
              <h1 className="text-[30px] leading-[38px] font-extrabold text-on-surface tracking-tight">
                Meet KENNY.
              </h1>
              <p className="text-[16px] leading-[24px] text-on-surface-variant font-medium">
                Autonomous waste collection robot powered by real-time 2D LiDAR spatial awareness.
              </p>
            </div>

            {/* Stylized Liquid Glass 2D LiDAR Centerpiece with Blinking Kenny Logo */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Interactive LiDAR Scan Ring"
              onClick={handleCycleRadar}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCycleRadar();
                }
              }}
              className="relative w-60 h-60 flex items-center justify-center my-2 cursor-pointer select-none group"
            >
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-primary-container/20 to-sky-400/20 blur-xl group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-2 rounded-full bg-white/60 backdrop-blur-xl border border-white/80 shadow-[0_8px_30px_rgba(0,108,73,0.1),inset_0_2px_4px_rgba(255,255,255,0.9)]" />
              <div className="absolute inset-7 rounded-full bg-gradient-to-b from-primary-fixed/30 to-white/40 border border-white/70" />
              <div className="absolute inset-14 rounded-full bg-gradient-to-tr from-primary-fixed/40 to-emerald-200/40 border border-white/90 shadow-inner" />

              {/* Rotating Sweep SVG */}
              <svg
                aria-hidden="true"
                className="absolute inset-3 w-[calc(100%-1.5rem)] h-[calc(100%-1.5rem)] animate-spin motion-reduce:animate-none"
                fill="none"
                style={{ animationDuration: '4s' }}
                viewBox="0 0 100 100"
              >
                <defs>
                  <linearGradient
                    gradientUnits="userSpaceOnUse"
                    id="landingLidarSweep"
                    x1="50"
                    x2="100"
                    y1="50"
                    y2="20"
                  >
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M50 50 L50 2 A48 48 0 0 1 92 26 Z" fill="url(#landingLidarSweep)" />
                <line
                  stroke="#006c49"
                  strokeLinecap="round"
                  strokeWidth="1.8"
                  x1="50"
                  x2="50"
                  y1="50"
                  y2="2"
                />
              </svg>

              {/* Detected Waypoint Dots */}
              <span
                className="absolute top-10 right-14 w-2.5 h-2.5 rounded-full bg-primary-container shadow-[0_0_8px_#10b981] animate-ping motion-reduce:animate-none"
                style={{ animationDuration: '2.2s' }}
              />
              <span className="absolute bottom-14 left-11 w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981] opacity-80" />

              {/* Center Robot Core with Blinking Kenny Logo */}
              <div className="relative z-10 w-20 h-20 rounded-full bg-white/90 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,108,73,0.22),inset_0_2px_2px_rgba(255,255,255,0.95)] border-2 border-primary-container/40 flex items-center justify-center transition-transform duration-300 group-hover:scale-105 group-active:scale-95">
                <KennyLogo className="w-12 h-12" />
              </div>

              {/* Live Telemetry Micro-Readout Badge */}
              <div className="absolute -bottom-3 px-4 py-1 rounded-full bg-white/80 backdrop-blur-xl border border-white/90 shadow-[0_4px_16px_rgba(0,0,0,0.06),inset_0_1px_1px_rgba(255,255,255,0.95)] text-[11px] font-bold text-primary flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" />
                <span>{radarStates[radarIdx]}</span>
              </div>
            </div>

            {/* Hero CTA */}
            <div className="flex flex-col w-full gap-3 pt-4">
              <button
                type="button"
                onClick={onOpenApp}
                className="w-full min-h-[52px] rounded-full bg-gradient-to-r from-primary to-primary-container text-on-primary text-[16px] font-semibold flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(16,185,129,0.3),inset_0_1.5px_1.5px_rgba(255,255,255,0.4)] border border-white/30 hover:shadow-[0_10px_28px_rgba(16,185,129,0.4)] transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>Launch Dashboard</span>
                <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
              </button>
              <p className="text-[11px] text-on-surface-variant font-medium">
                KENNY • Autonomous Waste Collection Robot
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

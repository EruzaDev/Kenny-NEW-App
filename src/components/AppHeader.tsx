import type { ActiveConnectionMode } from '../lib/api';
import { KennyLogo } from './KennyLogo';

interface AppHeaderProps {
  connected: boolean;
  internetOnline: boolean;
  connectionMode?: ActiveConnectionMode;
  onShowLanding: () => void;
  onResync: () => void;
  syncing: boolean;
}

export function AppHeader({
  connected,
  internetOnline,
  connectionMode = 'offline',
  onShowLanding,
  onResync,
  syncing,
}: AppHeaderProps) {
  const isLan = connectionMode === 'lan' && connected;
  return (
    <header className="fixed top-0 left-0 right-0 w-full z-50 pt-safe bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
      <div className="max-w-md mx-auto h-16 px-margin flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onShowLanding}
            className="flex items-center gap-2 active:scale-95 transition-transform cursor-pointer"
            title="View Landing Page"
          >
            <KennyLogo className="w-8 h-8 shrink-0" />
            <span className="text-[20px] leading-[28px] text-on-surface tracking-tight font-extrabold">
              KENNY
            </span>
          </button>

          <button
            type="button"
            onClick={onResync}
            disabled={syncing}
            title={
              isLan
                ? 'Connected directly to KENNY over LAN / Wi-Fi (no internet needed) — tap to refresh'
                : connected
                  ? 'Internet connected & KENNY is online — tap to refresh'
                  : !internetOnline
                    ? 'No internet or LAN connection — tap to retry'
                    : 'KENNY robot is offline — tap to check status'
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
              isLan
                ? 'bg-sky-100 text-sky-900 border border-sky-300/70'
                : connected
                  ? 'bg-primary-fixed/40 text-on-primary-fixed-variant'
                  : 'bg-error-container text-on-error-container'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isLan
                  ? 'bg-sky-600 animate-pulse'
                  : connected
                    ? 'bg-primary-container animate-pulse'
                    : 'bg-error'
              }`}
            />
            <span className="text-[11px] uppercase tracking-wider font-bold">
              {syncing ? 'Checking' : isLan ? 'LAN Online' : connected ? 'Online' : 'Offline'}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onShowLanding}
          aria-label="Open Kenny overview"
          title="KENNY Overview"
          className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shadow-sm active:scale-95 transition-transform cursor-pointer"
        >
          <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
        </button>
      </div>
    </header>
  );
}

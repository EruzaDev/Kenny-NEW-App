import { useRef, useState } from 'react';
import {
  getApiBase,
  getApiToken,
  getConnectionPreference,
  getLanApiBase,
  scanLanForKenny,
  setApiBase,
  setApiToken,
  setConnectionPreference,
  setLanApiBase,
  type ActiveConnectionMode,
  type ConnectionPreference,
} from '../lib/api';
import type { SavedMap } from '../types';

interface SettingsScreenProps {
  connected: boolean;
  apiConnected: boolean;
  connectionMode?: ActiveConnectionMode;
  map: SavedMap | null;
  onApiBaseChanged: () => void;
  onResync: () => void;
  onUploadMapFile: (file: File, widthMeters: number, heightMeters: number) => void;
  onNotify: (msg: string) => void;
}

export function SettingsScreen({
  connected,
  apiConnected,
  connectionMode = 'offline',
  map,
  onApiBaseChanged,
  onResync,
  onUploadMapFile,
  onNotify,
}: SettingsScreenProps) {
  const [apiUrl, setApiUrl] = useState<string>(() => getApiBase());
  const [lanUrl, setLanUrl] = useState<string>(() => getLanApiBase());
  const [connPref, setConnPref] = useState<ConnectionPreference>(() => getConnectionPreference());
  const [scanningLan, setScanningLan] = useState(false);
  const [authToken, setAuthToken] = useState<string>(() => getApiToken());
  const [showToken, setShowToken] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveApiUrl = () => {
    setApiBase(apiUrl);
    setLanApiBase(lanUrl);
    setLanUrl(getLanApiBase());
    setApiToken(authToken);
    onApiBaseChanged();
    onNotify('API & LAN settings saved');
  };

  const handleChangeConnPref = (pref: ConnectionPreference) => {
    setConnPref(pref);
    setConnectionPreference(pref);
    onApiBaseChanged();
    onResync();
    onNotify(
      pref === 'lan'
        ? 'Switched to Direct LAN / Hotspot mode'
        : pref === 'cloud'
          ? 'Switched to Cloud API mode'
          : 'Auto mode (Cloud with automatic LAN fallback)'
    );
  };

  const handleScanLan = async () => {
    setScanningLan(true);
    try {
      const found = await scanLanForKenny(lanUrl);
      if (found) {
        setLanUrl(found);
        onApiBaseChanged();
        onResync();
        onNotify(`Connected to KENNY over LAN (${found})`);
      } else {
        onNotify('KENNY not found on LAN — check Wi-Fi/hotspot or enter Pi5 IP');
      }
    } finally {
      setScanningLan(false);
    }
  };

  const handleCopy = (value: string, label: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    onNotify(`${label} copied to clipboard`);
  };

  const handleReconnect = () => {
    onResync();
    onApiBaseChanged();
    onNotify('Reconnecting to KENNY API…');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUploadMapFile(file, map?.widthMeters ?? 16, map?.heightMeters ?? 12);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col w-full max-w-md mx-auto px-margin gap-4">
      {/* Header */}
      <div className="flex items-center justify-between mt-1">
        <div className="flex items-center gap-2">
          <h1 className="text-[24px] leading-[32px] font-bold text-on-surface">Settings</h1>
          <span
            className={`w-2 h-2 rounded-full ${
              connected ? 'bg-primary animate-pulse' : 'bg-error'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={handleReconnect}
          className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-high text-primary hover:bg-surface-container-highest transition-all active:scale-95 text-[12px] font-bold shadow-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">sync</span>
          <span>Check Status</span>
        </button>
      </div>

      {/* Gateway Configuration */}
      <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-kh-card border border-slate-200/60 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[16px] text-on-surface font-bold">API Gateway</span>
          <span
            className={`text-[11px] font-bold ${
              connected ? 'text-primary' : 'text-error'
            }`}
          >
            {connected ? 'Online' : 'Offline'}
          </span>
        </div>

        {/* Internet + Robot Presence Indicators */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-surface-container-low rounded-lg py-2 px-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-on-surface-variant">Transport</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
              <span
                className={`w-2 h-2 rounded-full ${
                  connectionMode === 'lan'
                    ? 'bg-sky-600 animate-pulse'
                    : apiConnected
                      ? 'bg-primary'
                      : 'bg-error'
                }`}
              />
              <span
                className={
                  connectionMode === 'lan'
                    ? 'text-sky-700'
                    : apiConnected
                      ? 'text-primary'
                      : 'text-error'
                }
              >
                {connectionMode === 'lan' ? 'Direct LAN' : apiConnected ? 'Cloud' : 'Offline'}
              </span>
            </span>
          </div>
          <div className="bg-surface-container-low rounded-lg py-2 px-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-on-surface-variant">KENNY</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-primary animate-pulse' : 'bg-error'
                }`}
              />
              <span className={connected ? 'text-primary' : 'text-error'}>
                {connected ? 'Online' : 'Offline'}
              </span>
            </span>
          </div>
        </div>

        {/* Connection Mode Selector (Auto / LAN / Cloud) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-on-surface-variant">
              Connection Mode (Wi-Fi / Hotspot LAN)
            </span>
            <button
              type="button"
              disabled={scanningLan}
              onClick={handleScanLan}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 hover:bg-sky-200/80 text-[11px] font-bold active:scale-95 transition-all disabled:opacity-60 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">wifi_find</span>
              <span>{scanningLan ? 'Scanning…' : 'Find on LAN'}</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5 bg-surface-container-low p-1 rounded-xl">
            {(['auto', 'lan', 'cloud'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => handleChangeConnPref(mode)}
                className={`py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wide transition-all cursor-pointer ${
                  connPref === mode
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {mode === 'auto' ? 'Auto' : mode === 'lan' ? 'LAN Only' : 'Cloud'}
              </button>
            ))}
          </div>
        </div>

        {/* Direct LAN / Hotspot Pi5 URL Field */}
        <div className="flex items-center bg-surface-container-low rounded-lg px-3 py-2 gap-2">
          <span className="material-symbols-outlined text-sky-600 text-[18px]">router</span>
          <input
            type="text"
            value={lanUrl}
            onChange={(e) => setLanUrl(e.target.value)}
            onBlur={handleSaveApiUrl}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveApiUrl();
            }}
            aria-label="Direct LAN Pi5 URL"
            placeholder="http://kenny.local:3001/api or 192.168.x.x"
            className="bg-transparent font-mono text-[13px] text-on-surface w-full focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={handleSaveApiUrl}
            title="Apply LAN URL"
            className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 text-[11px] font-bold hover:bg-sky-200 cursor-pointer shrink-0"
          >
            Save
          </button>
        </div>

        {/* Base Robot API URL Field */}
        <div className="flex items-center bg-surface-container-low rounded-lg px-3 py-2 gap-2">
          <span className="material-symbols-outlined text-outline text-[18px]">link</span>
          <input
            type="text"
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            onBlur={handleSaveApiUrl}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveApiUrl();
            }}
            aria-label="Base Robot API URL"
            placeholder="https://kenny-new-api.onrender.com/api"
            className="bg-transparent font-mono text-[13px] text-on-surface w-full focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={handleSaveApiUrl}
            title="Apply API URL"
            className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-bold hover:bg-primary/20 cursor-pointer shrink-0"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => handleCopy(apiUrl, 'API URL')}
            title="Copy URL"
            className="p-1 rounded hover:bg-surface-container text-on-surface-variant active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">content_copy</span>
          </button>
        </div>

        {/* Bearer Token Field */}
        <div className="flex items-center bg-surface-container-low rounded-lg px-3 py-2 gap-2">
          <span className="material-symbols-outlined text-outline text-[18px]">key</span>
          <input
            type={showToken ? 'text' : 'password'}
            value={authToken}
            onChange={(e) => setAuthToken(e.target.value)}
            onBlur={handleSaveApiUrl}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveApiUrl();
            }}
            placeholder="Optional KENNY_API_TOKEN"
            aria-label="Bearer Auth Token"
            className="bg-transparent font-mono text-[13px] text-on-surface w-full focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={() => setShowToken((v) => !v)}
            title="Show/Hide Token"
            className="p-1 rounded hover:bg-surface-container text-on-surface-variant active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              {showToken ? 'visibility_off' : 'visibility'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleCopy(authToken, 'Bearer token')}
            title="Copy Token"
            className="p-1 rounded hover:bg-surface-container text-on-surface-variant active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">content_copy</span>
          </button>
        </div>

        {/* Upload Custom SLAM Map Row */}
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[12px] font-semibold text-on-surface-variant">
            Custom SLAM Map Image
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container text-on-surface text-[11px] font-bold hover:bg-surface-container-high active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px] text-primary">upload_file</span>
            <span>Upload Map</span>
          </button>
        </div>
      </div>
    </div>
  );
}

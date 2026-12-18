export interface TgWebApp {
  initData: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  ready: () => void;
  expand: () => void;
  BackButton: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  MainButton: {
    text: string;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
    setText: (text: string) => void;
  };
  HapticFeedback?: {
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
  };
  CloudStorage?: {
    setItem: (key: string, value: string, cb: (err: string | null, ok?: boolean) => void) => void;
    getItem: (key: string, cb: (err: string | null, val?: string) => void) => void;
    getItems: (keys: string[], cb: (err: string | null, vals?: Record<string, string>) => void) => void;
    removeItem: (key: string, cb: (err: string | null, ok?: boolean) => void) => void;
    removeItems: (keys: string[], cb: (err: string | null, ok?: boolean) => void) => void;
    getKeys: (cb: (err: string | null, keys?: string[]) => void) => void;
  };
  downloadFile?: (params: { url: string; file_name: string }, cb?: (ok: boolean) => void) => void;
}

export function getTg(): TgWebApp | null {
  const w = window as unknown as { Telegram?: { WebApp?: TgWebApp } };
  const tg = w.Telegram?.WebApp;
  if (!tg || !tg.initData) return null;
  return tg;
}

export function applyTelegramTheme(tg: TgWebApp | null) {
  if (!tg) return;
  document.documentElement.setAttribute('data-theme', tg.colorScheme === 'dark' ? 'dark' : 'light');
  const p = tg.themeParams || {};
  const root = document.documentElement.style;
  if (p.bg_color) root.setProperty('--bg', p.bg_color);
  if (p.secondary_bg_color) root.setProperty('--surface', p.secondary_bg_color);
  if (p.text_color) root.setProperty('--text', p.text_color);
  if (p.hint_color) root.setProperty('--muted', p.hint_color);
  if (p.button_color) root.setProperty('--primary', p.button_color);
  if (p.button_text_color) root.setProperty('--primary-fg', p.button_text_color);
}

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'farsi-plays-theme';
const THEME_COLORS: Record<ThemeMode, string> = {
  light: '#f5f7f9',
  dark: '#161d24',
};

function getStoredTheme(): ThemeMode | null {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Ignore storage access errors in private browsing
  }
  return null;
}

export function getPreferredTheme(): ThemeMode {
  const stored = getStoredTheme();
  if (stored) return stored;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function syncThemeColorMeta(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = THEME_COLORS[theme];
  }
}

/**
 * Clean 1-frame snap theme transition: disables CSS transitions during the
 * switch, forces a synchronous reflow, and restores transitions next frame.
 */
export function applyTheme(theme: ThemeMode, persist = true): void {
  if (typeof document === 'undefined') return;

  const style = document.createElement('style');
  style.textContent = '*, *::before, *::after { transition: none !important; }';
  document.head.appendChild(style);

  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  syncThemeColorMeta(theme);

  // Force synchronous reflow so non-transitioned styles commit immediately
  void window.getComputedStyle(document.documentElement).opacity;

  requestAnimationFrame(() => {
    style.remove();
  });

  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }
}

function clearStoredTheme(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function applyThemePreference(pref: 'system' | 'light' | 'dark'): ThemeMode {
  if (pref === 'system') {
    clearStoredTheme();
    const resolved = getPreferredTheme();
    applyTheme(resolved, false);
    return resolved;
  }
  applyTheme(pref, true);
  return pref;
}

export function subscribeToSystemTheme(onChange: (theme: ThemeMode) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  if (typeof mediaQuery.addEventListener !== 'function') {
    return () => {};
  }

  const handleChange = (event: MediaQueryListEvent) => {
    if (getStoredTheme() !== null) return;
    const next: ThemeMode = event.matches ? 'dark' : 'light';
    applyTheme(next, false);
    onChange(next);
  };

  mediaQuery.addEventListener('change', handleChange);
  return () => {
    mediaQuery.removeEventListener('change', handleChange);
  };
}

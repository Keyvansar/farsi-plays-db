const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'hidden',
  'submit',
  'button',
  'reset',
  'file',
  'range',
  'color',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
  'image',
]);

const DANGLING_CONNECTORS = new Set([
  'و',
  'یا',
  'در',
  'از',
  'به',
  'با',
  'برای',
  'تا',
  'را',
  'که',
  'بر',
  'یا:',
  'مثلاً',
  'مثلا',
  'مثال',
  'and',
  'or',
  'of',
  'in',
  'to',
  'for',
  'with',
]);

const ELLIPSIS = '…';
const COMPACT_FONT_PX = 12;
const SAFETY_PADDING_PX = 6;
const SHAPING_BUFFER_RATIO = 1.03;

function hasTrailingEllipsis(text: string): boolean {
  return /(?:…|\.\.\.)\s*$/.test(text);
}

function stripTrailingEllipsis(text: string): string {
  return text.replace(/(?:…|\.\.\.)\s*$/, '').trim();
}

function cleanEdgePunctuation(text: string): string {
  let cleaned = text.trim().replace(/[،,;؛:\-—/(\s]+$/u, '').trim();
  // Remove trailing dangling Persian/English connectors so shortened text reads naturally
  let parts = cleaned.split(/\s+/);
  while (parts.length > 1 && DANGLING_CONNECTORS.has(parts[parts.length - 1])) {
    parts.pop();
  }
  cleaned = parts.join(' ').replace(/[،,;؛:\-—/(\s]+$/u, '').trim();
  return cleaned;
}

/**
 * Generates an ordered list of increasingly concise, natural-reading placeholder
 * candidates from a full placeholder string (longest to shortest).
 */
export function generatePlaceholderCandidates(
  fullText: string,
  explicitTiers?: string[]
): string[] {
  const trimmed = fullText.trim();
  if (!trimmed) return [];

  const hadEllipsis = hasTrailingEllipsis(trimmed);
  const seen = new Set<string>();
  const candidates: string[] = [];

  const push = (value: string, appendEllipsis = false) => {
    const normalized = value.trim();
    if (!normalized) return;
    const finalVal =
      appendEllipsis && !hasTrailingEllipsis(normalized)
        ? `${normalized}${ELLIPSIS}`
        : normalized;
    if (!seen.has(finalVal)) {
      seen.add(finalVal);
      candidates.push(finalVal);
    }
  };

  push(trimmed, false);

  if (explicitTiers?.length) {
    for (const tier of explicitTiers) {
      push(tier, false);
    }
  }

  const base = stripTrailingEllipsis(trimmed);

  // 1. Strip parenthetical hints/examples: e.g. "(مثلاً: ...)" or "(چند نویسنده با ویرگول)"
  const withoutParens = base
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (withoutParens && withoutParens !== base) {
    push(cleanEdgePunctuation(withoutParens), hadEllipsis);
  }

  // 2. Strip trailing em-dash/en-dash explanatory clauses: "A — B"
  const dashBase = withoutParens || base;
  if (/\s+[—–-]\s+/.test(dashBase)) {
    const beforeDash = cleanEdgePunctuation(dashBase.split(/\s+[—–-]\s+/)[0]);
    if (beforeDash && beforeDash !== dashBase) {
      push(beforeDash, hadEllipsis);
    }
  }

  // 3. Progressively trim comma / "یا" separated enumeration items from the end
  const listSource = cleanEdgePunctuation(withoutParens || base);
  const listParts = listSource
    .split(/(?:[،,]\s*|\s+یا\s+)/u)
    .map((p) => p.trim())
    .filter(Boolean);

  if (listParts.length >= 2) {
    const joiner = listSource.includes('،') ? '، ' : listSource.includes(',') ? ', ' : '، ';
    for (let count = listParts.length - 1; count >= 1; count -= 1) {
      const joined = cleanEdgePunctuation(listParts.slice(0, count).join(joiner));
      if (joined) {
        push(joined, true);
      }
    }
  }

  // 4. Split on " / " alternatives
  if (listSource.includes(' / ')) {
    const firstAlt = cleanEdgePunctuation(listSource.split(' / ')[0]);
    if (firstAlt) {
      push(firstAlt, false);
    }
  }

  return candidates;
}

export interface FittedPlaceholder {
  text: string;
  compact: boolean;
}

/**
 * Selects the richest placeholder candidate (and optional compact font mode)
 * that fits inside `availableWidth` pixels.
 */
export function fitPlaceholderText(
  fullText: string,
  availableWidth: number,
  measure: (text: string, compact: boolean) => number,
  explicitTiers?: string[]
): FittedPlaceholder {
  const trimmed = fullText.trim();
  if (!trimmed || availableWidth <= 0) {
    return { text: fullText, compact: false };
  }

  // 1. Prefer the complete placeholder at normal size, then compact (12px) size
  if (measure(trimmed, false) <= availableWidth) {
    return { text: trimmed, compact: false };
  }
  if (measure(trimmed, true) <= availableWidth) {
    return { text: trimmed, compact: true };
  }

  // 2. Step through natural semantic candidates (explicit tiers first, then derived)
  const candidates = generatePlaceholderCandidates(trimmed, explicitTiers);
  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    if (measure(candidate, false) <= availableWidth) {
      return { text: candidate, compact: false };
    }
    if (measure(candidate, true) <= availableWidth) {
      return { text: candidate, compact: true };
    }
  }

  // 3. Fallback: word-boundary trim on the shortest semantic candidate at compact size
  const fallbackBase = stripTrailingEllipsis(candidates[candidates.length - 1] || trimmed);
  const words = fallbackBase.split(/\s+/).filter(Boolean);
  for (let count = words.length - 1; count >= 1; count -= 1) {
    const shortened = cleanEdgePunctuation(words.slice(0, count).join(' '));
    if (!shortened) continue;
    const withEllipsis = `${shortened}${ELLIPSIS}`;
    if (measure(withEllipsis, true) <= availableWidth) {
      return { text: withEllipsis, compact: true };
    }
  }

  // 4. Ultra-narrow fallback (e.g. long URL or tiny input): character trim with ellipsis
  let low = 1;
  let high = Math.max(1, fallbackBase.length - 1);
  let best = `${fallbackBase.slice(0, 1)}${ELLIPSIS}`;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const slice = `${fallbackBase.slice(0, mid).trimEnd()}${ELLIPSIS}`;
    if (measure(slice, true) <= availableWidth) {
      best = slice;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return { text: best, compact: true };
}

/**
 * Helper to encode explicit width-fallback tiers on an `<input>` element
 * via the `data-placeholder-tiers` attribute.
 */
export function encodePlaceholderTiers(tiers: string[]): string {
  return JSON.stringify(tiers);
}

interface InputRecord {
  canonical: string;
  lastApplied: string;
  lastCompact: boolean;
  lastWidth: number;
  tiersRaw: string | null;
}

function isTextualInput(el: Element): el is HTMLInputElement {
  if (!(el instanceof HTMLInputElement)) return false;
  const type = (el.getAttribute('type') || 'text').toLowerCase();
  return !NON_TEXT_INPUT_TYPES.has(type);
}

function parseExplicitTiers(raw: string | null): string[] | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    }
  } catch {
    // Ignore malformed attribute
  }
  return undefined;
}

/**
 * Installs a lightweight global ResizeObserver + MutationObserver engine that
 * automatically adapts every `<input>` placeholder across the app to the
 * actual rendered pixel width of its field on any device or layout.
 */
export function installResponsivePlaceholders(): () => void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof ResizeObserver === 'undefined' ||
    typeof MutationObserver === 'undefined'
  ) {
    return () => {};
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const records = new WeakMap<HTMLInputElement, InputRecord>();
  const observed = new Set<HTMLInputElement>();
  const pending = new Set<HTMLInputElement>();
  let rafId: number | null = null;
  let disposed = false;

  const fitInput = (input: HTMLInputElement) => {
    if (!input.isConnected) {
      resizeObserver.unobserve(input);
      observed.delete(input);
      return;
    }

    const record = records.get(input);
    if (!record) return;

    const currentPlaceholder = input.getAttribute('placeholder') ?? '';
    const currentTiersRaw = input.getAttribute('data-placeholder-tiers');

    // Detect if React or external code updated the placeholder prop
    if (currentPlaceholder !== record.lastApplied) {
      record.canonical = currentPlaceholder;
      record.lastApplied = currentPlaceholder;
      record.lastWidth = -1;
    }
    if (currentTiersRaw !== record.tiersRaw) {
      record.tiersRaw = currentTiersRaw;
      record.lastWidth = -1;
    }

    if (!record.canonical.trim()) {
      if (record.lastCompact) {
        input.removeAttribute('data-placeholder-compact');
        record.lastCompact = false;
      }
      return;
    }

    const clientWidth = input.clientWidth;
    if (clientWidth <= 0) return;

    const computed = window.getComputedStyle(input);
    const padLeft = Number.parseFloat(computed.paddingLeft) || 0;
    const padRight = Number.parseFloat(computed.paddingRight) || 0;
    const availableWidth = Math.max(0, clientWidth - padLeft - padRight - SAFETY_PADDING_PX);
    if (availableWidth <= 0) return;

    if (Math.abs(availableWidth - record.lastWidth) < 1) {
      return;
    }
    record.lastWidth = availableWidth;

    const baseFontSize = Number.parseFloat(computed.fontSize) || 14;
    const compactFontSize = Math.min(baseFontSize, COMPACT_FONT_PX);
    const fontStyle = computed.fontStyle || 'normal';
    const fontWeight = computed.fontWeight || '400';
    const fontFamily = computed.fontFamily || 'sans-serif';

    const normalFont = `${fontStyle} ${fontWeight} ${baseFontSize}px ${fontFamily}`;
    const compactFont = `${fontStyle} ${fontWeight} ${compactFontSize}px ${fontFamily}`;

    const measure = (text: string, compact: boolean): number => {
      ctx.font = compact ? compactFont : normalFont;
      return ctx.measureText(text).width * SHAPING_BUFFER_RATIO;
    };

    const explicitTiers = parseExplicitTiers(record.tiersRaw);
    const fitted = fitPlaceholderText(record.canonical, availableWidth, measure, explicitTiers);

    if (fitted.text !== input.getAttribute('placeholder')) {
      record.lastApplied = fitted.text;
      input.setAttribute('placeholder', fitted.text);
    }

    if (fitted.compact !== record.lastCompact) {
      record.lastCompact = fitted.compact;
      if (fitted.compact) {
        input.setAttribute('data-placeholder-compact', 'true');
      } else {
        input.removeAttribute('data-placeholder-compact');
      }
    }
  };

  const flush = () => {
    rafId = null;
    if (disposed) return;
    const batch = Array.from(pending);
    pending.clear();
    for (const input of batch) {
      fitInput(input);
    }
  };

  const schedule = (input: HTMLInputElement) => {
    if (disposed) return;
    pending.add(input);
    if (rafId === null) {
      rafId = window.requestAnimationFrame(flush);
    }
  };

  const registerInput = (input: HTMLInputElement) => {
    if (!observed.has(input)) {
      const initial = input.getAttribute('placeholder') ?? '';
      records.set(input, {
        canonical: initial,
        lastApplied: initial,
        lastCompact: input.getAttribute('data-placeholder-compact') === 'true',
        lastWidth: -1,
        tiersRaw: input.getAttribute('data-placeholder-tiers'),
      });
      observed.add(input);
      resizeObserver.observe(input);
    }
    schedule(input);
  };

  const unregisterInput = (input: HTMLInputElement) => {
    if (observed.has(input)) {
      resizeObserver.unobserve(input);
      observed.delete(input);
      pending.delete(input);
    }
  };

  const scanNode = (node: Node, register: boolean) => {
    if (node instanceof Element) {
      if (isTextualInput(node)) {
        if (register) {
          registerInput(node);
        } else {
          unregisterInput(node);
        }
      }
      const inputs = node.querySelectorAll('input');
      for (const el of inputs) {
        if (isTextualInput(el)) {
          if (register) {
            registerInput(el);
          } else {
            unregisterInput(el);
          }
        }
      }
    }
  };

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      if (entry.target instanceof HTMLInputElement) {
        schedule(entry.target);
      }
    }
  });

  const mutationObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes') {
        if (mutation.target instanceof Element && isTextualInput(mutation.target)) {
          registerInput(mutation.target);
        }
      } else if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes) {
          scanNode(node, true);
        }
        for (const node of mutation.removedNodes) {
          scanNode(node, false);
        }
      }
    }
  });

  // Initial scan of existing inputs
  scanNode(document.body, true);

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['placeholder', 'data-placeholder-tiers'],
  });

  // Re-measure all inputs once custom webfonts (Vazirmatn / IBM Plex Sans) finish loading
  const refitAll = () => {
    if (disposed) return;
    for (const input of observed) {
      const rec = records.get(input);
      if (rec) rec.lastWidth = -1;
      schedule(input);
    }
  };
  document.fonts?.ready?.then(refitAll).catch(() => {});

  return () => {
    disposed = true;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    observed.clear();
    pending.clear();
  };
}

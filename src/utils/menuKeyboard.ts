export type MenuNavKey = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End';

const MENU_NAV_KEYS = new Set<string>(['ArrowDown', 'ArrowUp', 'Home', 'End']);

export function isMenuNavKey(key: string): key is MenuNavKey {
  return MENU_NAV_KEYS.has(key);
}

/**
 * Pure index calculator for roving/arrow-key navigation inside vertical menus and listboxes.
 */
export function getNextMenuIndex(
  currentIndex: number,
  itemCount: number,
  key: MenuNavKey,
): number {
  if (itemCount <= 0) return -1;
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return itemCount - 1;
    case 'ArrowDown':
      if (currentIndex < 0 || currentIndex >= itemCount - 1) return 0;
      return currentIndex + 1;
    case 'ArrowUp':
      if (currentIndex <= 0 || currentIndex >= itemCount) return itemCount - 1;
      return currentIndex - 1;
  }
}

/**
 * Pure wrap-around index calculator for Tab / Shift+Tab focus containment (e.g. mobile drawer).
 * Returns the wrapped target index only at the boundary (or when focus is outside); returns null
 * when native browser Tab traversal should proceed normally.
 */
export function getWrappedTabIndex(
  currentIndex: number,
  itemCount: number,
  shiftKey: boolean,
): number | null {
  if (itemCount <= 0) return null;
  if (currentIndex < 0) {
    return shiftKey ? itemCount - 1 : 0;
  }
  if (!shiftKey && currentIndex >= itemCount - 1) {
    return 0;
  }
  if (shiftKey && currentIndex === 0) {
    return itemCount - 1;
  }
  return null;
}

const MENU_ITEM_SELECTOR =
  '[role="menuitem"], [role="option"], a[href], button';

const FOCUSABLE_SELECTOR =
  'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

function isElementInteractive(el: HTMLElement): boolean {
  if (el.hasAttribute('disabled')) return false;
  if (el.getAttribute('aria-disabled') === 'true') return false;
  if (el.getAttribute('tabindex') === '-1') return false;
  if (el.closest('[inert], [aria-hidden="true"]')) return false;
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
      return false;
    }
    let ancestor: HTMLElement | null = el.parentElement;
    while (ancestor) {
      if (ancestor.hidden) return false;
      if (window.getComputedStyle(ancestor).display === 'none') return false;
      ancestor = ancestor.parentElement;
    }
  }
  if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ visibilityProperty: true })) {
    return false;
  }
  return true;
}

/**
 * Returns focusable menu items inside a menu or listbox container in DOM order.
 */
export function getMenuItems(menuContainer: HTMLElement | null): HTMLElement[] {
  if (!menuContainer) return [];
  const candidates = Array.from(menuContainer.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR));
  return candidates.filter((el) => isElementInteractive(el));
}

/**
 * Returns all keyboard-focusable elements inside a container in DOM order.
 */
export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => isElementInteractive(el));
}

/**
 * Determines whether a focus blur event on a dropdown container means focus has moved outside
 * the container (so the dropdown should close cleanly).
 */
export function shouldCloseOnContainerBlur(
  container: HTMLElement | null,
  nextTarget: EventTarget | null,
): boolean {
  if (!container) return false;
  if (nextTarget instanceof Node && container.contains(nextTarget)) {
    return false;
  }
  return true;
}

/**
 * Moves focus between items inside a menu/listbox container in response to ArrowDown, ArrowUp,
 * Home, or End keys. Returns true if the key was handled.
 */
export function handleMenuPanelKeyDown(
  event: { key: string; preventDefault: () => void },
  menuContainer: HTMLElement | null,
): boolean {
  if (!isMenuNavKey(event.key)) return false;
  const items = getMenuItems(menuContainer);
  if (items.length === 0) return false;

  const activeEl =
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  const currentIndex = activeEl ? items.indexOf(activeEl) : -1;
  const nextIndex = getNextMenuIndex(currentIndex, items.length, event.key);
  if (nextIndex < 0) return false;

  event.preventDefault();
  items[nextIndex]?.focus();
  return true;
}

/**
 * Focuses either the first or last item inside a menu container on the next animation frame
 * (or immediately if already rendered and interactive).
 */
export function focusMenuBoundaryItem(
  menuContainer: HTMLElement | null,
  position: 'first' | 'last' = 'first',
): void {
  const focusNow = () => {
    const items = getMenuItems(menuContainer);
    if (items.length === 0) return;
    const target = position === 'last' ? items[items.length - 1] : items[0];
    target?.focus();
  };

  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(focusNow);
  } else {
    focusNow();
  }
}

/**
 * Keeps Tab/Shift+Tab cycling across a list of elements (such as a drawer toggle + drawer links)
 * so focus cannot escape behind an open overlay scrim.
 */
export function trapTabKeyInElements(
  event: KeyboardEvent,
  elements: HTMLElement[],
): boolean {
  if (event.key !== 'Tab' || elements.length === 0) return false;
  const activeEl =
    typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
  const currentIndex = activeEl ? elements.indexOf(activeEl) : -1;
  const targetIndex = getWrappedTabIndex(currentIndex, elements.length, event.shiftKey);
  if (targetIndex === null) return false;

  event.preventDefault();
  elements[targetIndex]?.focus();
  return true;
}

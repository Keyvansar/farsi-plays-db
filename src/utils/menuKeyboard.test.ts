import { describe, it, expect } from 'vitest';
import {
  getFocusableElements,
  getMenuItems,
  getNextMenuIndex,
  getWrappedTabIndex,
  handleMenuPanelKeyDown,
  shouldCloseOnContainerBlur,
  trapTabKeyInElements,
} from './menuKeyboard';

describe('menuKeyboard pure index helpers', () => {
  it('computes ArrowDown, ArrowUp, Home, and End indices with wrap-around', () => {
    expect(getNextMenuIndex(-1, 3, 'ArrowDown')).toBe(0);
    expect(getNextMenuIndex(0, 3, 'ArrowDown')).toBe(1);
    expect(getNextMenuIndex(2, 3, 'ArrowDown')).toBe(0);

    expect(getNextMenuIndex(-1, 3, 'ArrowUp')).toBe(2);
    expect(getNextMenuIndex(0, 3, 'ArrowUp')).toBe(2);
    expect(getNextMenuIndex(2, 3, 'ArrowUp')).toBe(1);

    expect(getNextMenuIndex(2, 3, 'Home')).toBe(0);
    expect(getNextMenuIndex(0, 3, 'End')).toBe(2);

    expect(getNextMenuIndex(0, 0, 'ArrowDown')).toBe(-1);
  });

  it('computes Tab wrap-around indices only at container boundaries', () => {
    expect(getWrappedTabIndex(0, 3, false)).toBeNull();
    expect(getWrappedTabIndex(1, 3, false)).toBeNull();
    expect(getWrappedTabIndex(2, 3, false)).toBe(0);

    expect(getWrappedTabIndex(2, 3, true)).toBeNull();
    expect(getWrappedTabIndex(1, 3, true)).toBeNull();
    expect(getWrappedTabIndex(0, 3, true)).toBe(2);

    expect(getWrappedTabIndex(-1, 3, false)).toBe(0);
    expect(getWrappedTabIndex(-1, 3, true)).toBe(2);
    expect(getWrappedTabIndex(0, 0, false)).toBeNull();
  });
});

describe('menuKeyboard DOM helpers', () => {
  it('detects blur leaving a container vs staying inside it', () => {
    const container = document.createElement('div');
    const inside = document.createElement('button');
    const outside = document.createElement('button');
    container.appendChild(inside);
    document.body.append(container, outside);

    expect(shouldCloseOnContainerBlur(container, inside)).toBe(false);
    expect(shouldCloseOnContainerBlur(container, outside)).toBe(true);
    expect(shouldCloseOnContainerBlur(container, null)).toBe(true);

    container.remove();
    outside.remove();
  });

  it('collects interactive menu items and navigates them with Arrow/Home/End keys', () => {
    const menu = document.createElement('div');
    menu.innerHTML = `
      <button type="button" role="menuitem">First</button>
      <button type="button" role="menuitem" disabled>Disabled</button>
      <a href="/x" role="menuitem">Second</a>
      <button type="button" role="menuitem">Third</button>
    `;
    document.body.appendChild(menu);

    const items = getMenuItems(menu);
    expect(items.map((el) => el.textContent)).toEqual(['First', 'Second', 'Third']);

    items[0].focus();
    let prevented = false;
    const handledDown = handleMenuPanelKeyDown(
      { key: 'ArrowDown', preventDefault: () => { prevented = true; } },
      menu,
    );
    expect(handledDown).toBe(true);
    expect(prevented).toBe(true);
    expect(document.activeElement).toBe(items[1]);

    handleMenuPanelKeyDown({ key: 'End', preventDefault: () => {} }, menu);
    expect(document.activeElement).toBe(items[2]);

    handleMenuPanelKeyDown({ key: 'Home', preventDefault: () => {} }, menu);
    expect(document.activeElement).toBe(items[0]);

    handleMenuPanelKeyDown({ key: 'ArrowUp', preventDefault: () => {} }, menu);
    expect(document.activeElement).toBe(items[2]);

    menu.remove();
  });

  it('traps Tab and Shift+Tab cleanly at element list boundaries', () => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <button type="button">Toggle</button>
      <a href="/a">Link A</a>
      <a href="/b">Link B</a>
    `;
    document.body.appendChild(wrapper);
    const els = getFocusableElements(wrapper);
    expect(els).toHaveLength(3);

    // Tab on last element wraps to first
    els[2].focus();
    const tabFwd = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    expect(trapTabKeyInElements(tabFwd, els)).toBe(true);
    expect(tabFwd.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(els[0]);

    // Shift+Tab on first element wraps to last
    const tabBack = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true });
    expect(trapTabKeyInElements(tabBack, els)).toBe(true);
    expect(tabBack.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(els[2]);

    // Tab on middle element lets native focus movement proceed
    els[1].focus();
    const tabMid = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    expect(trapTabKeyInElements(tabMid, els)).toBe(false);
    expect(tabMid.defaultPrevented).toBe(false);

    wrapper.remove();
  });

  it('excludes descendants of hidden ancestors (e.g. sm:hidden drawer footer on tablet)', () => {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <button type="button">Toggle</button>
      <a href="/a">Visible A</a>
      <a href="/b">Visible B</a>
      <div style="display: none">
        <a href="/login">Hidden Login</a>
      </div>
      <div hidden>
        <button type="button">Hidden Attr Button</button>
      </div>
    `;
    document.body.appendChild(wrapper);

    const focusables = getFocusableElements(wrapper);
    expect(focusables.map((el) => el.textContent)).toEqual(['Toggle', 'Visible A', 'Visible B']);

    const menuItems = getMenuItems(wrapper);
    expect(menuItems.map((el) => el.textContent)).toEqual(['Toggle', 'Visible A', 'Visible B']);

    // Tab on the last visible link wraps back to Toggle instead of escaping past Hidden Login
    focusables[2].focus();
    const tabFwd = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    expect(trapTabKeyInElements(tabFwd, focusables)).toBe(true);
    expect(tabFwd.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(focusables[0]);

    wrapper.remove();
  });
});

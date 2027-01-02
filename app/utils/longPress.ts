// A long press of a finger or a pen as a right click, for browsers that do not make one themselves (iPhone, iPad).
// Where the browser does (Android), the first of the two counts.

const LONG_PRESS = 500;    // ms
const MAX_MOVE = 10;       // px a finger may move and still be holding
const CLICK_AFTER = 400;   // ms after the release in which the browser's click belongs to the press

type Press = { id: number; target: Element; x: number; y: number; timer: ReturnType<typeof setTimeout>; fired: boolean; restore: () => void };

// Turns off selecting text and the iPhone's link preview in an element while it is held; returns how to turn them on again
const holdSelection = (el: HTMLElement): (() => void) => {
    const PROPERTIES = ['user-select', '-webkit-user-select', '-webkit-touch-callout'];
    const before = PROPERTIES.map((name) => el.style.getPropertyValue(name));
    PROPERTIES.forEach((name) => el.style.setProperty(name, 'none'));
    return () => PROPERTIES.forEach((name, i) => {
        if (before[i]) el.style.setProperty(name, before[i]);
        else el.style.removeProperty(name);
    });
};

// Sends a contextmenu event on a long press. menuOf gives the element whose menu would open at a target, or null where
// there is none. Returns how to stop
export const watchLongPress = (menuOf: (target: Element) => HTMLElement | null): (() => void) => {
    let press: Press | null = null;
    let ignoreClickUntil = 0;

    // Ends the press and takes its listeners away
    const endPress = () => {
        if (!press) return;
        clearTimeout(press.timer);
        press.restore();
        if (press.fired) ignoreClickUntil = performance.now() + CLICK_AFTER;
        press = null;
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onRelease, true);
        window.removeEventListener('pointercancel', onRelease, true);
        window.removeEventListener('touchmove', onTouch, true);
        window.removeEventListener('touchend', onTouch, true);
        window.removeEventListener('contextmenu', onNativeMenu, true);
    };

    // The finger is held long enough: a right click at its place
    const fire = () => {
        if (!press) return;
        if (!press.target.isConnected) return endPress();
        const event = new MouseEvent('contextmenu', {
            bubbles: true, cancelable: true, composed: true, button: 2, clientX: press.x, clientY: press.y,
        });
        press.target.dispatchEvent(event);
        if (!press) return;
        if (event.defaultPrevented) press.fired = true;
        else endPress();
    };

    // A move ends the press; once the menu is open, it must not start dragging what is under the finger
    const onMove = (event: PointerEvent) => {
        if (!press || event.pointerId !== press.id) return;
        if (press.fired) event.stopPropagation();
        else if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > MAX_MOVE) endPress();
    };

    const onRelease = (event: PointerEvent) => {
        // the touchend that follows a pointerup still has to find the press
        if (event.pointerId === press?.id) setTimeout(endPress);
    };

    // With the menu open the finger neither scrolls the page (that would close the menu) nor clicks
    const onTouch = (event: TouchEvent) => {
        if (press?.fired && event.cancelable) event.preventDefault();
    };

    // The browser's own contextmenu event of the same press
    const onNativeMenu = (event: MouseEvent) => {
        if (!event.isTrusted || !press) return;
        if (!press.fired) return endPress();
        event.preventDefault();
        event.stopPropagation();
    };

    const onDown = (event: PointerEvent) => {
        ignoreClickUntil = 0;
        endPress(); // a second finger: not a long press
        ignoreClickUntil = 0;
        if (event.pointerType === 'mouse' || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
        const menu = menuOf(event.target);
        if (!menu) return;
        press = {
            id: event.pointerId, target: event.target, x: event.clientX, y: event.clientY, fired: false,
            timer: setTimeout(fire, LONG_PRESS), restore: holdSelection(menu),
        };
        window.addEventListener('pointermove', onMove, true);
        window.addEventListener('pointerup', onRelease, true);
        window.addEventListener('pointercancel', onRelease, true);
        window.addEventListener('touchmove', onTouch, { capture: true, passive: false });
        window.addEventListener('touchend', onTouch, { capture: true, passive: false });
        window.addEventListener('contextmenu', onNativeMenu, true);
    };

    // The click of the release would press what is under the finger
    const onClick = (event: MouseEvent) => {
        if (!event.isTrusted || performance.now() > ignoreClickUntil) return;
        ignoreClickUntil = 0;
        event.preventDefault();
        event.stopPropagation();
    };

    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('click', onClick, true);
    return () => {
        endPress();
        window.removeEventListener('pointerdown', onDown, true);
        window.removeEventListener('click', onClick, true);
    };
};

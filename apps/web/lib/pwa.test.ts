import { describe, expect, it } from 'vitest';

import { installMethod, isIos, isStandalone, isUnderSystemBars, withViewportCover } from './pwa';

describe('pwa', () => {
    it('recognises iOS by its devices', () => {
        expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true);
        expect(isIos('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe(true);
        expect(isIos('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe(false);
    });

    it('knows an installed app from the display mode or the old Safari flag', () => {
        expect(isStandalone((q) => q === '(display-mode: standalone)', undefined)).toBe(true);
        expect(isStandalone(() => false, true)).toBe(true);
        expect(isStandalone(() => false, false)).toBe(false);
    });

    it('adds the viewport cover once and keeps what was there', () => {
        const covered = 'width=device-width, initial-scale=1, viewport-fit=cover';
        expect(withViewportCover('width=device-width, initial-scale=1')).toBe(covered);
        expect(withViewportCover(covered)).toBe(covered);
    });

    it('sees an Android page under the system bars by its height', () => {
        const samsung = 'Mozilla/5.0 (Linux; Android 16; K) SamsungBrowser/29.0 Mobile';
        expect(isUnderSystemBars(samsung, 914, 914)).toBe(true);
        // Heights are rounded, so a pixel of difference is still the whole screen.
        expect(isUnderSystemBars(samsung, 913, 914)).toBe(true);
        // Below the status bar, and between both bars.
        expect(isUnderSystemBars(samsung, 890, 914)).toBe(false);
        expect(isUnderSystemBars(samsung, 833, 914)).toBe(false);
        // A full-screen window on a computer has no bars to clear.
        expect(isUnderSystemBars('Mozilla/5.0 (Windows NT 10.0)', 1080, 1080)).toBe(false);
    });

    it('prefers the real prompt, then the iOS steps, then the browser menu', () => {
        expect(installMethod(true, true)).toBe('prompt');
        expect(installMethod(false, true)).toBe('ios');
        expect(installMethod(false, false)).toBe('menu');
    });
});

'use client';

import { useEffect } from 'react';

import { isStandalone, isUnderSystemBars, withViewportCover } from '@/lib/pwa';

/**
 * Asks for `viewport-fit=cover`, in the installed app only. Recent Android
 * draws an installed app behind the status and navigation bars, and the
 * `env(safe-area-inset-*)` values that keep the bars of `AppShell` clear of
 * them are zero until the page asks for them. Renders nothing.
 *
 * Not in the static `viewport` export: in a browser tab the same setting has
 * been seen to break Chrome's own install dialog. Next puts a fresh viewport
 * tag in the head on every navigation, hence the observer: it runs before the
 * next paint, so the bars never jump.
 *
 * Samsung phones have been seen to draw the app under their bars and still
 * report zero. `data-under-bars` on `<html>` marks a page that is under them,
 * and `globals.css` falls back to fixed sizes there when nothing is reported.
 */
export function ViewportFit() {
    useEffect(() => {
        const standalone = isStandalone(
            (query) => window.matchMedia(query).matches,
            (navigator as Navigator & { standalone?: boolean }).standalone,
        );
        if (!standalone) return;

        const apply = () => {
            const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
            if (meta === null) return;
            const covered = withViewportCover(meta.content);
            // Writing the same value again would wake the observer forever.
            if (meta.content !== covered) meta.content = covered;
        };
        apply();

        const observer = new MutationObserver(apply);
        observer.observe(document.head, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['content'],
        });
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        // Asked again once every resize has settled, both ways. While the app
        // starts, Android can lay the page out at full screen height for a
        // moment before its bars are applied: a mark that was never cleared
        // padded a page sitting between the bars (Samsung, 2026-12-29). An
        // open keyboard can shorten the page too, so nothing changes while
        // someone types.
        let timer: number | undefined;
        const evaluate = () => {
            const focused = document.activeElement;
            if (
                focused instanceof HTMLElement &&
                focused.matches('input, textarea, select, [contenteditable="true"]')
            ) {
                return;
            }
            document.documentElement.toggleAttribute(
                'data-under-bars',
                isUnderSystemBars(navigator.userAgent, window.innerHeight, window.screen.height),
            );
        };
        const settle = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(evaluate, 300);
        };
        evaluate();
        window.addEventListener('resize', settle);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('resize', settle);
        };
    }, []);

    return null;
}

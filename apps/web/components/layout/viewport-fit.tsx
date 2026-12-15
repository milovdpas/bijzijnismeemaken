'use client';

import { useEffect } from 'react';

import { isStandalone, withViewportCover } from '@/lib/pwa';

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

    return null;
}

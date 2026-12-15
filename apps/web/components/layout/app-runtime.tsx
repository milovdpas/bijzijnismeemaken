'use client';

import { I18nProvider } from '@/components/layout/i18n-provider';
import { InstallPrompt } from '@/components/layout/install-prompt';
import { OfflineBanner } from '@/components/layout/offline-banner';
import { QueryProvider } from '@/components/layout/query-provider';
import { Toaster } from '@/components/ui/sonner';

/** Sonner's own distances from the top, below the phone's status bar. */
const TOAST_OFFSET = { top: 'calc(var(--safe-top) + 24px)' };
const TOAST_OFFSET_MOBILE = { top: 'calc(var(--safe-top) + 16px)' };

/**
 * The providers the signed-in app needs, mounted once by `app/(app)/layout.tsx`.
 *
 * Kept out of the root layout so the login page does not load i18n, the query
 * cache or the auth gate. The one-time install prompt, the offline strip and
 * the toast stack live here too, so they show on every signed-in page and
 * nowhere else.
 */
export function AppRuntime({ children }: { children: React.ReactNode }) {
    return (
        <QueryProvider>
            <I18nProvider>
                {children}
                <OfflineBanner />
                <InstallPrompt />
                <Toaster offset={TOAST_OFFSET} mobileOffset={TOAST_OFFSET_MOBILE} />
            </I18nProvider>
        </QueryProvider>
    );
}

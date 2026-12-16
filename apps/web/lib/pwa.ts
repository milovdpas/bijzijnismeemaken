/**
 * What kind of browser is asking to install, from what it tells us. iOS has
 * no install prompt at all: Safari (and every other iOS browser, which is
 * Safari underneath) installs through Share → Add to Home Screen, so the
 * app explains that instead of waiting for an event that never fires.
 */
export function isIos(userAgent: string): boolean {
    return /iPhone|iPad|iPod/i.test(userAgent);
}

/** Whether the page runs as an installed app rather than in a browser tab. */
export function isStandalone(
    matches: (query: string) => boolean,
    navigatorStandalone: boolean | undefined,
): boolean {
    return matches('(display-mode: standalone)') || navigatorStandalone === true;
}

/** The viewport meta content with the page allowed under the system bars; see `ViewportFit`. */
export function withViewportCover(content: string): string {
    return content.includes('viewport-fit=') ? content : `${content}, viewport-fit=cover`;
}

/**
 * Whether an Android phone draws the page under its own bars: the page is then
 * as tall as the screen, where it is otherwise at least a status bar (24px or
 * more) shorter. Asked of the sizes and not of the browser, because the phones
 * this is for say nothing about their bars; see `ViewportFit`.
 */
export function isUnderSystemBars(
    userAgent: string,
    pageHeight: number,
    screenHeight: number,
): boolean {
    return /Android/i.test(userAgent) && screenHeight - pageHeight < 16;
}

/** The three ways to get the app onto a home screen; the UI picks the words by this. */
export type InstallMethod = 'prompt' | 'ios' | 'menu';

export function installMethod(canPrompt: boolean, ios: boolean): InstallMethod {
    if (canPrompt) return 'prompt';
    return ios ? 'ios' : 'menu';
}

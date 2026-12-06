const PHONE_BREAKPOINT = 820;

/**
 * True when the current visitor is on a phone-sized, touch-first device, or
 * when the page is running inside the LiveLearn Android shell.
 *
 * The Android app injects `window.LiveLearnNative`, so it always gets the
 * mobile experience. For the open web we combine a narrow viewport with a
 * touch screen so a resized desktop window is not redirected unexpectedly.
 */
export function isPhoneExperience() {
  if (typeof window === "undefined") return false;
  if ((window as Window & { LiveLearnNative?: unknown }).LiveLearnNative) return true;

  const userAgent = navigator.userAgent || "";
  const phoneUserAgent = /Android.+Mobile|iPhone|iPod|Windows Phone|webOS|BlackBerry|IEMobile|Opera Mini|Mobile Safari/i.test(userAgent);
  if (phoneUserAgent) return true;

  const narrowViewport = window.matchMedia(`(max-width: ${PHONE_BREAKPOINT}px)`).matches;
  const touchFirst = navigator.maxTouchPoints > 0;
  return narrowViewport && touchFirst;
}

/** Where an authenticated visitor should land after signing in. */
export function postAuthDestination() {
  return isPhoneExperience() ? "/mobile" : "/dashboard";
}

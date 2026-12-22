/**
 * When this browser was last used by the signed-in person, shared by every tab, so the school's
 * idle sign-out (Security settings) also works after the browser was closed and reopened.
 */
export const LAST_ACTIVITY_KEY = 'sb.lastActivity';

export function markActivity(at = Date.now()) {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(at));
  } catch {
    // storage full or blocked: idle sign-out then only sees this tab's activity
  }
}

export function lastActivity(): number | null {
  try {
    const v = Number(localStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

const IDLE_NOTE_KEY = 'sb.signedOutIdle';

/**
 * Leaves a one-time note for the login page. Clearing the session makes the dashboard's guard
 * send the person to login (with a link back to where they were), so the reason can't ride on the URL.
 */
export function noteIdleSignOut() {
  try {
    sessionStorage.setItem(IDLE_NOTE_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Reads the note once and removes it. */
export function takeIdleSignOutNote(): boolean {
  try {
    const had = sessionStorage.getItem(IDLE_NOTE_KEY) === '1';
    sessionStorage.removeItem(IDLE_NOTE_KEY);
    return had;
  } catch {
    return false;
  }
}

export function clearActivity() {
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    /* ignore */
  }
}

/* Event mode adds printing for staffed events. The /event/ page turns it on for
 * one browser tab. It is an unlisted convenience, not access control. */
(function (root) {
  const KEY = 'rpi-event-mode';
  function enable() {
    try { root.sessionStorage.setItem(KEY, 'on'); return root.sessionStorage.getItem(KEY) === 'on'; } catch (_) { return false; }
  }
  function isActive() {
    // Embedded pages, including the Brand Hub, never show event tools.
    if (!root.embedSupport || root.embedSupport.isEmbedded()) return false;
    try { return root.sessionStorage.getItem(KEY) === 'on'; } catch (_) { return false; }
  }
  function disable() {
    try { root.sessionStorage.removeItem(KEY); } catch (_) { /* Storage is unavailable, so the mode was never on. */ }
    const badge = document.getElementById('event-mode');
    const hadFocus = badge?.contains(document.activeElement);
    badge?.remove();
    root.logoExportUI?.sync(false);
    if (hadFocus) document.querySelector('#save-button, a[href]')?.focus({ preventScroll: true });
  }
  function init() {
    if (!document.querySelector('#save-button, #marquee-stage') || document.getElementById('event-mode') || !isActive()) return;
    // Routed pages take only their main stylesheet from the shell, so load this one here.
    const styles = document.createElement('link');
    styles.rel = 'stylesheet';
    styles.href = 'css/event-mode.css?v=20261221-event';
    document.head.append(styles);
    const badge = document.createElement('div');
    badge.id = 'event-mode';
    badge.className = `event_mode${document.getElementById('save-button') ? ' is-editor' : ''}`;
    badge.setAttribute('role', 'group');
    badge.setAttribute('aria-label', 'Event mode');
    const label = document.createElement('span');
    label.textContent = 'Event mode';
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'event_mode-exit';
    exit.textContent = 'Exit';
    exit.setAttribute('aria-label', 'Exit event mode');
    exit.addEventListener('click', disable);
    badge.append(label, exit);
    document.body.append(badge);
  }
  root.eventMode = { enable, disable, isActive, init };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.eventMode;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);

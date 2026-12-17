/* Shared by the three sidebar tools and Export. A grip moves the boundary
   between preview and controls, never the document or the scrollport. */
const MobilePanelSize = (() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function limits(vertical, width, room, rem) {
    // Use the space inside the header and dock, including their safe areas.
    // Reserve a band proportional to the other axis. Tall tablets need more
    // preview width than a phone on its side, even at the same screen width.
    const preview = vertical
      ? Math.min(room * 0.4, Math.max(9 * rem, width * 0.44))
      : Math.min(width * 0.49, Math.max(16 * rem, width * 0.38, room * 0.8));
    const min = Math.round(vertical ? Math.min(15 * rem, room * 0.55) : Math.min(18 * rem, width * 0.45));
    const max = Math.round((vertical ? room : width) - preview);
    const standard = vertical ? Math.max(room * 0.59, room - 19 * rem) : Math.min(25 * rem, width * 0.55);
    // Leave room to expand and restore even in a short landscape window.
    const gap = Math.round((max - min) * 0.2);
    return { min, max, standard: clamp(Math.round(standard), min + gap, max - gap) };
  }

  function snap(size, { min, standard, max }) {
    // Leave free space between the magnets, even in split view.
    const radius = Math.min(18, (max - min) * 0.11);
    const nearest = [min, standard, max].reduce((a, b) =>
      Math.abs(size - a) < Math.abs(size - b) ? a : b);
    return Math.abs(size - nearest) <= radius ? nearest : clamp(size, min, max);
  }

  function create({ grips, viewer, dock, portrait, reduced, resize, stopMotion }) {
    const root = document.documentElement;
    const layout = viewer.closest('.app-layout');
    const canvas = viewer.querySelector('#p5-container');
    const fit = (w, h) => window.viewportZoomUtils.getFitLayout(w, h, 0);
    // Retain a separate preference for the bottom sheet and the side rail.
    const sizes = { height: {}, width: {} };
    let enabled = false;
    let bounds, axis, current, pointer, frame, preview;

    function apply(size) {
      current = size;
      root.style.setProperty('--studio-panel-size', size + 'px');
      if (!preview) return;
      const delta = preview.start - size;
      const next = fit(preview.width + (axis === 'width' ? delta : 0),
        preview.height + (axis === 'height' ? delta : 0));
      canvas.style.setProperty('--drag-scale', next.scale / preview.scale);
    }

    // Let the live canvas draw at its original resolution until the gesture
    // settles. The same uniform fit drives the mark during and after the drag.
    function begin() {
      cancelAnimationFrame(frame);
      if (preview) return;
      stopMotion();
      const width = viewer.clientWidth;
      const height = viewer.clientHeight;
      preview = { width, height, start: current, scale: fit(width, height).scale };
      canvas.style.setProperty('--drag-width', width + 'px');
      canvas.style.setProperty('--drag-height', height + 'px');
      viewer.setAttribute('data-resizing', '');
    }

    function finish() {
      cancelAnimationFrame(frame);
      pointer = null;
      if (!preview) return;
      preview = null;
      viewer.removeAttribute('data-resizing');
      for (const key of ['width', 'height', 'scale']) canvas.style.removeProperty('--drag-' + key);
      resize();
    }

    function sync() {
      if (!enabled) return;
      axis = portrait.matches ? 'height' : 'width';
      bounds = limits(portrait.matches, layout.clientWidth, Math.max(0, layout.clientHeight - dock.offsetHeight),
        parseFloat(getComputedStyle(root).fontSize));
      const preferred = sizes[axis].size ?? bounds.standard;
      apply(clamp(preferred, bounds.min, bounds.max));
      finish();
      updateLabels();
    }

    function updateLabels() {
      for (const grip of grips) {
        grip.setAttribute('aria-label', current === bounds.max ? 'Restore panel size' : 'Expand panel');
        grip.setAttribute('aria-description', 'Panel ' + axis + ' is ' + current +
          ' pixels. Drag or use the arrow keys to resize. Home minimizes. End maximizes.');
      }
    }

    function settle(target) {
      const from = current;
      const preference = sizes[axis];
      if (target === bounds.max && (preference.size ?? bounds.standard) < bounds.max) {
        preference.restore = preference.size;
      }
      preference.size = target === bounds.standard ? undefined : target;
      if (reduced.matches || target === from) {
        apply(target);
        if (preview) finish();
        else if (target !== from) resize();
        updateLabels();
        return;
      }
      begin();
      const start = performance.now();
      const duration = Math.abs(target - from) <= 18 ? 180 : 320;
      function move(now) {
        const t = clamp((now - start) / duration, 0, 1);
        apply(Math.round(target + (from - target) * (1 - t) ** 4));
        if (t < 1 && current !== target) frame = requestAnimationFrame(move);
        else {
          finish();
          updateLabels();
        }
      }
      frame = requestAnimationFrame(move);
    }

    function bind(grip) {
      let moved = false;
      const coordinate = event => axis === 'height' ? event.clientY : event.clientX;
      grip.addEventListener('pointerdown', event => {
        if (!enabled || !event.isPrimary || event.button !== 0 || pointer) return;
        moved = false;
        if (preview) finish();
        pointer = { id: event.pointerId, origin: coordinate(event), size: current };
        grip.focus({ preventScroll: true });
        grip.setPointerCapture(event.pointerId);
      });
      grip.addEventListener('pointermove', event => {
        if (event.pointerId !== pointer?.id) return;
        const delta = pointer.origin - coordinate(event);
        if (!moved && Math.abs(delta) < 4) return;
        moved = true;
        begin();
        const size = clamp(Math.round(pointer.size + delta), bounds.min, bounds.max);
        frame = requestAnimationFrame(() => apply(size));
      });
      grip.addEventListener('pointerup', event => {
        if (event.pointerId !== pointer?.id) return;
        const { size, origin } = pointer;
        pointer = null;
        if (!moved) return;
        cancelAnimationFrame(frame);
        apply(clamp(Math.round(size + origin - coordinate(event)), bounds.min, bounds.max));
        settle(snap(current, bounds));
      });
      const cancel = event => {
        if (event.pointerId === pointer?.id) sync();
      };
      grip.addEventListener('pointercancel', cancel);
      grip.addEventListener('lostpointercapture', cancel);
      grip.addEventListener('click', event => {
        if (!enabled || (moved && event.detail)) return;
        const { size, restore } = sizes[axis];
        const expanded = (preview ? size : current) === bounds.max;
        const previous = restore >= bounds.min && restore < bounds.max ? restore : bounds.standard;
        settle(expanded ? previous : bounds.max);
      });
      grip.addEventListener('keydown', event => {
        if (!enabled) return;
        const size = preview ? sizes[axis].size ?? bounds.standard : current;
        const values = { Home: bounds.min, End: bounds.max, ArrowUp: size + 16,
          ArrowLeft: size + 16, ArrowDown: size - 16, ArrowRight: size - 16 };
        if (!Object.hasOwn(values, event.key) || pointer) return;
        event.preventDefault();
        event.stopPropagation();
        settle(clamp(values[event.key], bounds.min, bounds.max));
      });
    }

    // WebKit can leave focus on Done when a pointer grabs a button.
    // Cancel the resize before either panel handles Escape as dismissal.
    document.addEventListener('keydown', event => {
      if (!pointer || event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      sync();
    }, true);
    grips.forEach(bind);
    const observer = new ResizeObserver(sync);
    portrait.addEventListener('change', sync);
    reduced.addEventListener('change', sync);
    function setCompact(value) {
      enabled = value;
      if (enabled) {
        observer.observe(layout);
        observer.observe(dock);
        sync();
      } else {
        observer.disconnect();
        finish();
        root.style.removeProperty('--studio-panel-size');
      }
    }
    return { setCompact, sync };
  }

  return { create, limits, snap };
})();
if (typeof module !== 'undefined') module.exports = MobilePanelSize;

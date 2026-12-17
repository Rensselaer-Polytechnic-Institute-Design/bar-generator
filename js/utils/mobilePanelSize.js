/* Shared by the three sidebar tools and Export. A grip moves the boundary
   between preview and controls, never the document or the scrollport. */
const MobilePanelSize = (() => {
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function limits(vertical, width, room, rem) {
    // Use the space inside the header and dock, including their safe areas.
    // Reserve a band proportional to the other axis. Tall tablets need more
    // preview width than a phone on its side, even at the same screen width.
    const preview = vertical
      ? Math.min(room * 0.36, Math.max(8 * rem, width * 0.38))
      : Math.min(width * 0.48, Math.max(15 * rem, width * 0.34, room * 0.75));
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

  // Velocity is in CSS pixels/ms. Keep precise placement after a pause and
  // bound the travel of a flick so a short correction cannot throw a panel away.
  function release(size, speed, bounds) {
    const { min } = bounds;
    const travel = Math.min(min * 0.55, 112);
    const coast = Math.sign(speed) * Math.min(travel, Math.max(0, Math.abs(speed) - 0.18) * 88);
    const projected = size + coast;
    if (size < min * 0.6 || (size < min && projected < min * 0.6)) return 0;
    return snap(projected, bounds);
  }

  function create({ grips, viewer, dock, portrait, reduced, resize, stopMotion, dismiss, trackZoom }) {
    const root = document.documentElement;
    const layout = viewer.closest('.app-layout');
    const canvas = viewer.querySelector('#p5-container');
    const fit = (w, h) => window.viewportZoomUtils.getFitLayout(w, h, 0);
    // Retain a separate preference for the bottom sheet and the side rail.
    const sizes = { height: {}, width: {} };
    let enabled = false;
    let bounds, axis, current, pointer, frame, preview;
    let referenceScale, switcherHeight;
    const switcher = document.getElementById('studio-switcher');

    function apply(size) {
      current = size;
      // Below minimum, slide the intact panel behind the dock instead of
      // squeezing its header and controls. Return space for the style ticker.
      const pull = Math.max(0, bounds.min - size);
      const reclaim = pull * Math.max(0, 1 - switcherHeight / Math.max(1, bounds.min));
      root.style.setProperty('--studio-panel-size', Math.max(bounds.min, size) + 'px');
      root.style.setProperty('--studio-pull', pull + 'px');
      root.style.setProperty('--studio-reclaim', reclaim + 'px');
      if (!preview) return;
      const delta = preview.start - Math.max(bounds.min, size) + reclaim;
      const next = fit(preview.width + (axis === 'width' ? delta : 0),
        preview.height + (axis === 'height' ? delta : 0));
      canvas.style.setProperty('--drag-scale', trackZoom(next.scale / referenceScale));
    }

    // Let the live canvas draw at its original resolution until the gesture
    // settles. The same uniform fit drives the mark during and after the drag.
    function begin() {
      cancelAnimationFrame(frame);
      if (preview) return;
      stopMotion();
      const width = viewer.clientWidth;
      const height = viewer.clientHeight;
      preview = { width, height, start: current };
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
      if (current === 0) {
        dismiss();
        apply(clamp(sizes[axis].size ?? bounds.standard, bounds.min, bounds.max));
      }
      resize();
    }

    function sync() {
      if (!enabled) return;
      axis = portrait.matches ? 'height' : 'width';
      const room = Math.max(1, layout.clientHeight - dock.offsetHeight);
      switcherHeight = portrait.matches ? Math.round(parseFloat(getComputedStyle(switcher).height) || 0) : 0;
      referenceScale = window.viewportZoomUtils.getFitLayout(layout.clientWidth, room, switcherHeight).scale;
      bounds = limits(portrait.matches, layout.clientWidth, room, parseFloat(getComputedStyle(root).fontSize));
      const preferred = sizes[axis].size ?? bounds.standard;
      apply(clamp(preferred, bounds.min, bounds.max));
      finish();
      updateLabels();
    }

    function updateLabels() {
      for (const grip of grips) {
        grip.setAttribute('aria-label', current === bounds.max ? 'Restore panel size' : 'Expand panel');
        grip.setAttribute('aria-description', 'Panel ' + axis + ' is ' + current +
          ' pixels. Drag or use the arrow keys to resize. Drag ' + (axis === 'height' ? 'down' : 'right') +
          ' to close. Home minimizes. End maximizes.');
      }
    }

    function settle(target, speed = 0) {
      const from = current;
      const preference = sizes[axis];
      if (target === bounds.max && (preference.size ?? bounds.standard) < bounds.max) {
        preference.restore = preference.size;
      }
      // Dismissing a tool never replaces the last useful size.
      if (target) preference.size = target === bounds.standard ? undefined : target;
      if (reduced.matches || target === from) {
        apply(target);
        if (preview) finish();
        else if (target !== from) resize();
        updateLabels();
        return;
      }
      begin();
      const start = performance.now();
      const distance = target - from;
      const duration = clamp(175 + Math.abs(distance) * 0.65, 180, 340);
      // Cubic Hermite easing carries the release velocity into a zero-speed
      // landing. The slope cap prevents overshoot or a reversal at a magnet.
      const slope = Math.abs(speed) > 0.18 ? clamp(speed * duration / distance, 0, 3) : 3;
      function move(now) {
        const t = clamp((now - start) / duration, 0, 1);
        const progress = t * t * (3 - 2 * t) + slope * t * (1 - t) ** 2;
        apply(t === 1 ? target : from + distance * progress);
        if (t < 1) frame = requestAnimationFrame(move);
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
        pointer = { id: event.pointerId, origin: coordinate(event), size: current,
          time: event.timeStamp, last: coordinate(event), speed: 0 };
        grip.focus({ preventScroll: true });
        grip.setPointerCapture(event.pointerId);
      });
      grip.addEventListener('pointermove', event => {
        if (event.pointerId !== pointer?.id) return;
        const delta = pointer.origin - coordinate(event);
        if (!moved && Math.abs(delta) < 4) return;
        moved = true;
        begin();
        const dt = event.timeStamp - pointer.time;
        if (dt > 0) {
          const velocity = clamp((pointer.last - coordinate(event)) / dt, -2, 2);
          pointer.speed += (velocity - pointer.speed) * (1 - Math.exp(-dt / 36));
          pointer.time = event.timeStamp;
          pointer.last = coordinate(event);
        }
        const size = clamp(pointer.size + delta, 0, bounds.max);
        frame = requestAnimationFrame(() => apply(size));
      });
      grip.addEventListener('pointerup', event => {
        if (event.pointerId !== pointer?.id) return;
        const { size, origin, speed, time } = pointer;
        pointer = null;
        if (!moved) return;
        cancelAnimationFrame(frame);
        apply(clamp(size + origin - coordinate(event), 0, bounds.max));
        const velocity = reduced.matches ? 0 : speed * Math.exp(-Math.max(0, event.timeStamp - time) / 40);
        settle(Math.round(release(current, velocity, bounds)), velocity);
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
        for (const key of ['panel-size', 'pull', 'reclaim']) root.style.removeProperty('--studio-' + key);
      }
    }
    return { setCompact, sync, get referenceScale() { return referenceScale; } };
  }

  return { create, limits, snap, release };
})();
if (typeof module !== 'undefined') module.exports = MobilePanelSize;

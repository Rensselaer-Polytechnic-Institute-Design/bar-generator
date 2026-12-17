/* A compact view of the existing controls. The selects remain the source of
   truth for routes, restoration, availability, parameters and exports. */
window.MobileStudio = (() => {
  const byId = id => document.getElementById(id);
  const available = option => !option.disabled && !option.hidden && !option.parentElement.disabled;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation: portrait)');

  function create({ sidebar, scroller, adjust, styleSelect, colorModeSelect, resize, previewLayout, setExportVisible }) {
    const tools = { style: byId('studio-style'), color: byId('studio-color'), adjust };
    const choices = byId('studio-choices');
    const title = byId('studio-title');
    const guidance = byId('secondary-color-help');
    const colorLabel = byId('color-mode-select-label');
    const grip = byId('studio-grip');
    const done = byId('mobile-controls-close');
    const more = byId('sidebar-more');
    const exportButton = byId('save-button');
    const exportDone = byId('studio-export-close');
    const save = exportButton.parentElement;
    const panelOrder = [...Object.keys(tools), 'export'];
    const exportMenu = byId('save-menu');
    const exportScroll = byId('export-scroll');
    const updateExportFade = () => {
      const remaining = exportScroll.scrollHeight - exportScroll.clientHeight - exportScroll.scrollTop;
      exportMenu.toggleAttribute('data-more', remaining > 1);
      // Taper the cue over the final pixels instead of shading a fully visible action.
      exportMenu.style.setProperty('--export-remaining', Math.max(0, remaining) + 'px');
    };
    // The available formats and status message can change while the sheet is open.
    const exportObserver = new ResizeObserver(updateExportFade);
    exportObserver.observe(exportScroll);
    for (const section of exportScroll.children) exportObserver.observe(section);
    exportScroll.addEventListener('scroll', updateExportFade, { passive: true });
    const viewer = document.querySelector('.canvas-viewport');
    const name = byId('studio-name');
    const position = byId('studio-position');
    const ordinal = byId('studio-ordinal');
    const info = byId('bar-information');
    const footer = byId('sidebar-footer');
    let compact = false;
    let styleRows;
    let active = null;
    let focusFrame;
    let returnFocus;
    let drag;
    const animations = new Map();

    function stop(element) {
      animations.get(element)?.cancel();
      animations.delete(element);
    }

    function cancelMotion() {
      animations.forEach(motion => motion.cancel());
      animations.clear();
    }

    function animate(element, frames, duration = 320) {
      stop(element);
      if (reduced.matches || !element.animate) return;
      const motion = element.animate(frames, { duration, easing: 'cubic-bezier(.2,.82,.22,1)' });
      animations.set(element, motion);
      motion.onfinish = () => { if (animations.get(element) === motion) animations.delete(element); };
    }

    function selectOption(select, option) {
      if (!available(option) || option.selected) return;
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function buildChoices(select) {
      // The default style drawings are independent of the current parameters.
      // Reuse those SVG nodes when switching back from the theme list.
      if (select === styleSelect && styleRows) {
        choices.replaceChildren(...styleRows);
        return;
      }
      const fragment = document.createDocumentFragment();
      let group;
      for (const option of select.options) {
        if (!available(option)) continue;
        const label = option.parentElement.label;
        if (label && group !== label) {
          group = label;
          const section = document.createElement('h3');
          section.textContent = label;
          fragment.append(section);
        }
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'studio_choice';
        row.dataset.choice = option.value;
        row.textContent = option.textContent;
        if (select === styleSelect) {
          window.SelectorPreviews.decorate(row, select, option, 'studio-');
        } else {
          row.id = 'studio-color-' + option.value;
          window.SelectorPreviews.addColorPreview(row, option.value);
        }
        row.addEventListener('click', () => selectOption(select, option));
        fragment.append(row);
      }
      if (select === styleSelect) styleRows = Array.from(fragment.children);
      else {
        choices.dataset.previewStyle = styleSelect.value;
        window.SelectorPreviews.renderColorSamples(fragment, styleSelect.value);
      }
      choices.replaceChildren(fragment);
    }

    function syncSelection() {
      if (!compact) return;
      const styles = Array.from(styleSelect.options).filter(available);
      const current = styleSelect.selectedOptions[0];
      if (!current) return;
      if (name.textContent !== current.textContent) name.textContent = current.textContent;
      const index = styles.indexOf(current);
      if (position.childElementCount !== styles.length) {
        position.replaceChildren(...styles.map(() => {
          const tick = document.createElement('span');
          tick.className = 'studio_tick';
          return tick;
        }));
      }
      // Retain the same ticks so only the outgoing and incoming bars animate.
      const previous = position.querySelector('.is-current');
      if (previous !== position.children[index]) {
        previous?.classList.remove('is-current');
        position.children[index]?.classList.add('is-current');
        ordinal.textContent = index < 0 ? '' : (index + 1) + ' of ' + styles.length;
      }
      title.textContent = active === 'style' || active === 'color'
        ? tools[active].textContent.trim() : current.textContent;
      if (active === 'adjust') {
        const fixed = ![...scroller.querySelectorAll('[data-parameter-actions]')].some(group =>
          !group.hidden && group.style.display !== 'none');
        if (sidebar.hasAttribute('data-fixed') !== fixed) info.open = fixed;
        sidebar.toggleAttribute('data-fixed', fixed);
      }
      if (active === 'style' || active === 'color') {
        if (active === 'color' && choices.dataset.previewStyle !== styleSelect.value) {
          buildChoices(colorModeSelect);
        }
        const select = active === 'style' ? styleSelect : colorModeSelect;
        for (const row of choices.querySelectorAll('[data-choice]')) {
          row.setAttribute('aria-pressed', String(row.dataset.choice === select.value));
        }
      }
    }

    function syncTools(expanded) {
      for (const [key, button] of Object.entries(tools)) {
        button.setAttribute('aria-expanded', String(expanded && key === active));
      }
      adjust.setAttribute('aria-label', expanded && active === 'adjust' ? 'Close adjustments' : 'Adjust bar');
    }

    function setCompact(value) {
      if (compact === value) return;
      compact = value;
      more.open = false;
      choices.replaceChildren();
      styleRows = null;
      active = compact && !exportMenu.classList.contains('hidden') ? 'export' : null;
      exportMenu.removeAttribute('data-swap');
      cancelAnimationFrame(focusFrame);
      cancelDrag();
      cancelMotion();
      delete sidebar.dataset.panel;
      delete sidebar.dataset.tall;
      if (sidebar.hasAttribute('data-fixed')) info.open = false;
      delete sidebar.dataset.fixed;
      // Keep tab order matched to the visible order in both layouts.
      const report = byId('report-problem-btn');
      report.classList.toggle('sidebar_more-option', compact);
      if (compact) {
        syncTools(false);
        title.after(guidance);
        save.before(adjust);
        byId('keyboard-shortcuts-trigger').before(report);
      } else {
        colorLabel.after(guidance);
        save.after(adjust);
        more.before(report);
      }
      syncSelection();
    }

    // Commit one canvas resize, then move its visual center from the previous
    // fit. A uniform transform never alters the model, canvas pixels or zoom.
    function changeLayout(change) {
      const before = previewLayout();
      if (before && animations.has(viewer)) {
        const transform = getComputedStyle(viewer).transform;
        const matrix = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
        before.centerX = before.centerX * matrix.a + matrix.e;
        before.centerY = before.centerY * matrix.d + matrix.f;
        before.scale *= matrix.a;
      }
      stop(viewer);
      change();
      resize();
      const after = previewLayout();
      if (!before || !after || reduced.matches || !after.scale) return;
      const scale = before.scale / after.scale;
      const x = before.centerX - after.centerX * scale;
      const y = before.centerY - after.centerY * scale;
      animate(viewer, [
        { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' },
        { transform: 'none' }
      ], 370);
    }

    function setTall(tall) {
      sidebar.toggleAttribute('data-tall', tall);
      grip.setAttribute('aria-label', tall ? 'Reduce controls height' : 'Expand controls');
    }

    function toggle(panel, opener) {
      if (!compact) return;
      const previous = active;
      const next = panel === previous ? null : panel || (previous ? null : 'adjust');
      const fromExport = previous === 'export';
      const toExport = next === 'export';
      const swapping = Boolean(previous && next);
      const changesSheet = fromExport || toExport;
      const offset = (fromExport ? exportMenu : sidebar).getBoundingClientRect();
      cancelAnimationFrame(focusFrame);
      const reversing = !previous && animations.has(sidebar);
      if (!swapping || changesSheet) stop(sidebar);
      stop(exportMenu);
      cancelDrag();
      more.open = false;
      active = next;
      const direction = portrait.matches ? 'translateY' : 'translateX';
      const outside = direction + '(102%)';

      if (next && !toExport) {
        returnFocus = opener || tools[next];
        if (!previous) setTall(false);
        sidebar.dataset.panel = next;
        if (next !== 'adjust') buildChoices(next === 'style' ? styleSelect : colorModeSelect);
        syncSelection();
      }

      // Commit the outgoing and incoming surfaces in a single viewport fit.
      // A switch must never visit the closed state or focus the old trigger.
      if (!swapping || changesSheet) {
        changeLayout(() => {
          sidebar.classList.toggle('active', Boolean(next && !toExport));
          if (changesSheet) {
            exportMenu.toggleAttribute('data-swap', swapping);
            setExportVisible(toExport);
          }
        });
      } else syncTools(true);

      if (!next) {
        if (fromExport) return; // Escape and Done restore focus, outside taps keep theirs.
        const target = returnFocus?.getClientRects().length ? returnFocus : tools[previous];
        target.focus({ preventScroll: true });
        const rest = sidebar.getBoundingClientRect();
        const start = portrait.matches ? offset.top - rest.top : offset.left - rest.left;
        animate(sidebar, [
          { visibility: 'visible', opacity: 1, transform: direction + '(' + start + 'px)' },
          { visibility: 'visible', opacity: 1, transform: outside }
        ], 245);
        return;
      }

      if (swapping) {
        const delta = panelOrder.indexOf(next) - panelOrder.indexOf(previous);
        const fixed = next === 'adjust' && sidebar.hasAttribute('data-fixed');
        const content = toExport ? exportScroll : fixed ? footer : scroller;
        // Keep list centering relative to the destination height. Otherwise
        // the taller Export sheet clamps scrollTop during the return trip.
        const list = next === 'color' || next === 'style';
        const bounds = list ? { maxHeight: scroller.clientHeight + 'px' } : {};
        if (changesSheet && portrait.matches) {
          const incoming = toExport ? exportMenu : sidebar;
          const height = incoming.getBoundingClientRect().height;
          animate(incoming, [{ height: offset.height + 'px' }, { height: height + 'px' }]);
        }
        animate(content, [{ ...bounds, opacity: 0.2, transform: 'translateX(' + Math.sign(delta) * 20 + 'px)' },
          { ...bounds, opacity: 1, transform: 'none' }], 240);
      } else if (!toExport) {
        const rest = sidebar.getBoundingClientRect();
        const delta = portrait.matches ? offset.top - rest.top : offset.left - rest.left;
        animate(sidebar, [{ transform: reversing ? direction + '(' + delta + 'px)' : outside },
          { transform: 'none' }], 360);
      }
      if (toExport) {
        exportScroll.scrollTop = 0;
        exportDone.focus({ preventScroll: true });
        return;
      }
      scroller.scrollTop = 0;
      if (next !== 'adjust') {
        const row = choices.querySelector('[aria-pressed="true"]');
        if (row) {
          // Align to a complete row even when earlier labels wrap to two lines.
          let first = row;
          while (first.previousElementSibling && row.offsetTop - first.previousElementSibling.offsetTop
            <= (scroller.clientHeight - row.offsetHeight) / 2) first = first.previousElementSibling;
          // Keep a nearby section heading with its first row.
          if (first.previousElementSibling?.tagName === 'H3') first = first.previousElementSibling;
          scroller.scrollTop = first.offsetTop - (first.tagName === 'H3' ? 6 : 24);
        }
      }
      focusFrame = requestAnimationFrame(() => {
        if (active === next && !sidebar.contains(document.activeElement)) done.focus({ preventScroll: true });
      });
    }

    function step(direction) {
      const styles = Array.from(styleSelect.options).filter(available);
      const index = styles.indexOf(styleSelect.selectedOptions[0]);
      if (!styles.length) return;
      selectOption(styleSelect, styles[(index + direction + styles.length) % styles.length]);
      animate(name, [{ opacity: 0, translate: direction * 18 + 'px 0' }, { opacity: 1, translate: 'none' }], 260);
    }

    function expand(tall) {
      const top = sidebar.getBoundingClientRect().top;
      stop(sidebar);
      cancelDrag();
      changeLayout(() => setTall(tall));
      const delta = top - sidebar.getBoundingClientRect().top;
      animate(sidebar, [{ transform: 'translateY(' + delta + 'px)' }, { transform: 'none' }]);
    }

    function cancelDrag() {
      drag = null;
      sidebar.style.removeProperty('transform');
      name.style.removeProperty('translate');
    }

    // Only these two handles capture gestures. Native list scrolling, ranges,
    // text editing and the two-finger canvas viewer keep their own events.
    function bindHandle(handle, vertical) {
      let suppressClick = false;
      handle.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0 || drag || (vertical && !portrait.matches)) return;
        suppressClick = false;
        const start = vertical ? event.clientY : event.clientX;
        drag = { id: event.pointerId, start, distance: 0 };
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove', event => {
        if (event.pointerId !== drag?.id) return;
        const delta = (vertical ? event.clientY : event.clientX) - drag.start;
        if (Math.abs(delta) < 6 && !suppressClick) return;
        suppressClick = true;
        drag.distance = delta;
        if (reduced.matches) return;
        if (vertical) {
          stop(sidebar);
          sidebar.style.transform = 'translateY(' + Math.max(-24, delta < 0 ? delta / 4 : delta) + 'px)';
        } else name.style.translate = Math.sign(delta) * Math.min(52, Math.abs(delta) * 0.6) + 'px 0';
      });
      handle.addEventListener('pointerup', event => {
        if (event.pointerId !== drag?.id) return;
        const delta = drag.distance;
        if (vertical && suppressClick) {
          if (delta > 56) toggle();
          else expand(delta < -28 || sidebar.hasAttribute('data-tall'));
        } else {
          cancelDrag();
          if (!vertical && Math.abs(delta) > 34) step(-Math.sign(delta));
        }
      });
      handle.addEventListener('lostpointercapture', event => {
        if (drag?.id === event.pointerId) cancelDrag();
      });
      handle.addEventListener('click', event => {
        if (suppressClick && event.detail) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);
    }

    bindHandle(grip, true);
    bindHandle(byId('studio-current'), false);
    grip.addEventListener('click', () => expand(!sidebar.hasAttribute('data-tall')));
    byId('studio-current').addEventListener('click', event => toggle('style', event.currentTarget));
    byId('studio-previous').addEventListener('click', () => step(-1));
    byId('studio-next').addEventListener('click', () => step(1));
    tools.style.addEventListener('click', () => toggle('style'));
    tools.color.addEventListener('click', () => toggle('color'));
    done.addEventListener('click', () => toggle());
    exportDone.addEventListener('click', () => {
      toggle('export');
      exportButton.focus({ preventScroll: true });
    });
    reduced.addEventListener('change', cancelMotion);
    portrait.addEventListener('change', () => {
      cancelDrag();
      cancelMotion();
    });
    return { toggle, syncTools, setCompact, syncSelection, step };
  }
  return { create };
})();

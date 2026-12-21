/* Print one design on one sheet through the browser's own print dialog.
 * Sizes are the finished stock of the Canon SELPHY CP1500, in millimetres. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.logoPrint = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  const PAPERS = Object.freeze({
    card: Object.freeze({ width: 86, height: 54, label: '86 × 54 mm' }),
    square: Object.freeze({ width: 54, height: 54, label: '54 × 54 mm' }),
    postcard: Object.freeze({ width: 148, height: 100, label: '148 × 100 mm' })
  });
  // The brand minimum is 0.25 in (6.35 mm). The rest allows for borderless
  // printing, which enlarges the page slightly and trims its edges.
  const MARGIN_MM = 8;
  function paper(value) { return Object.hasOwn(PAPERS, value) ? PAPERS[value] : PAPERS.card; }

  // Scale the official artwork uniformly and centre it. Returns a page-sized
  // viewBox in logo units, so no logo or pattern coordinate changes.
  function layout(geometry, composition, sheet) {
    const barOnly = composition === 'bar';
    const top = barOnly ? geometry.barY : 0;
    const height = barOnly ? geometry.barHeight : geometry.totalHeight;
    const mmPerUnit = Math.min((sheet.width - 2 * MARGIN_MM) / geometry.width, (sheet.height - 2 * MARGIN_MM) / height);
    const pageWidth = sheet.width / mmPerUnit, pageHeight = sheet.height / mmPerUnit;
    return { mmPerUnit, x: (geometry.width - pageWidth) / 2, y: top + (height - pageHeight) / 2, width: pageWidth, height: pageHeight };
  }

  function pageMarkup(snapshot, sheet) {
    const frame = layout(snapshot.geometry, snapshot.composition, sheet);
    const xml = new root.DOMParser().parseFromString(snapshot.svgSource, 'image/svg+xml');
    if (xml.querySelector('parsererror')) throw new Error('The design could not be prepared for print.');
    const svg = xml.documentElement;
    const title = svg.querySelector('title')?.textContent || 'RPI logo';
    // Replace the framed matte with one that runs past every paper edge. Drawn
    // as vector ink, it prints even when the browser drops page backgrounds.
    svg.querySelector('[data-export-background]')?.remove();
    svg.setAttribute('width', `${sheet.width}mm`);
    svg.setAttribute('height', `${sheet.height}mm`);
    svg.setAttribute('viewBox', `${frame.x} ${frame.y} ${frame.width} ${frame.height}`);
    const safeTitle = title.replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[char]);
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${safeTitle}</title><style>
@page { size: ${sheet.width}mm ${sheet.height}mm; margin: 0; }
html, body { margin: 0; padding: 0; height: 100%; }
svg { display: block; position: absolute; top: 0; left: 0; }
.print_background { position: fixed; top: -1mm; left: -1mm; width: calc(100% + 2mm); height: calc(100% + 2mm); }
</style></head><body><svg class="print_background" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="${snapshot.background}"/></svg>${new root.XMLSerializer().serializeToString(svg)}</body></html>`;
  }

  let frame = null;
  function openFrame(markup) {
    // Keep one frame. Removing it while a dialog is open cancels the job in
    // some browsers, and print() has no reliable completion signal.
    frame?.remove();
    frame = document.createElement('iframe');
    frame.title = 'Print layout';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;visibility:hidden';
    const loaded = new Promise((resolve, reject) => {
      frame.addEventListener('load', resolve, { once: true });
      setTimeout(() => reject(new Error('The print page did not load. Try again.')), 10000);
    });
    frame.srcdoc = markup;
    document.body.appendChild(frame);
    return loaded.then(() => frame.contentWindow);
  }

  async function print() {
    if (!root.eventMode?.isActive()) return null;
    const job = root.logoExportUI.begin('print');
    if (!job) return null;
    job.triggerId = 'print-design';
    try {
      const sheet = paper(document.getElementById('print-paper')?.value);
      const snapshot = captureLogoExportSnapshot({ format: 'print' });
      job.paper = sheet.label;
      root.logoExportUI.describe(job, snapshot);
      const target = await openFrame(pageMarkup(snapshot, sheet));
      if (job.controller.signal.aborted) throw new DOMException('Print cancelled.', 'AbortError');
      root.logoExportUI.message(job, 'Opening the print dialog…');
      target.print();
      // The dialog does not report whether paper was printed.
      root.logoExportUI.finish(job, 'printed', 'Print dialog opened.');
      return { sheet, snapshot };
    } catch (error) {
      const cancelled = error.name === 'AbortError';
      root.logoExportUI.finish(job, cancelled ? 'cancelled' : 'error', cancelled ? 'Print cancelled.' : `Print failed: ${error.message}`);
      if (!cancelled) console.error('Print error:', error);
      return null;
    }
  }

  function sync(credits = false) {
    const group = document.getElementById('print-actions');
    if (!group) return;
    // Event mode is never active in an embedded page. The Brand Hub frame does
    // not allow dialogs, so print() would be ignored there.
    group.hidden = credits || !root.eventMode?.isActive();
    const blocked = Boolean(root.logoExportUI?.isBusy() || root.logoExportUI?.exportBlocker?.());
    for (const id of ['print-design', 'print-paper']) document.getElementById(id).disabled = blocked;
    const background = root.themeModeUtils?.COLOR_SCHEMES?.[document.getElementById('color-mode-select')?.value]?.backgroundName;
    document.getElementById('print-note').textContent = `${paper(document.getElementById('print-paper').value).label}${background ? ` · ${background} fills the paper` : ''}`;
  }

  function init() {
    document.getElementById('print-design')?.addEventListener('click', print);
    document.getElementById('print-paper')?.addEventListener('change', () => root.logoExportUI.sync(false));
    sync();
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
  return { PAPERS, MARGIN_MM, paper, layout, pageMarkup, sync, print };
});

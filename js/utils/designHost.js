// Only the direct Brand Hub parent may receive designs. Local preview pairs
// are permitted when BOTH documents run on loopback.
(function (scope) {
  const brandPage = 'https://brand.rpi.edu/document/4#/-/the-bar-generator';
  const brandOrigin = new URL(brandPage).origin;
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
  const trusted = origin => origin === brandOrigin || (local.test(location.origin) && local.test(origin));

  function connect(onReady) {
    if (scope.parent === scope) return;
    const parentOrigin = location.ancestorOrigins?.[0] || brandOrigin;
    let connected = false;
    function hello() {
      if (trusted(parentOrigin)) scope.parent.postMessage({ type: 'rpi:design:hello' }, parentOrigin);
    }
    scope.addEventListener('message', event => {
      if (connected || event.source !== scope.parent || event.data?.type !== 'rpi:design:ready' || !trusted(event.origin)) return;
      connected = true;
      const target = event.origin;
      onReady(code => scope.parent.postMessage({ type: 'rpi:design:update', code }, target));
    });
    // A restored frame can have a different design than the host address.
    scope.addEventListener('pageshow', event => {
      if (event.persisted) { connected = false; hello(); }
    });
    hello();
  }

  scope.DesignHost = { brandPage, connect };
  // Clear the previous editor code only after navigation actually reaches Home.
  if (document.currentScript?.hasAttribute('data-design-launcher')) connect(send => send(null));
})(window);

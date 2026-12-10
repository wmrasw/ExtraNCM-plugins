plugin.onLoad(function (ctx) {
  var DEFAULTS = { enabled: true, accent: '#6ea8fe', intensity: 0.18 };
  var el = document.createElement('div');
  el.id = 'extrancm-template-theme-tint';
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483640;transition:opacity .2s;';
  function apply(cfg) {
    cfg = Object.assign({}, DEFAULTS, cfg || {});
    var opacity = cfg.enabled === false ? 0 : Math.max(0, Math.min(0.4, Number(cfg.intensity) || 0));
    el.style.opacity = String(opacity);
    el.style.background = 'radial-gradient(120% 90% at 20% 0%, ' + String(cfg.accent || DEFAULTS.accent) + ' 0%, transparent 70%)';
  }
  (document.body || document.documentElement).appendChild(el);
  apply(ctx.config || {});
  ctx.onConfigChange(function (_ctx, next) { apply(next); });
  ctx.dispose(function () { if (el.parentNode) el.parentNode.removeChild(el); });
});

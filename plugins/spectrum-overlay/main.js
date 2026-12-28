(function () {
  'use strict';

  var CANVAS_ID = 'extrancm-spectrum-overlay';
  var DEBUG_ID = 'extrancm-spectrum-debug';
  var DEBUG_STORAGE_KEY = 'debugOpen';
  var BARS = 56;
  var HEIGHT = 96;
  var FPS = 30;

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function readDebugPref(ctx) {
    try {
      var v = ctx.storage.get(DEBUG_STORAGE_KEY, true);
      return v !== false && v !== 0 && v !== '0';
    } catch (e) { return true; }
  }
  function writeDebugPref(ctx, open) {
    try { ctx.storage.set(DEBUG_STORAGE_KEY, !!open); } catch (e) {}
  }

  function createCanvas() {
    var old = document.getElementById(CANVAS_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var canvas = document.createElement('canvas');
    canvas.id = CANVAS_ID;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = [
      'position:fixed', 'left:0', 'right:0', 'bottom:0', 'width:100%',
      'height:' + HEIGHT + 'px', 'pointer-events:none',
      'z-index:2147483647', 'opacity:.96', 'display:block'
    ].join(';');
    (document.body || document.documentElement).appendChild(canvas);
    return canvas;
  }

  function createDebug() {
    var old = document.getElementById(DEBUG_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement('div');
    box.id = DEBUG_ID;
    box.style.cssText = [
      'position:fixed', 'top:10px', 'right:10px', 'z-index:2147483647',
      'min-width:250px', 'max-width:340px', 'box-sizing:border-box',
      'background:rgba(12,14,20,.90)', 'color:#dfe7ff',
      'border:1px solid rgba(140,190,255,.38)', 'border-radius:8px',
      'box-shadow:0 8px 24px rgba(0,0,0,.32)', 'font:11px/1.5 Consolas,monospace',
      'pointer-events:auto', 'user-select:text'
    ].join(';');
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;color:#9fc4ff;font-weight:600;';
    var title = document.createElement('span');
    title.textContent = '频谱调试';
    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.title = '关闭（Ctrl+Alt+Shift+S 重新打开）';
    close.style.cssText = 'border:0;background:transparent;color:#dfe7ff;cursor:pointer;font:16px/1 Consolas,monospace;padding:0 2px;';
    head.appendChild(title);
    head.appendChild(close);
    var body = document.createElement('pre');
    body.style.cssText = 'margin:0;white-space:pre-wrap;word-break:break-all;font:inherit;';
    box.appendChild(head);
    box.appendChild(body);
    (document.body || document.documentElement).appendChild(box);
    return { box: box, body: body, close: close };
  }

  plugin.onLoad(async function (ctx) {
    var debugOpen = readDebugPref(ctx);
    var debug = null;
    var canvas = null;
    var stream = null;
    var onResize = null;
    var state = { raf: 0, stopped: false, last: 0, size: null, barGrad: null, lineGrad: null };
    var stats = {
      startedAt: performance.now(),
      updates: 0,
      times: [],
      lastBins: [],
      lastMeta: null,
      error: null,
      streamId: null,
      lastRender: 0,
      cacheAge: null,
      netAge: null,
      totalAge: null,
      maxCacheAge: 0,
      maxNetAge: 0,
      maxTotalAge: 0
    };
    try { window.__spectrumOverlayStats = stats; } catch (e) {}

    function cleanup() {
      if (state.stopped) return;
      state.stopped = true;
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
      if (onResize) window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onDebugHotkey, true);
      try { if (stream && stream.close) stream.close(); } catch (e) {}
      stream = null;
      if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      canvas = null;
      if (debug && debug.box.parentNode) debug.box.parentNode.removeChild(debug.box);
      debug = null;
    }

    // 先注册 cleanup 再挂监听 / 开始异步 openFFT：任一提前 return 或加载中途被禁用都能收尾。
    if (ctx && typeof ctx.dispose === 'function') ctx.dispose(cleanup);
    else if (ctx && typeof ctx.onUnload === 'function') ctx.onUnload(cleanup);

    function ensureDebug() {
      if (!debug) debug = createDebug();
      if (debug && debug.close && !debug.close.__bound) {
        debug.close.__bound = true;
        debug.close.addEventListener('click', function () { setDebug(false); });
      }
      return debug;
    }

    function renderDebug(force) {
      if (!debugOpen) return;
      var now = performance.now();
      if (!force && now - stats.lastRender < 200) return;
      stats.lastRender = now;
      var d = ensureDebug();
      if (!d) return;
      stats.times = stats.times.filter(function (t) { return now - t < 1000; });
      var bins = stats.lastBins || [];
      var shown = bins.slice(0, 12).map(function (v) { return Number(v || 0).toFixed(2); }).join(' ');
      var max = 0, sum = 0;
      for (var i = 0; i < bins.length; i++) { max = Math.max(max, Number(bins[i]) || 0); sum += Number(bins[i]) || 0; }
      var age = stats.lastMeta && stats.lastMeta.at ? Math.max(0, Math.round(Date.now() - stats.lastMeta.at)) : null;
      var cacheAge = stats.cacheAge;
      var netAge = stats.netAge;
      var streamStatus = stats.error ? '错误' : (stats.updates ? (age != null && age > 250 ? '等待新数据' : '运行中') : '等待数据');
      var lines = [];
      lines.push('状态: ' + streamStatus);
      lines.push('stream: ' + (stats.streamId != null ? stats.streamId : '-') + '  updates: ' + stats.updates);
      lines.push('fps: ' + stats.times.length + '  age: ' + (age == null ? '-' : age + 'ms') + '  cache/net: ' + (cacheAge == null ? '-' : cacheAge + '/' + netAge) + 'ms');
      lines.push('max age: ' + stats.maxTotalAge + 'ms  max cache/net: ' + stats.maxCacheAge + '/' + stats.maxNetAge + 'ms');
      lines.push('bins: ' + (bins.length || 0) + '  max: ' + max.toFixed(2) + '  avg: ' + (bins.length ? (sum / bins.length).toFixed(2) : '-'));
      lines.push('data: ' + (shown || '-'));
      if (stats.error) lines.push('error: ' + stats.error);
      d.body.textContent = lines.join('\n');
      d.box.style.display = 'block';
    }

    function setDebug(open) {
      debugOpen = !!open;
      writeDebugPref(ctx, debugOpen);
      if (debugOpen) { ensureDebug(); renderDebug(true); }
      else if (debug) debug.box.style.display = 'none';
    }

    function onDebugHotkey(e) {
      if (e.ctrlKey && e.altKey && e.shiftKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        setDebug(!debugOpen);
      }
    }

    function failInit(message) {
      stats.error = message;
      renderDebug(true);
      console.warn('[spectrum-overlay] ' + message);
      cleanup();
    }

    if (debugOpen) { ensureDebug(); renderDebug(true); }
    document.addEventListener('keydown', onDebugHotkey, true);

    if (!ctx || !ctx.audio || typeof ctx.audio.openFFT !== 'function') {
      failInit('当前框架不支持 ctx.audio');
      return;
    }

    canvas = createCanvas();
    var g = canvas.getContext('2d');
    if (!g) { failInit('canvas 2d 不可用'); return; }

    var target = new Float32Array(BARS);
    var smooth = new Float32Array(BARS);
    var peaks = new Float32Array(BARS);
    var peakLevel = 0.08;
    var lastDataAt = 0;

    function fit() {
      var dpr = Math.min(1.75, window.devicePixelRatio || 1);
      var w = Math.max(1, Math.floor(window.innerWidth * dpr));
      var h = Math.max(1, Math.floor(HEIGHT * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        state.barGrad = null;
        state.lineGrad = null;
      }
      state.size = { dpr: dpr, w: w, h: h };
      return state.size;
    }

    function gradients(size) {
      if (!state.barGrad) {
        var barGrad = g.createLinearGradient(0, size.h, 0, 0);
        barGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
        barGrad.addColorStop(0.35, 'rgba(140,190,255,0.58)');
        barGrad.addColorStop(0.72, 'rgba(255,150,220,0.82)');
        barGrad.addColorStop(1, 'rgba(255,235,255,0.95)');
        state.barGrad = barGrad;
      }
      if (!state.lineGrad) {
        var lineGrad = g.createLinearGradient(0, 0, size.w, 0);
        lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
        lineGrad.addColorStop(0.5, 'rgba(255,255,255,0.13)');
        lineGrad.addColorStop(1, 'rgba(255,255,255,0)');
        state.lineGrad = lineGrad;
      }
    }

    function onData(bins, meta) {
      if (state.stopped) return;
      stats.updates++;
      var nowPerf = performance.now();
      stats.times.push(nowPerf);
      // 调试窗关闭时 renderDebug 不会执行，必须在此处按 1s 窗口裁剪，避免 times 无界增长。
      while (stats.times.length && nowPerf - stats.times[0] > 1000) stats.times.shift();
      if (stats.times.length > 120) stats.times.splice(0, stats.times.length - 120);
      stats.lastBins = Array.prototype.slice.call(bins || [], 0, 32);
      stats.lastMeta = meta || null;
      if (meta && meta.streamId != null) stats.streamId = meta.streamId;
      if (meta) {
        var nowMs = Date.now();
        stats.totalAge = meta.at ? Math.max(0, nowMs - meta.at) : null;
        stats.cacheAge = (meta.at && meta.sentAt) ? Math.max(0, meta.sentAt - meta.at) : null;
        stats.netAge = (meta.sentAt && meta.receivedAt) ? Math.max(0, meta.receivedAt - meta.sentAt) : null;
        stats.maxTotalAge = Math.max(stats.maxTotalAge, stats.totalAge || 0);
        stats.maxCacheAge = Math.max(stats.maxCacheAge, stats.cacheAge || 0);
        stats.maxNetAge = Math.max(stats.maxNetAge, stats.netAge || 0);
      }
      var frameMax = 0;
      var raws = new Float32Array(BARS);
      for (var i = 0; i < BARS; i++) {
        var raw = clamp(Number(bins[i] || 0), 0, 1);
        raws[i] = raw;
        if (raw > frameMax) frameMax = raw;
      }
      peakLevel = Math.max(frameMax, peakLevel * 0.992);
      var gain = clamp(1 / Math.max(0.10, peakLevel * 0.68), 1, 5.5);
      for (var j = 0; j < BARS; j++) {
        var v = clamp(raws[j] * gain, 0, 1);
        target[j] = Math.pow(v, 0.62);
      }
      lastDataAt = performance.now();
      renderDebug(false);
    }

    function draw(now) {
      if (state.stopped) return;
      var size = fit();
      var dt = state.last ? Math.min(0.1, (now - state.last) / 1000) : 0.016;
      state.last = now;
      gradients(size);

      if (lastDataAt && now - lastDataAt > 130) {
        for (var d = 0; d < BARS; d++) target[d] *= 0.985;
      }
      for (var i = 0; i < BARS; i++) {
        var t = target[i] || 0;
        var speed = t > smooth[i] ? 30 : 6;
        smooth[i] += (t - smooth[i]) * Math.min(1, dt * speed);
        if (smooth[i] > peaks[i]) peaks[i] = smooth[i];
        else peaks[i] = Math.max(smooth[i], peaks[i] - dt * 0.38);
      }

      g.clearRect(0, 0, size.w, size.h);
      g.fillStyle = state.barGrad;
      var dpr = size.dpr;
      var gap = 2 * dpr;
      var barW = Math.max(1.5 * dpr, (size.w - gap * (BARS - 1)) / BARS);
      for (var b = 0; b < BARS; b++) {
        var v = clamp(smooth[b], 0, 1);
        var bh = Math.max(1.5 * dpr, v * (size.h - 6 * dpr));
        var x = b * (barW + gap);
        var y = size.h - bh;
        g.fillRect(x, y, barW, bh);
        if (peaks[b] > 0.06) {
          var py = size.h - peaks[b] * (size.h - 6 * dpr);
          g.fillRect(x, Math.max(0, py - 2 * dpr), barW, 2 * dpr);
        }
      }

      g.fillStyle = state.lineGrad;
      g.fillRect(0, 0, size.w, 1 * dpr);
      renderDebug(false);

      if (!state.stopped) state.raf = requestAnimationFrame(draw);
    }

    try {
      stream = await ctx.audio.openFFT({ bins: BARS, fps: FPS, onData: onData });
    } catch (e) {
      if (state.stopped) return;
      failInit(e && e.message ? e.message : String(e));
      return;
    }

    // 等待 openFFT 期间被禁用/卸载：cleanup 已执行，拿到流后立即关闭。
    if (state.stopped) {
      try { if (stream && stream.close) stream.close(); } catch (e) {}
      return;
    }

    if (!stream || stream.available === false) {
      failInit((stream && stream.error) || '伴生助手不可用');
      return;
    }
    if (stream.streamId != null) stats.streamId = stream.streamId;

    onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    state.raf = requestAnimationFrame(draw);
    renderDebug(true);
  });
})();

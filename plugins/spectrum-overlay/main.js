(function () {
  'use strict';

  var CANVAS_ID = 'extrancm-spectrum-overlay';
  var BARS = 56;
  var HEIGHT = 96;
  var FPS = 30;

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function createCanvas() {
    var old = document.getElementById(CANVAS_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var canvas = document.createElement('canvas');
    canvas.id = CANVAS_ID;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = [
      'position:fixed',
      'left:0',
      'right:0',
      'bottom:0',
      'width:100%',
      'height:' + HEIGHT + 'px',
      'pointer-events:none',
      'z-index:2147483647',
      'opacity:.96',
      'display:block'
    ].join(';');
    (document.body || document.documentElement).appendChild(canvas);
    return canvas;
  }

  plugin.onLoad(async function (ctx) {
    if (!ctx || !ctx.audio || typeof ctx.audio.openFFT !== 'function') {
      console.warn('[spectrum-overlay] 当前框架不支持 ctx.audio，已跳过');
      return;
    }

    var canvas = createCanvas();
    var g = canvas.getContext('2d');
    if (!g) { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); return; }

    var target = new Float32Array(BARS);
    var smooth = new Float32Array(BARS);
    var peaks = new Float32Array(BARS);
    var peakLevel = 0.08;
    var lastDataAt = 0;
    var state = { raf: 0, stopped: false, last: 0, size: null, barGrad: null, lineGrad: null };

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

    function onData(bins) {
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
        var speed = t > smooth[i] ? 18 : 5.5;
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

      if (!state.stopped) state.raf = requestAnimationFrame(draw);
    }

    var stream = null;
    try {
      stream = await ctx.audio.openFFT({ bins: BARS, fps: FPS, onData: onData });
    } catch (e) {
      console.warn('[spectrum-overlay] 打开音频频谱失败:', e && e.message ? e.message : e);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return;
    }

    if (!stream || stream.available === false) {
      console.warn('[spectrum-overlay] 伴生助手不可用，频谱已隐藏');
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      return;
    }

    var onResize = function () { fit(); };
    window.addEventListener('resize', onResize);
    state.raf = requestAnimationFrame(draw);

    function cleanup() {
      if (state.stopped) return;
      state.stopped = true;
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
      window.removeEventListener('resize', onResize);
      try { if (stream && stream.close) stream.close(); } catch (e) {}
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    if (typeof ctx.onUnload === 'function') ctx.onUnload(cleanup);
    if (typeof ctx.dispose === 'function') ctx.dispose(cleanup);
  });
})();

(function () {
  'use strict';

  var CANVAS_ID = 'extrancm-spectrum-overlay';
  var BARS = 64;
  var HEIGHT = 86;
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
      'mix-blend-mode:screen',
      'opacity:.92',
      'display:block'
    ].join(';');
    (document.body || document.documentElement).appendChild(canvas);
    return canvas;
  }

  function fitCanvas(canvas) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(1, Math.floor(window.innerWidth * dpr));
    var h = Math.max(1, Math.floor(HEIGHT * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { dpr: dpr, w: w, h: h };
  }

  function draw(canvas, target, smooth, rafState) {
    var ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    var size = fitCanvas(canvas);
    var w = size.w, h = size.h, dpr = size.dpr;
    ctx2d.clearRect(0, 0, w, h);

    var grad = ctx2d.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.20)');
    grad.addColorStop(0.45, 'rgba(120,180,255,0.55)');
    grad.addColorStop(1, 'rgba(255,120,210,0.85)');
    ctx2d.fillStyle = grad;

    var gap = 2 * dpr;
    var barW = (w - gap * (BARS - 1)) / BARS;
    for (var i = 0; i < BARS; i++) {
      var v = clamp((smooth[i] || 0), 0, 1);
      var bh = Math.max(1 * dpr, v * (h - 4 * dpr));
      var x = i * (barW + gap);
      var y = h - bh;
      ctx2d.fillRect(x, y, Math.max(1, barW), bh);
    }

    // 顶边一条很淡的渐变，避免纯黑背景上突然出现一条硬边。
    var line = ctx2d.createLinearGradient(0, 0, w, 0);
    line.addColorStop(0, 'rgba(255,255,255,0)');
    line.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    line.addColorStop(1, 'rgba(255,255,255,0)');
    ctx2d.fillStyle = line;
    ctx2d.fillRect(0, 0, w, 1 * dpr);

    if (!rafState.stopped) rafState.raf = requestAnimationFrame(function () { draw(canvas, target, smooth, rafState); });
  }

  plugin.onLoad(async function (ctx) {
    if (!ctx || !ctx.audio || typeof ctx.audio.openFFT !== 'function') {
      console.warn('[spectrum-overlay] 当前框架不支持 ctx.audio，已跳过');
      return;
    }
    var canvas = createCanvas();
    var target = new Float32Array(BARS);
    var smooth = new Float32Array(BARS);
    var rafState = { raf: 0, stopped: false };
    var stream = null;

    function onData(bins) {
      for (var i = 0; i < BARS; i++) target[i] = Number(bins[i] || 0);
      for (var j = 0; j < BARS; j++) {
        var v = clamp(target[j], 0, 1);
        smooth[j] = smooth[j] * 0.72 + v * 0.28;
      }
    }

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

    var onResize = function () { fitCanvas(canvas); };
    window.addEventListener('resize', onResize);
    draw(canvas, target, smooth, rafState);

    function cleanup() {
      if (rafState.stopped) return;
      rafState.stopped = true;
      if (rafState.raf) cancelAnimationFrame(rafState.raf);
      window.removeEventListener('resize', onResize);
      try { if (stream && stream.close) stream.close(); } catch (e) {}
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }

    if (typeof ctx.onUnload === 'function') ctx.onUnload(cleanup);
    if (typeof ctx.dispose === 'function') ctx.dispose(cleanup);
  });
})();

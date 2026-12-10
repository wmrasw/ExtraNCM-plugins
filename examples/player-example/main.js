plugin.onLoad(function (ctx) {
  if (!ctx.ncm || !ctx.ncm.getPlayingSong) return;
  var DEFAULTS = { enabled: true, showProgress: true, showAlbum: true, accent: '#6ea8fe' };
  var enabled = true;
  function vinylPage() {
    var el = document.getElementById('vinyl-page-container');
    if (!el) return null;
    var style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return null;
    var rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return null;
    return { el: el, rect: rect };
  }
  var root = document.createElement('div');
  root.id = 'extrancm-template-player-page';
  root.style.cssText = 'position:fixed;left:0;top:0;display:none;z-index:2147483642;box-sizing:border-box;overflow:hidden;border-radius:12px;background-color:#0c0e16;background-image:radial-gradient(circle at 25% 20%, rgba(110,168,254,.36), rgba(12,14,22,0) 62%);color:#eef2ff;font:14px/1.5 Segoe UI,sans-serif;border:1px solid rgba(255,255,255,.12);';
  var inner = document.createElement('div');
  inner.style.cssText = 'display:flex;align-items:center;gap:32px;width:100%;height:100%;padding:8%;box-sizing:border-box;';
  var cover = document.createElement('img');
  cover.alt = '';
  cover.style.cssText = 'width:38%;max-width:260px;aspect-ratio:1/1;border-radius:14px;object-fit:cover;box-shadow:0 20px 60px rgba(0,0,0,.45);background:rgba(255,255,255,.06);';
  var info = document.createElement('div'); info.style.cssText = 'flex:1;min-width:0;';
  var title = document.createElement('div'); title.style.cssText = 'font-size:26px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  var artist = document.createElement('div'); artist.style.cssText = 'font-size:14px;opacity:.7;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
  var album = document.createElement('div'); album.style.cssText = 'font-size:12px;opacity:.45;margin-top:4px;';
  var progress = document.createElement('div'); progress.style.cssText = 'height:5px;background:rgba(255,255,255,.14);border-radius:3px;margin:22px 0 8px;overflow:hidden;';
  var fill = document.createElement('div'); fill.style.cssText = 'height:100%;width:0;background:var(--extrancm-accent,#6ea8fe);border-radius:3px;';
  progress.appendChild(fill);
  var times = document.createElement('div'); times.style.cssText = 'display:flex;justify-content:space-between;font-size:11px;opacity:.55;';
  var controls = document.createElement('div'); controls.style.cssText = 'display:flex;gap:10px;margin-top:20px;flex-wrap:wrap;';
  function button(text, titleText, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.title = titleText;
    b.style.cssText = 'cursor:pointer;border:1px solid rgba(255,255,255,.16);border-radius:7px;background:rgba(255,255,255,.07);color:inherit;padding:7px 14px;font:inherit;';
    b.addEventListener('click', function () { try { onClick(); } catch (e) {} });
    return b;
  }
  function act(fn) { try { var r = fn(); if (r && typeof r.catch === 'function') r.catch(function () {}); } catch (e) {} setTimeout(refresh, 300); }
  var dismissed = false;
  function closePage() {
    dismissed = true;
    root.style.display = 'none';
    var closeBtn = document.querySelector('#vinyl-page-container .close-btn');
    if (closeBtn) { try { closeBtn.click(); } catch (e) {} }
    var titles = document.querySelectorAll('[title]');
    for (var i = 0; i < titles.length; i++) {
      var t = titles[i].getAttribute('title') || '';
      if (t === '关闭正在播放页' || t === '收起播放页') { try { titles[i].click(); } catch (e) {} break; }
    }
    try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); } catch (e) {}
  }
  controls.appendChild(button('⏮', '上一首', function () { act(function () { return ctx.ncm.prev(); }); }));
  controls.appendChild(button('⏯', '播放/暂停', function () { act(function () { return ctx.ncm.togglePlay(); }); }));
  controls.appendChild(button('⏭', '下一首', function () { act(function () { return ctx.ncm.next(); }); }));
  controls.appendChild(button('收起播放页', '收起播放页', closePage));
  info.appendChild(title); info.appendChild(artist); info.appendChild(album);
  if (DEFAULTS.showProgress) { info.appendChild(progress); info.appendChild(times); }
  info.appendChild(controls);
  inner.appendChild(cover); inner.appendChild(info); root.appendChild(inner);
  (document.body || document.documentElement).appendChild(root);
  var active = false;
  function layout() {
    var v = vinylPage();
    if (!v) { dismissed = false; root.style.display = 'none'; active = false; return; }
    if (dismissed || !enabled) { root.style.display = 'none'; active = false; return; }
    var r = v.rect;
    root.style.display = 'block';
    root.style.left = r.left + 'px';
    root.style.top = r.top + 'px';
    root.style.width = r.width + 'px';
    root.style.height = r.height + 'px';
    active = true;
  }
  function apply(cfg) {
    cfg = Object.assign({}, DEFAULTS, cfg || {});
    enabled = cfg.enabled !== false;
    var accent = String(cfg.accent || DEFAULTS.accent);
    root.style.setProperty('--extrancm-accent', accent);
    root.style.backgroundImage = 'radial-gradient(circle at 25% 20%, ' + accent + '55, rgba(12,14,22,0) 62%)';
    album.style.display = cfg.showAlbum === false ? 'none' : 'block';
    progress.style.display = cfg.showProgress === false ? 'none' : 'block';
    times.style.display = cfg.showProgress === false ? 'none' : 'flex';
    layout();
  }
  function renderSong(song) {
    var d = song && song.data || song || {};
    title.textContent = d.name || '未在播放';
    var artists = Array.isArray(d.artists) ? d.artists.map(function (a) { return a.name; }).filter(Boolean).join(' / ') : '';
    artist.textContent = artists || '';
    album.textContent = d.album && (d.album.name || d.album.albumName) ? (d.album.name || d.album.albumName) : '';
    var src = d.album && (d.album.picUrl || d.album.cover);
    if (src && cover.src !== src) cover.src = src;
  }
  function renderProgress(p) {
    if (!p) return;
    var ratio = Number(p.ratio);
    fill.style.width = (Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) * 100 : 0) + '%';
    var cur = Math.max(0, Number(p.current) || 0);
    var dur = Math.max(0, Number(p.duration) || 0);
    function fmt(n) { var m = Math.floor(n / 60); var s = Math.floor(n % 60); return m + ':' + (s < 10 ? '0' : '') + s; }
    times.innerHTML = '';
    var a = document.createElement('span'); a.textContent = fmt(cur);
    var b = document.createElement('span'); b.textContent = fmt(dur);
    times.appendChild(a); times.appendChild(b);
  }
  function refresh() {
    if (!active) return;
    try { var p = ctx.ncm.getPlayingProgress && ctx.ncm.getPlayingProgress(); if (p && typeof p.then === 'function') p.then(renderProgress).catch(function () {}); else renderProgress(p); } catch (e) {}
    try { var s = ctx.ncm.getPlayingSong && ctx.ncm.getPlayingSong(); if (s && typeof s.then === 'function') s.then(renderSong).catch(function () {}); else renderSong(s); } catch (e) {}
  }
  function tick() { layout(); refresh(); }
  apply(ctx.config || {});
  ctx.onConfigChange(function (_ctx, next) { apply(next || {}); });
  ctx.dispose(function () { clearInterval(timer); if (root.parentNode) root.parentNode.removeChild(root); window.removeEventListener('resize', layout); });
  var timer = setInterval(tick, 500);
  window.addEventListener('resize', layout);
  tick();
});

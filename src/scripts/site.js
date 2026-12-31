/* global document, window, localStorage, fetch, performance, IntersectionObserver, navigator, MutationObserver, CustomEvent */

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* 幂等绑定：同一元素只绑一次（persist 元素跨页保留时不会重复绑定） */
function markBound(el) {
  if (!el || el.dataset.cxBound) return false;
  el.dataset.cxBound = '1';
  return true;
}

/* ---------- theme（模块级一次） ---------- */
try {
  const savedTheme = localStorage.getItem('cx-theme');
  if (savedTheme) root.dataset.theme = savedTheme;
} catch (e) {}

function setTheme(next) {
  root.dataset.theme = next;
  try {
    localStorage.setItem('cx-theme', next);
  } catch (e) {}
  window.dispatchEvent(new CustomEvent('cx-theme', { detail: next }));
}

/* ---------- live time values (build-time snapshot -> client refresh) ---------- */
function refreshLiveTime() {
  document.querySelectorAll('[data-current-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });
  const dayEl = document.getElementById('siteDays');
  if (dayEl && dayEl.dataset.start) {
    const [y, m, d] = dayEl.dataset.start.split('-').map(Number);
    const start = Date.UTC(y, m - 1, d);
    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    dayEl.textContent = String(Math.max(1, Math.floor((today - start) / 86400000) + 1));
  }
}

/* ---------- scroll / progress（模块级一次，引用随页面刷新） ---------- */
const ui = { nav: null, progress: null, tocBar: null, toTop: null };

function refreshUiRefs() {
  ui.nav = document.getElementById('nav');
  ui.progress = document.getElementById('progress');
  ui.tocBar = document.querySelector('.toc-bar i');
  ui.toTop = document.getElementById('toTop');
}

function onScroll() {
  if (ui.nav) ui.nav.classList.toggle('scrolled', window.scrollY > 14);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
  if (ui.progress) ui.progress.style.width = pct + '%';
  if (ui.tocBar) ui.tocBar.style.width = pct + '%';
  if (ui.toTop) ui.toTop.classList.toggle('show', window.scrollY > 640);
}
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------- theme button ---------- */
function initThemeButton() {
  const btn = document.getElementById('themeBtn');
  if (!markBound(btn)) return;
  btn.addEventListener('click', () => {
    setTheme(root.dataset.theme === 'light' ? 'dark' : 'light');
  });
}

/* ---------- mobile menu ---------- */
function initMobileMenu() {
  const menuBtn = document.getElementById('menuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  if (!menuBtn || !mobileMenu || !markBound(menuBtn)) return;
  menuBtn.addEventListener('click', () => {
    const open = mobileMenu.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  mobileMenu.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => mobileMenu.classList.remove('open'));
  });
}

/* ---------- starfield（canvas 持久，仅初始化一次） ---------- */
function initStars() {
  const canvas = document.getElementById('stars');
  if (!canvas || canvas.dataset.cxInit) return;
  canvas.dataset.cxInit = '1';

  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const MAX_STARS = 260;
  let w = 0;
  let h = 0;
  let rafId = 0;
  let stars = [];
  let shooting = null;
  let nextShot = 0;
  let resizeTimer = 0;

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(MAX_STARS, Math.round((w * h) / 17000));
    stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.15 + 0.25,
        a: Math.random() * 0.55 + 0.18,
        s: Math.random() * 0.0009 + 0.0002,
        p: Math.random() * Math.PI * 2
      });
    }
    shooting = null;
    nextShot = performance.now() + 7000;
  }

  function draw(t) {
    rafId = 0;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#CEE9FF';
    for (const s of stars) {
      let alpha = s.a + Math.sin(t * s.s + s.p) * 0.15;
      if (alpha < 0.05) alpha = 0.05;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!shooting && t > nextShot) {
      shooting = {
        x: Math.random() * w * 0.55 + w * 0.25,
        y: Math.random() * h * 0.3,
        len: 0,
        v: 5 + Math.random() * 3
      };
      nextShot = t + 14000 + Math.random() * 14000;
    }
    if (shooting) {
      shooting.len += shooting.v;
      const x = shooting.x + shooting.len * 0.85;
      const y = shooting.y + shooting.len * 0.32;
      const g = ctx.createLinearGradient(x - 80, y - 30, x, y);
      g.addColorStop(0, 'rgba(160,230,255,0)');
      g.addColorStop(1, 'rgba(160,230,255,0.5)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 80, y - 30);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (shooting.len > 280) shooting = null;
    }
    rafId = window.requestAnimationFrame(draw);
  }

  function shouldRun() {
    return !document.hidden && !reduceMotion.matches && root.dataset.theme !== 'light';
  }

  function sync() {
    if (shouldRun()) {
      if (!rafId) rafId = window.requestAnimationFrame(draw);
    } else {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ctx.clearRect(0, 0, w, h);
    }
  }

  resize();
  sync();

  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resize();
      sync();
    }, 200);
  });
  document.addEventListener('visibilitychange', sync);
  if (typeof reduceMotion.addEventListener === 'function') {
    reduceMotion.addEventListener('change', sync);
  }
  new MutationObserver(sync).observe(root, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
}

/* ---------- reveal ---------- */
function initReveal() {
  const reveals = document.querySelectorAll('[data-reveal]');
  if (!reveals.length) return;
  if (!('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );
  reveals.forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight * 0.96) {
      el.classList.add('in');
    } else {
      io.observe(el);
    }
  });
}

/* ---------- search（模块级状态 + 幂等绑定） ---------- */
let searchIndex = null;
let searchList = [];
let activeIdx = -1;
let lastFocus = null;
let searchTimer = 0;

function loadSearchIndex() {
  if (searchIndex) return Promise.resolve(searchIndex);
  return fetch('/search.json')
    .then((res) => {
      if (!res.ok) throw new Error('search index ' + res.status);
      return res.json();
    })
    .then((data) => {
      searchIndex = data;
      return data;
    });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

function highlightText(text, q) {
  const raw = String(text);
  if (!q) return escapeHtml(raw);
  const lower = raw.toLowerCase();
  const needle = q.toLowerCase();
  let out = '';
  let i = 0;
  while (i < raw.length) {
    const hit = lower.indexOf(needle, i);
    if (hit === -1) {
      out += escapeHtml(raw.slice(i));
      break;
    }
    out += escapeHtml(raw.slice(i, hit)) + '<mark>' + escapeHtml(raw.slice(hit, hit + q.length)) + '</mark>';
    i = hit + q.length;
  }
  return out;
}

function buildSnippet(content, q) {
  const idx = content.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return '';
  const from = Math.max(0, idx - 24);
  const to = Math.min(content.length, idx + q.length + 48);
  return (from > 0 ? '…' : '') + content.slice(from, to) + (to < content.length ? '…' : '');
}

function searchMatches(query) {
  const q = (query || '').trim().toLowerCase();
  const rows = [];
  for (const item of searchIndex || []) {
    if (!q) {
      rows.push({ item, score: 0, snippet: '' });
      continue;
    }
    const title = item.title.toLowerCase();
    const desc = (item.description || '').toLowerCase();
    const tags = (item.tags || []).join(' ').toLowerCase();
    const content = (item.content || '').toLowerCase();
    let score = 0;
    if (title.includes(q)) score += 5;
    if (tags.includes(q)) score += 3;
    if (desc.includes(q)) score += 2;
    if (content.includes(q)) score += 1;
    if (!score) continue;
    rows.push({ item, score, snippet: content.includes(q) ? buildSnippet(item.content, q) : '' });
  }
  if (q) rows.sort((a, b) => b.score - a.score);
  return rows.slice(0, 10);
}

function setActive(idx) {
  const results = document.getElementById('searchResults');
  if (!results) return;
  if (activeIdx === idx && idx >= 0) return;
  activeIdx = idx;
  results.querySelectorAll('.sr').forEach((el, i) => {
    const on = i === idx;
    el.classList.toggle('active', on);
    el.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on) el.scrollIntoView({ block: 'nearest' });
  });
}

function renderSearch(query) {
  const results = document.getElementById('searchResults');
  if (!results) return;
  const q = (query || '').trim();
  const rows = searchMatches(q);
  searchList = rows.map((row) => row.item);
  activeIdx = -1;
  if (!rows.length) {
    results.innerHTML = '<div class="empty">没有找到相关文章</div>';
    return;
  }
  results.innerHTML = rows
    .map((row, i) => {
      const item = row.item;
      const meta = escapeHtml(
        [item.category, item.date, (item.tags || []).join(' / ')].filter(Boolean).join(' · ')
      );
      return (
        '<a class="sr" role="option" aria-selected="false" data-idx="' + i + '" href="' + escapeHtml(item.url) + '">' +
        '<div class="t">' + highlightText(item.title, q) + '</div>' +
        '<div class="m">' + meta + '</div>' +
        (row.snippet ? '<div class="x">' + highlightText(row.snippet, q) + '</div>' : '') +
        '</a>'
      );
    })
    .join('');
  results.querySelectorAll('.sr').forEach((el) => {
    el.addEventListener('mousemove', () => setActive(Number(el.dataset.idx)));
  });
}

function openSearch() {
  const overlay = document.getElementById('overlay');
  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  if (!overlay) return;
  lastFocus = document.activeElement;
  overlay.classList.add('open');
  if (results) results.innerHTML = '<div class="search-loading">载入索引…</div>';
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 30);
  }
  loadSearchIndex()
    .then(() => renderSearch(input ? input.value : ''))
    .catch(() => {
      if (results) results.innerHTML = '<div class="empty">搜索索引加载失败</div>';
    });
}

function closeSearch(restoreFocus = true) {
  const overlay = document.getElementById('overlay');
  if (!overlay || !overlay.classList.contains('open')) return;
  overlay.classList.remove('open');
  if (restoreFocus && lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  lastFocus = null;
}

function initSearch() {
  const overlay = document.getElementById('overlay');
  const input = document.getElementById('searchInput');
  const results = document.getElementById('searchResults');
  if (!overlay) return;

  document.querySelectorAll('#searchOpen, [data-search-open]').forEach((btn) => {
    if (!markBound(btn)) return;
    btn.addEventListener('click', openSearch);
  });

  if (markBound(overlay)) {
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeSearch();
    });
    overlay.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      const focusables = overlay.querySelectorAll('input, button, a[href]');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  const searchClose = document.getElementById('searchClose');
  if (markBound(searchClose)) {
    searchClose.addEventListener('click', () => closeSearch());
  }

  if (input && markBound(input)) {
    input.addEventListener('input', () => {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => renderSearch(input.value), 160);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!searchList.length) return;
        const next =
          event.key === 'ArrowDown'
            ? (activeIdx + 1) % searchList.length
            : (activeIdx - 1 + searchList.length) % searchList.length;
        setActive(next);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const target = searchList[activeIdx >= 0 ? activeIdx : 0];
        if (target && target.url) window.location.href = target.url;
      }
    });
  }
}

/* ---------- music（三态播放器：disc ↔ bar + panel；persist 元素，初始化一次） ---------- */
let footerIo = null;

/* 播放状态持久化：cx-music = { track, time, volume, muted, mode, playing } */
const MUSIC_MODES = [
  { key: 'loop', label: '列表循环' },
  { key: 'one', label: '单曲循环' },
  { key: 'shuffle', label: '随机播放' }
];
const MUSIC_TRANS_MODES = ['歌词与译文', '仅译文', '仅原文'];

function readMusicState() {
  try {
    return JSON.parse(localStorage.getItem('cx-music') || '{}') || {};
  } catch (e) {
    return {};
  }
}

function writeMusicState(patch) {
  musicState = { ...musicState, ...patch };
  try {
    localStorage.setItem('cx-music', JSON.stringify(musicState));
  } catch (e) {}
}

let musicState = readMusicState();
let musicPendingPlay = false;

// 自动播放被浏览器拦截时挂起，等首次用户交互续播
function flushPendingPlay(event) {
  if (!musicPendingPlay) return;
  // 点击/按键指向播放键本身时交给 click 处理器，避免先 flush 再被 toggle 暂停
  if (event && event.target instanceof Element && event.target.closest('.music-player__btn--play')) return;
  musicPendingPlay = false;
  const audioEl = document.getElementById('musicAudio');
  if (audioEl) audioEl.play().catch(() => {});
}
document.addEventListener('pointerdown', flushPendingPlay, { capture: true });
document.addEventListener('keydown', flushPendingPlay, { capture: true });

function initMusic() {
  const widget = document.querySelector('.music-player-widget');
  if (!widget || widget.dataset.cxInit) return;

  const $ = (sel) => widget.querySelector(sel);
  const discEl = $('#disc');
  const card = $('.music-player__card');
  const tabIndicator = $('.music-player__tab-indicator');
  const tabPlaylist = $('#tabPlaylist');
  const tabLyrics = $('#tabLyrics');
  const playlistView = $('.music-player__playlist-view');
  const lyricsView = $('.music-player__lyrics-view');
  const playlistEl = $('#playlist');
  const btnPlaylist = $('#playlistBtn');
  const btnLyrics = $('#btnLyrics');
  const btnTrans = $('#btnTrans');
  const btnMode = $('#modeBtn');
  const btnPlay = $('#playBtn');
  const btnPrev = $('.music-player__btn--prev');
  const btnNext = $('.music-player__btn--next');
  const btnVolume = $('#muteBtn');
  const iconPlay = $('.music-player__icon-play');
  const iconPause = $('.music-player__icon-pause');
  const iconVolOn = $('.music-player__icon-vol-on');
  const iconVolOff = $('.music-player__icon-vol-off');
  const iconModeList = $('.music-player__icon-mode-list');
  const iconModeOne = $('.music-player__icon-mode-one');
  const iconModeShuffle = $('.music-player__icon-mode-shuffle');
  const transIcons = [
    $('.music-player__icon-trans-both'),
    $('.music-player__icon-trans-only'),
    $('.music-player__icon-original-only')
  ];
  const audio = document.getElementById('musicAudio');
  const trackName = $('#trackName');
  const trackArtist = $('#trackArtist');
  const trackTime = $('#trackTime');
  const trackTotal = $('#trackTotal');
  const progressWrap = $('#trackBarWrap');
  const progressBar = $('#trackBar');
  const progressThumb = progressWrap ? progressWrap.querySelector('.music-player__progress-thumb') : null;
  const volumeTrack = $('#volumeSlider');
  const volumeBar = $('#volumeBar');
  const volumeBubble = $('#volumeBubble');
  const statusEl = $('#musicStatus');
  const discArt = $('.music-player__disc-art');
  if (!discEl || !card || !audio) return;
  widget.dataset.cxInit = '1';

  const rows = playlistEl ? Array.from(playlistEl.querySelectorAll('.music-player__track')) : [];
  const trackCount = rows.length;
  if (!trackCount) return;

  let currentTrack = 0;
  let currentMode = 'loop';
  let transIndex = 0;
  let seeking = false;
  let errorStreak = 0;
  let statusTimer = 0;
  let lastSavedTime = 0;
  let pendingSeek = 0;
  let panelOpen = false;
  let suppressClick = false;
  let enterTimer = 0;
  let hoverCloseTimer = 0;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function showStatus(text) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.hidden = false;
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      statusEl.hidden = true;
    }, 3000);
  }

  function toggleHidden(el, hidden) {
    if (!el) return;
    if (hidden) el.setAttribute('hidden', '');
    else el.removeAttribute('hidden');
  }

  /* ---------- 状态机：disc ↔ bar，panel open/closed ---------- */
  function moveIndicator() {
    const active = widget.querySelector('.music-player__tab.is-active');
    if (!tabIndicator || !active) return;
    tabIndicator.style.width = active.offsetWidth + 'px';
    tabIndicator.style.transform = 'translate3d(' + active.offsetLeft + 'px,0,0)';
  }

  function switchTab(name) {
    const isPlaylist = name === 'playlist';
    if (tabPlaylist) tabPlaylist.classList.toggle('is-active', isPlaylist);
    if (tabLyrics) tabLyrics.classList.toggle('is-active', !isPlaylist);
    if (playlistView) playlistView.classList.toggle('is-active', isPlaylist);
    if (lyricsView) lyricsView.classList.toggle('is-active', !isPlaylist);
    if (btnLyrics) {
      btnLyrics.classList.toggle('is-active', !isPlaylist);
      btnLyrics.setAttribute('aria-pressed', String(!isPlaylist));
    }
    moveIndicator();
  }

  function setPanel(open) {
    if (panelOpen === open) return;
    panelOpen = open;
    widget.dataset.panel = open ? 'open' : 'closed';
    if (btnPlaylist) {
      btnPlaylist.classList.toggle('is-active', open);
      btnPlaylist.setAttribute('aria-pressed', String(open));
    }
    if (open && playlistEl) {
      playlistEl.classList.remove('is-entering');
      void playlistEl.offsetWidth;
      playlistEl.classList.add('is-entering');
      window.clearTimeout(enterTimer);
      enterTimer = window.setTimeout(() => playlistEl.classList.remove('is-entering'), 800);
      moveIndicator();
    }
  }

  function setState(next) {
    if (widget.dataset.state === next) return;
    widget.dataset.state = next;
    if (next === 'disc' && panelOpen) setPanel(false);
  }

  /* ---------- 进度显示 ---------- */
  function updateBar(pct) {
    const p = clamp(pct, 0, 100);
    if (progressBar) progressBar.style.width = p + '%';
    if (progressThumb) progressThumb.style.left = p + '%';
    if (progressWrap) progressWrap.setAttribute('aria-valuenow', String(Math.round(p)));
  }

  /* ---------- 播放控制 ---------- */
  function setPlaying(on) {
    widget.dataset.playing = String(on);
    widget.classList.toggle('is-playing', on);
    toggleHidden(iconPlay, on);
    toggleHidden(iconPause, !on);
    if (btnPlay) {
      btnPlay.setAttribute('aria-label', on ? '暂停' : '播放');
      btnPlay.dataset.tooltip = on ? '暂停' : '播放';
    }
    writeMusicState({ playing: on });
  }

  function updateMediaSession() {
    if (!('mediaSession' in navigator) || !rows[currentTrack]) return;
    try {
      if (window.MediaMetadata) {
        const row = rows[currentTrack];
        navigator.mediaSession.metadata = new MediaMetadata({
          title: row.dataset.title || '',
          artist: row.dataset.artist || '',
          album: 'CosmoXing',
          artwork: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function persistPosition(force) {
    const t = audio.currentTime || 0;
    if (!force && Math.abs(t - lastSavedTime) < 3) return;
    lastSavedTime = t;
    writeMusicState({ track: currentTrack, time: t });
  }

  function setTrack(index) {
    const row = rows[index];
    if (!row) return;
    currentTrack = index;
    rows.forEach((r, i) => r.classList.toggle('is-current', i === index));
    if (trackName) {
      trackName.textContent = row.dataset.title || '';
      trackName.classList.remove('swap-in');
      void trackName.offsetWidth;
      trackName.classList.add('swap-in');
    }
    if (trackArtist) trackArtist.textContent = row.dataset.artist || '';
    if (discArt) {
      discArt.style.setProperty('--c1', row.dataset.c1 || '');
      discArt.style.setProperty('--c2', row.dataset.c2 || '');
    }
    if (trackTime) trackTime.textContent = '0:00';
    if (trackTotal) trackTotal.textContent = row.dataset.duration || '0:00';
    updateBar(0);
    errorStreak = 0;
    lastSavedTime = 0;
    const src = row.dataset.src || '';
    if (src) {
      audio.src = src;
      audio.load();
    } else {
      audio.removeAttribute('src');
    }
    updateMediaSession();
    writeMusicState({ track: index });
  }

  function tryPlay() {
    if (!audio.getAttribute('src')) return;
    audio.play().then(() => {
      musicPendingPlay = false;
    }).catch(() => {
      musicPendingPlay = true;
    });
  }

  function pickIndex(offset) {
    if (trackCount < 2) return currentTrack;
    if (currentMode === 'shuffle') {
      let next = currentTrack;
      while (next === currentTrack) next = Math.floor(Math.random() * trackCount);
      return next;
    }
    return (currentTrack + offset + trackCount) % trackCount;
  }

  function skipTo(offset) {
    setTrack(pickIndex(offset));
    tryPlay();
  }

  function applyMode(mode) {
    const found = MUSIC_MODES.find((m) => m.key === mode) || MUSIC_MODES[0];
    currentMode = found.key;
    toggleHidden(iconModeList, currentMode !== 'loop');
    toggleHidden(iconModeOne, currentMode !== 'one');
    toggleHidden(iconModeShuffle, currentMode !== 'shuffle');
    if (btnMode) {
      btnMode.dataset.mode = currentMode;
      btnMode.setAttribute('aria-label', found.label);
      btnMode.dataset.tooltip = found.label;
    }
    writeMusicState({ mode: currentMode });
  }

  function applyVolume(vol, muted) {
    audio.volume = clamp(vol, 0, 1);
    audio.muted = Boolean(muted);
    const silent = audio.muted || audio.volume === 0;
    toggleHidden(iconVolOn, silent);
    toggleHidden(iconVolOff, !silent);
    if (btnVolume) btnVolume.setAttribute('aria-label', audio.muted ? '取消静音' : '静音');
    const pct = Math.round(audio.volume * 100);
    if (volumeBar) volumeBar.style.width = pct + '%';
    if (volumeTrack) {
      volumeTrack.setAttribute('aria-valuenow', String(pct));
      const th = volumeTrack.querySelector('.music-player__volume-thumb');
      if (th) th.style.left = pct + '%';
      if (volumeBubble) {
        volumeBubble.textContent = pct + '%';
        volumeBubble.style.left = pct + '%';
      }
    }
    writeMusicState({ volume: audio.volume, muted: audio.muted });
  }

  /* ---------- 恢复上次状态 ---------- */
  const st = musicState;
  setTrack(clamp(Number.isInteger(st.track) ? st.track : 0, 0, trackCount - 1));
  applyVolume(typeof st.volume === 'number' ? st.volume : 0.8, Boolean(st.muted));
  applyMode(st.mode);
  if (typeof st.time === 'number' && st.time > 0) pendingSeek = st.time;
  if (st.playing) tryPlay();
  requestAnimationFrame(() => {
    moveIndicator();
    window.setTimeout(moveIndicator, 80);
  });

  /* ---------- 交互：disc / panel / tabs / 按钮 ---------- */
  discEl.addEventListener('click', () => {
    if (widget.dataset.state === 'bar') setState('disc');
    else setState('bar');
  });
  if (btnPlaylist) {
    btnPlaylist.addEventListener('click', () => {
      if (widget.dataset.state === 'disc') setState('bar');
      setPanel(!panelOpen);
      if (!panelOpen && widget.dataset.state === 'bar') return;
      if (widget.dataset.panel === 'open') switchTab('playlist');
    });
  }
  if (btnLyrics) {
    btnLyrics.addEventListener('click', () => {
      if (panelOpen && tabLyrics && tabLyrics.classList.contains('is-active')) {
        setPanel(false);
        switchTab('playlist');
      } else {
        if (widget.dataset.state === 'disc') setState('bar');
        setPanel(true);
        switchTab('lyrics');
      }
    });
  }
  if (tabPlaylist) tabPlaylist.addEventListener('click', () => switchTab('playlist'));
  if (tabLyrics) tabLyrics.addEventListener('click', () => switchTab('lyrics'));
  if (btnTrans) {
    btnTrans.addEventListener('click', () => {
      transIndex = (transIndex + 1) % 3;
      transIcons.forEach((icon, i) => toggleHidden(icon, i !== transIndex));
      btnTrans.dataset.tooltip = MUSIC_TRANS_MODES[transIndex];
      btnTrans.setAttribute('aria-label', MUSIC_TRANS_MODES[transIndex]);
    });
  }
  if (btnPlay) {
    btnPlay.addEventListener('click', () => {
      if (!audio.getAttribute('src')) return;
      if (audio.paused) tryPlay();
      else audio.pause();
    });
  }
  if (btnPrev) btnPrev.addEventListener('click', () => skipTo(-1));
  if (btnNext) btnNext.addEventListener('click', () => skipTo(1));
  if (btnMode) {
    btnMode.addEventListener('click', () => {
      const idx = MUSIC_MODES.findIndex((m) => m.key === currentMode);
      applyMode(MUSIC_MODES[(idx + 1) % MUSIC_MODES.length].key);
    });
  }
  if (btnVolume) {
    btnVolume.addEventListener('click', () => applyVolume(audio.volume, !audio.muted));
  }
  rows.forEach((row, index) => {
    row.addEventListener('click', () => {
      if (index === currentTrack) {
        if (audio.paused) tryPlay();
        else audio.pause();
        return;
      }
      setTrack(index);
      tryPlay();
    });
  });

  /* ---------- hover 展开 / 离开收起 + 点击外部收起 ---------- */
  const canHover = window.matchMedia('(hover: hover)').matches;
  const cancelHoverClose = () => {
    window.clearTimeout(hoverCloseTimer);
    hoverCloseTimer = 0;
  };
  const scheduleHoverClose = () => {
    cancelHoverClose();
    hoverCloseTimer = window.setTimeout(() => {
      if (widget.dataset.state === 'bar') {
        if (panelOpen) setPanel(false);
        setState('disc');
      }
      hoverCloseTimer = 0;
    }, 160);
  };
  if (canHover) {
    [discEl, card].forEach((el) => {
      if (!el) return;
      el.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        cancelHoverClose();
        if (widget.dataset.state === 'disc') setState('bar');
      });
      el.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'touch') return;
        scheduleHoverClose();
      });
    });
  }
  document.addEventListener('click', (event) => {
    if (event.target instanceof Node && widget.contains(event.target)) return;
    if (panelOpen) setPanel(false);
    if (widget.dataset.state === 'bar') setState('disc');
  });

  /* ---------- 拖拽移动位置（记忆 localStorage） ---------- */
  const DRAG_IGNORE =
    '.music-player__btn, .music-player__progress, .music-player__volume, .music-player__tab, .music-player__playlist-list, .music-player__lyrics-list';
  const POS_KEY = 'music-player-pos';
  let drag = null;

  function applyPos(x, y) {
    const r = widget.getBoundingClientRect();
    const nx = clamp(x, 8, Math.max(8, window.innerWidth - r.width - 8));
    const ny = clamp(y, 8, Math.max(8, window.innerHeight - r.height - 8));
    widget.style.left = nx + 'px';
    widget.style.top = ny + 'px';
    widget.style.right = 'auto';
    widget.style.bottom = 'auto';
    return { x: nx, y: ny };
  }
  try {
    const savedPos = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    if (savedPos && typeof savedPos.x === 'number' && typeof savedPos.y === 'number') {
      requestAnimationFrame(() => applyPos(savedPos.x, savedPos.y));
    }
  } catch (e) {}
  widget.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest(DRAG_IGNORE)) return;
    const r = widget.getBoundingClientRect();
    drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY, x: r.left, y: r.top, moved: false };
  });
  widget.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.sx;
    const dy = event.clientY - drag.sy;
    if (!drag.moved && Math.sqrt(dx * dx + dy * dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      try {
        widget.setPointerCapture(drag.id);
      } catch (e) {}
    }
    applyPos(drag.x + dx, drag.y + dy);
  });
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.moved) {
      suppressClick = true;
      const r = widget.getBoundingClientRect();
      try {
        localStorage.setItem(POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) }));
      } catch (e) {}
      window.setTimeout(() => {
        suppressClick = false;
      }, 80);
    }
    drag = null;
  };
  widget.addEventListener('pointerup', endDrag);
  widget.addEventListener('pointercancel', endDrag);
  widget.addEventListener(
    'click',
    (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
    { capture: true }
  );
  window.addEventListener('resize', () => {
    if (widget.style.left) {
      const r = widget.getBoundingClientRect();
      applyPos(r.left, r.top);
    }
  });

  /* ---------- 进度条 seek（点击 + 拖拽 + 键盘） ---------- */
  function seekFromPointer(event) {
    if (!progressWrap || !audio.duration) return;
    const rect = progressWrap.getBoundingClientRect();
    const pct = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    audio.currentTime = pct * audio.duration;
    updateBar(pct * 100);
    if (trackTime) trackTime.textContent = fmt(audio.currentTime);
    persistPosition(true);
  }
  if (progressWrap) {
    progressWrap.addEventListener('pointerdown', (event) => {
      if (!audio.duration) return;
      seeking = true;
      progressWrap.classList.add('dragging');
      try {
        progressWrap.setPointerCapture(event.pointerId);
      } catch (e) {}
      seekFromPointer(event);
    });
    progressWrap.addEventListener('pointermove', (event) => {
      if (seeking) seekFromPointer(event);
    });
    const endSeek = (event) => {
      if (!seeking) return;
      seeking = false;
      progressWrap.classList.remove('dragging');
      try {
        if (event.pointerId !== undefined) progressWrap.releasePointerCapture(event.pointerId);
      } catch (e) {}
    };
    progressWrap.addEventListener('pointerup', endSeek);
    progressWrap.addEventListener('pointercancel', endSeek);
    progressWrap.addEventListener('keydown', (event) => {
      if (!audio.duration) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        audio.currentTime = clamp(audio.currentTime + (event.key === 'ArrowLeft' ? -5 : 5), 0, audio.duration);
        updateBar((audio.currentTime / audio.duration) * 100);
        if (trackTime) trackTime.textContent = fmt(audio.currentTime);
        persistPosition(true);
      }
    });
  }

  /* ---------- 音量滑块（div slider，点击/拖拽/键盘） ---------- */
  function setVolumeFromPointer(event) {
    if (!volumeTrack) return;
    const rect = volumeTrack.getBoundingClientRect();
    const pct = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    applyVolume(pct, false);
  }
  if (volumeTrack) {
    volumeTrack.addEventListener('pointerdown', (event) => {
      volumeTrack.classList.add('dragging');
      try {
        volumeTrack.setPointerCapture(event.pointerId);
      } catch (e) {}
      setVolumeFromPointer(event);
      event.stopPropagation();
    });
    volumeTrack.addEventListener('pointermove', (event) => {
      if (volumeTrack.classList.contains('dragging')) setVolumeFromPointer(event);
    });
    const endVol = (event) => {
      volumeTrack.classList.remove('dragging');
      try {
        if (event.pointerId !== undefined) volumeTrack.releasePointerCapture(event.pointerId);
      } catch (e) {}
    };
    volumeTrack.addEventListener('pointerup', endVol);
    volumeTrack.addEventListener('pointercancel', endVol);
    volumeTrack.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        applyVolume(audio.volume + (event.key === 'ArrowLeft' ? -0.05 : 0.05), false);
      }
    });
  }

  /* ---------- 音频事件 ---------- */
  audio.addEventListener('play', () => setPlaying(true));
  audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('playing', () => {
    errorStreak = 0;
    widget.classList.remove('is-buffering');
  });
  audio.addEventListener('waiting', () => widget.classList.add('is-buffering'));
  audio.addEventListener('canplay', () => widget.classList.remove('is-buffering'));
  audio.addEventListener('loadedmetadata', () => {
    if (trackTotal) trackTotal.textContent = fmt(audio.duration);
    if (pendingSeek > 0 && audio.duration) {
      audio.currentTime = clamp(pendingSeek, 0, Math.max(0, audio.duration - 1));
      pendingSeek = 0;
      persistPosition(true);
    }
  });
  audio.addEventListener('timeupdate', () => {
    if (!audio.duration || seeking) return;
    updateBar((audio.currentTime / audio.duration) * 100);
    if (trackTime) trackTime.textContent = fmt(audio.currentTime);
    if (trackTotal) trackTotal.textContent = fmt(audio.duration);
    if ('mediaSession' in navigator && navigator.mediaSession.setPositionState) {
      try {
        navigator.mediaSession.setPositionState({
          duration: audio.duration,
          position: audio.currentTime,
          playbackRate: audio.playbackRate || 1
        });
      } catch (e) {}
    }
    persistPosition(false);
  });
  audio.addEventListener('pause', () => persistPosition(true));
  audio.addEventListener('ended', () => {
    persistPosition(true);
    if (currentMode === 'one') {
      audio.currentTime = 0;
      tryPlay();
      return;
    }
    setTrack(pickIndex(1));
    tryPlay();
  });
  audio.addEventListener('error', () => {
    errorStreak += 1;
    if (errorStreak >= trackCount) {
      showStatus('音频加载失败');
      setPlaying(false);
      errorStreak = 0;
      return;
    }
    showStatus('播放出错，已切换下一首');
    window.setTimeout(() => skipTo(1), 400);
  });
  window.addEventListener('pagehide', () => persistPosition(true));

  /* ---------- 系统媒体控制（Media Session） ---------- */
  if ('mediaSession' in navigator) {
    const safe = (name, handler) => {
      try {
        navigator.mediaSession.setActionHandler(name, handler);
      } catch (e) {}
    };
    safe('play', () => tryPlay());
    safe('pause', () => audio.pause());
    safe('previoustrack', () => skipTo(-1));
    safe('nexttrack', () => skipTo(1));
    safe('seekto', (details) => {
      if (details && details.seekTime != null) audio.currentTime = details.seekTime;
    });
    safe('seekbackward', (details) => {
      audio.currentTime = Math.max(0, audio.currentTime - ((details && details.seekOffset) || 10));
    });
    safe('seekforward', (details) => {
      audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + ((details && details.seekOffset) || 10));
    });
  }
}

function syncMusicVisibility() {
  const wrap = document.querySelector('.music');
  if (!wrap) return;
  const path = window.location.pathname;
  // 简历页全端隐藏；文章页仅移动端隐藏（persist 元素跨页不更新属性，按路径校正）
  wrap.classList.toggle('music-off', path.startsWith('/resume/'));
  wrap.classList.toggle('music-reading', path.startsWith('/posts/'));
}

function syncFooterIo() {
  if (!('IntersectionObserver' in window)) return;
  if (footerIo) {
    footerIo.disconnect();
    footerIo = null;
  }
  const footer = document.querySelector('.footer');
  const musicWrap = document.querySelector('.music');
  if (!footer || !musicWrap) return;
  footerIo = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        musicWrap.classList.toggle('music--hidden', entry.isIntersecting);
      });
    },
    { threshold: 0.02 }
  );
  footerIo.observe(footer);
}

/* ---------- copy code ---------- */
function initCodeCopy() {
  document.querySelectorAll('.prose pre.astro-code').forEach((pre) => {
    if (!markBound(pre)) return;
    const btn = document.createElement('button');
    btn.className = 'code-copy';
    btn.type = 'button';
    btn.textContent = '复制';
    pre.appendChild(btn);
    btn.addEventListener('click', () => {
      const code = pre.querySelector('code');
      const text = code ? code.innerText : pre.innerText;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
          btn.textContent = '已复制';
          setTimeout(() => {
            btn.textContent = '复制';
          }, 1600);
        });
      }
    });
  });
}

/* ---------- toc active ---------- */
let tocIo = null;
function initToc() {
  if (tocIo) {
    tocIo.disconnect();
    tocIo = null;
  }
  const tocLinks = document.querySelectorAll('.toc a');
  if (!tocLinks.length || !('IntersectionObserver' in window)) return;
  const map = new Map();
  tocLinks.forEach((a) => {
    const id = a.getAttribute('href').slice(1);
    const el = document.getElementById(id);
    if (el) map.set(id, a);
  });
  if (!map.size) return;
  tocIo = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          tocLinks.forEach((a) => a.classList.remove('active'));
          const link = map.get(entry.target.id);
          if (link) link.classList.add('active');
        }
      });
    },
    { rootMargin: '-15% 0px -70% 0px' }
  );
  map.forEach((_, id) => {
    const el = document.getElementById(id);
    if (el) tocIo.observe(el);
  });
}

/* ---------- archive filter ---------- */
function initArchive() {
  const filterButtons = document.querySelectorAll('[data-archive-filter]');
  filterButtons.forEach((btn) => {
    if (!markBound(btn)) return;
    btn.addEventListener('click', () => {
      const cat = btn.dataset.archiveFilter;
      filterButtons.forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.archive-item').forEach((item) => {
        item.hidden = cat !== 'all' && item.dataset.category !== cat;
      });
      document.querySelectorAll('.archive-group').forEach((group) => {
        const visible = [...group.querySelectorAll('.archive-item')].filter((item) => !item.hidden).length;
        group.hidden = visible === 0;
        const count = group.querySelector('.archive-year span');
        if (count) count.textContent = visible + ' 篇';
      });
    });
  });
}

/* ---------- share ---------- */
function initShare() {
  document.querySelectorAll('[data-copy-link]').forEach((btn) => {
    if (!markBound(btn)) return;
    btn.addEventListener('click', () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(window.location.href).then(() => {
        const old = btn.textContent;
        btn.textContent = '已复制';
        setTimeout(() => {
          btn.textContent = old;
        }, 1600);
      });
    });
  });

  document.querySelectorAll('[data-share]').forEach((btn) => {
    if (!markBound(btn)) return;
    btn.addEventListener('click', () => {
      if (navigator.share) {
        navigator.share({ title: document.title, url: window.location.href }).catch(() => {});
        return;
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(window.location.href).then(() => {
          const old = btn.textContent;
          btn.textContent = '链接已复制';
          setTimeout(() => {
            btn.textContent = old;
          }, 1600);
        });
      }
    });
  });
}

/* ---------- to top ---------- */
function initToTop() {
  const btn = document.getElementById('toTop');
  if (!markBound(btn)) return;
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

/* ---------- image lightbox（body 内容会被替换，每次 page-load 重建） ---------- */
function closeLightbox() {
  const box = document.getElementById('cxLightbox');
  if (!box || !box.classList.contains('open')) return;
  box.classList.remove('open');
  document.body.style.overflow = '';
}

function initLightbox() {
  const imgs = document.querySelectorAll('.prose img');
  if (!imgs.length) return;
  let box = document.getElementById('cxLightbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'cxLightbox';
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '图片预览');
    box.innerHTML = '<img alt="" />';
    document.body.appendChild(box);
    box.addEventListener('click', closeLightbox);
  }
  const boxImg = box.querySelector('img');
  imgs.forEach((img) => {
    if (img.closest('a') || !markBound(img)) return;
    img.classList.add('zoomable');
    img.addEventListener('click', () => {
      if (!boxImg) return;
      boxImg.src = img.currentSrc || img.src;
      boxImg.alt = img.alt || '';
      box.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  });
}

/* ---------- global keyboard（模块级一次） ---------- */
document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openSearch();
    return;
  }
  if (event.key === 'Escape') {
    closeSearch();
    closeLightbox();
    const mobileMenu = document.getElementById('mobileMenu');
    const menuBtn = document.getElementById('menuBtn');
    if (mobileMenu) mobileMenu.classList.remove('open');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
  }
});

// 空闲时预取搜索索引（一次），打开弹窗零等待
if ('requestIdleCallback' in window) {
  window.requestIdleCallback(() => loadSearchIndex().catch(() => {}), { timeout: 3500 });
} else {
  window.setTimeout(() => loadSearchIndex().catch(() => {}), 2500);
}

/* ---------- page lifecycle ---------- */
function initPage() {
  document.body.style.overflow = '';
  closeSearch(false);
  refreshLiveTime();
  refreshUiRefs();
  onScroll();
  initThemeButton();
  initMobileMenu();
  initStars();
  initReveal();
  initSearch();
  initMusic();
  syncMusicVisibility();
  syncFooterIo();
  initCodeCopy();
  initToc();
  initArchive();
  initShare();
  initToTop();
  initLightbox();
}

let pageLoadSeen = false;
document.addEventListener('astro:page-load', () => {
  pageLoadSeen = true;
  initPage();
});

// 兜底：脚本在页面加载完成后才执行（未捕获到 astro:page-load）
if (document.readyState !== 'loading' && !pageLoadSeen) {
  initPage();
}

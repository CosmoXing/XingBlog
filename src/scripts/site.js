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

/* ---------- music（persist 元素，初始化一次；footer 观察每页重建） ---------- */
let footerIo = null;

/* 播放状态持久化：cx-music = { track, time, volume, muted, mode, playing } */
const MUSIC_MODES = [
  { key: 'loop', label: '循环模式：列表循环' },
  { key: 'one', label: '循环模式：单曲循环' },
  { key: 'shuffle', label: '循环模式：随机播放' }
];
const MUSIC_ICONS = {
  play: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
  loop: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 01-4 4H3"/></svg>',
  one: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 01-4 4H3"/><path d="M11 10h1v4h-1z" fill="currentColor" stroke="none"/></svg>',
  shuffle: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>',
  volume: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 010 7"/><path d="M18.5 5.5a9 9 0 010 13"/></svg>',
  muted: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none"/><path d="M22 9l-6 6"/><path d="M16 9l6 6"/></svg>'
};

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
function flushPendingPlay() {
  if (!musicPendingPlay) return;
  musicPendingPlay = false;
  const audioEl = document.getElementById('musicAudio');
  if (audioEl) audioEl.play().catch(() => {});
}
document.addEventListener('pointerdown', flushPendingPlay, { capture: true });
document.addEventListener('keydown', flushPendingPlay, { capture: true });

function initMusic() {
  const disc = document.getElementById('disc');
  if (!disc || disc.dataset.cxInit) return;

  const musicRoot = document.querySelector('.music');
  const musicPanel = document.getElementById('musicPanel');
  const panelClose = document.getElementById('panelClose');
  const playBtn = document.getElementById('playBtn');
  const audio = document.getElementById('musicAudio');
  const trackName = document.getElementById('trackName');
  const trackArtist = document.getElementById('trackArtist');
  const trackTime = document.getElementById('trackTime');
  const trackTotal = document.getElementById('trackTotal');
  const trackBar = document.getElementById('trackBar');
  const barWrap = document.getElementById('trackBarWrap');
  const modeBtn = document.getElementById('modeBtn');
  const muteBtn = document.getElementById('muteBtn');
  const volumeSlider = document.getElementById('volumeSlider');
  const statusEl = document.getElementById('musicStatus');
  const playlist = document.getElementById('playlist');
  if (!musicPanel || !audio) return;
  disc.dataset.cxInit = '1';

  const rows = playlist ? Array.from(playlist.querySelectorAll('.pl-row')) : [];
  const trackCount = rows.length;
  if (!trackCount) return;

  let currentTrack = 0;
  let currentMode = MUSIC_MODES[0].key;
  let seeking = false;
  let errorStreak = 0;
  let statusTimer = 0;
  let lastSavedTime = 0;
  let pendingSeek = 0;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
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

  function setPlaying(on) {
    disc.classList.toggle('playing', on);
    if (musicRoot) musicRoot.classList.toggle('is-playing', on);
    if (playBtn) playBtn.innerHTML = on ? MUSIC_ICONS.pause : MUSIC_ICONS.play;
    writeMusicState({ playing: on });
  }

  function updateBar(pct) {
    if (trackBar) trackBar.style.width = pct + '%';
    if (barWrap) barWrap.setAttribute('aria-valuenow', String(Math.round(pct)));
    // 悬浮唱片外环进度（CSS 变量 --p，0-100）
    if (musicRoot) musicRoot.style.setProperty('--p', String(Math.round(clamp(pct, 0, 100) * 10) / 10));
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
    rows.forEach((r) => r.classList.remove('active'));
    row.classList.add('active');
    if (trackName) {
      trackName.textContent = row.dataset.title || '';
      trackName.classList.remove('swap-in');
      void trackName.offsetWidth;
      trackName.classList.add('swap-in');
    }
    if (trackArtist) {
      trackArtist.textContent = row.dataset.artist || '';
      trackArtist.classList.remove('swap-in');
      void trackArtist.offsetWidth;
      trackArtist.classList.add('swap-in');
    }
    if (trackTime) trackTime.textContent = '00:00';
    if (trackTotal) trackTotal.textContent = row.dataset.duration || '00:00';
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
    audio.play().catch(() => {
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
    if (modeBtn) {
      modeBtn.dataset.mode = currentMode;
      modeBtn.innerHTML = MUSIC_ICONS[currentMode];
      modeBtn.setAttribute('aria-label', found.label);
      modeBtn.title = found.label;
    }
    writeMusicState({ mode: currentMode });
  }

  function applyVolume(vol, muted) {
    audio.volume = clamp(vol, 0, 1);
    audio.muted = Boolean(muted);
    if (volumeSlider) volumeSlider.value = String(Math.round(audio.volume * 100));
    if (muteBtn) {
      const silent = audio.muted || audio.volume === 0;
      muteBtn.innerHTML = silent ? MUSIC_ICONS.muted : MUSIC_ICONS.volume;
      muteBtn.setAttribute('aria-label', audio.muted ? '取消静音' : '静音');
    }
    writeMusicState({ volume: audio.volume, muted: audio.muted });
  }

  /* ---------- 恢复上次状态 ---------- */
  const st = musicState;
  const startIdx = clamp(Number.isInteger(st.track) ? st.track : 0, 0, trackCount - 1);
  setTrack(startIdx);
  applyVolume(typeof st.volume === 'number' ? st.volume : 0.8, Boolean(st.muted));
  applyMode(st.mode);
  if (typeof st.time === 'number' && st.time > 0) pendingSeek = st.time;
  if (st.playing) tryPlay();

  /* ---------- 面板显隐：hover 展开/离开收起 + 点击 toggle ---------- */
  const canHover = window.matchMedia('(hover: hover)').matches;
  let hoverCloseTimer = 0;
  const cancelHoverClose = () => {
    window.clearTimeout(hoverCloseTimer);
    hoverCloseTimer = 0;
  };
  const scheduleHoverClose = () => {
    cancelHoverClose();
    // 140ms 缓冲：给指针穿过唱片与面板之间的间隙留时间，进入面板时取消
    hoverCloseTimer = window.setTimeout(() => {
      musicPanel.classList.remove('open');
      hoverCloseTimer = 0;
    }, 140);
  };

  disc.addEventListener('click', () => {
    if (musicPanel.classList.contains('open')) musicPanel.classList.remove('open');
    else musicPanel.classList.add('open');
  });
  if (panelClose) {
    panelClose.addEventListener('click', () => musicPanel.classList.remove('open'));
  }
  if (canHover) {
    [disc, musicPanel].forEach((el) => {
      el.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        cancelHoverClose();
        musicPanel.classList.add('open');
      });
      el.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'touch') return;
        scheduleHoverClose();
      });
    });
  }
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (!audio.getAttribute('src')) {
        disc.classList.toggle('playing');
        return;
      }
      if (audio.paused) tryPlay();
      else audio.pause();
    });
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

  const prevCtrl = musicPanel.querySelector('[aria-label="上一首"]');
  const nextCtrl = musicPanel.querySelector('[aria-label="下一首"]');
  if (prevCtrl) prevCtrl.addEventListener('click', () => skipTo(-1));
  if (nextCtrl) nextCtrl.addEventListener('click', () => skipTo(1));

  if (modeBtn) {
    modeBtn.addEventListener('click', () => {
      const idx = MUSIC_MODES.findIndex((m) => m.key === currentMode);
      applyMode(MUSIC_MODES[(idx + 1) % MUSIC_MODES.length].key);
    });
  }
  if (volumeSlider) {
    volumeSlider.addEventListener('input', () => {
      const v = Number(volumeSlider.value) / 100;
      applyVolume(v, v === 0 ? audio.muted : false);
    });
  }
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      applyVolume(audio.volume, !audio.muted);
    });
  }

  /* ---------- 进度条 seek（点击 + 拖拽 + 键盘） ---------- */
  function seekFromPointer(event) {
    if (!barWrap || !audio.duration) return;
    const rect = barWrap.getBoundingClientRect();
    const pct = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    audio.currentTime = pct * audio.duration;
    updateBar(pct * 100);
    if (trackTime) trackTime.textContent = fmt(audio.currentTime);
    persistPosition(true);
  }
  if (barWrap) {
    barWrap.addEventListener('pointerdown', (event) => {
      if (!audio.duration) return;
      seeking = true;
      barWrap.classList.add('dragging');
      try {
        barWrap.setPointerCapture(event.pointerId);
      } catch (e) {}
      seekFromPointer(event);
    });
    barWrap.addEventListener('pointermove', (event) => {
      if (seeking) seekFromPointer(event);
    });
    const endSeek = (event) => {
      if (!seeking) return;
      seeking = false;
      barWrap.classList.remove('dragging');
      try {
        if (event.pointerId !== undefined) barWrap.releasePointerCapture(event.pointerId);
      } catch (e) {}
    };
    barWrap.addEventListener('pointerup', endSeek);
    barWrap.addEventListener('pointercancel', endSeek);
    barWrap.addEventListener('keydown', (event) => {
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

  /* ---------- 音频事件 ---------- */
  audio.addEventListener('play', () => setPlaying(true));
  audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('playing', () => {
    errorStreak = 0;
    if (musicRoot) musicRoot.classList.remove('is-buffering');
  });
  audio.addEventListener('waiting', () => {
    if (musicRoot) musicRoot.classList.add('is-buffering');
  });
  audio.addEventListener('canplay', () => {
    if (musicRoot) musicRoot.classList.remove('is-buffering');
  });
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

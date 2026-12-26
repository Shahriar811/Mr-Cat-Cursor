import { CatStickerRenderer, createCatRig } from './catRig.js';
import { ANIMATIONS, ANIM_BY_ID, applyAnimationPose, createPoseBlender, drawCatEffects2D, drawBonesOverlay } from './animations.js';
import { catAudio } from './audio.js';

// ======================================================
// Shared App State & Host Bridge (WebView2 <-> C# WPF)
// ======================================================
const host = window.chrome?.webview || null;
function postToHost(msg) {
  if (host) host.postMessage(msg);
}

const state = {
  tab: 'playground',
  skin: 'black', // 'black' | 'orange'
  liveCursor: false,
  volume: 0.74,
  activeDock: 'move',
  volumeVisible: false,

  // Mechanism
  mechAnim: 'walk',
  mechDirIdx: 7, // ↙ front-left 3/4 view matching reference video!
  mechYaw: -0.68,
  mechTargetYaw: -0.68,
  mechPlaying: true,
  mechSpeed: 1,
  mechFrame: 0, // float frame index [0, frames)
  mechShowBones: false,

  // Sprite sheet detail
  spriteDetailId: null,
};

const COMPASS_YAWS = [
  0,                  // 0: ↓ front
  Math.PI * 0.25,     // 1: ↘ front-right
  Math.PI * 0.5,      // 2: → right
  Math.PI * 0.75,     // 3: ↗ back-right
  Math.PI,            // 4: ↑ back
  -Math.PI * 0.75,    // 5: ↖ back-left
  -Math.PI * 0.5,     // 6: ← left
  -Math.PI * 0.25,    // 7: ↙ front-left
];

// ======================================================
// Offscreen Thumbnail Baker (single WebGL context!)
// ======================================================
const bakerSize = 148;
const bakerRenderer = new CatStickerRenderer(bakerSize, bakerSize, { dpr: 1.5, outlinePx: 4.5, showShadow: true, preserveDrawingBuffer: true });
const bakerCat = createCatRig(state.skin);
bakerRenderer.scene.add(bakerCat.root);
// Generous margin so Spin & fall, Volume/MEOW, Sleep Zzz, and Stretch NEVER clip inside dock or sprite thumbnails!
bakerRenderer.camera.position.set(0, 2.05, 8.2);
bakerRenderer.camera.lookAt(0, 0.56, 0);

const bakeCanvas = document.createElement('canvas');
bakeCanvas.width = Math.round(bakerSize * 1.5);
bakeCanvas.height = Math.round(bakerSize * 1.5);
const bakeCtx = bakeCanvas.getContext('2d');

function bakePoseDataUrl(animId, progress, skin = state.skin, yaw = -0.62, withFx = true) {
  bakerCat.setSkin(skin);
  bakerRenderer.setSkinCrease(skin);
  bakerCat.root.rotation.y = yaw;
  const fx = applyAnimationPose(bakerCat, animId, progress);
  bakerRenderer.render();

  const w = bakeCanvas.width;
  const h = bakeCanvas.height;
  bakeCtx.clearRect(0, 0, w, h);
  bakeCtx.drawImage(bakerRenderer.domElement, 0, 0, w, h);
  if (withFx) {
    const anchor = bakerCat.getHeadAnchor2D(bakerRenderer.camera, w, h, [0, 0.44, 0]);
    drawCatEffects2D(bakeCtx, fx, w, h, anchor.x, anchor.y, 0.85, skin);
  }
  return bakeCanvas.toDataURL('image/png');
}

// ======================================================
// Tab Navigation & Header Controls
// ======================================================
const tabBtns = document.querySelectorAll('.tab-btn');
const panels = {
  playground: document.getElementById('tab-playground'),
  sprites: document.getElementById('tab-sprites'),
  mechanism: document.getElementById('tab-mechanism'),
};

function switchTab(tab) {
  state.tab = tab;
  tabBtns.forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  Object.entries(panels).forEach(([k, el]) => el.classList.toggle('active', k === tab));
  if (tab === 'sprites') renderSpriteOverview();
  if (tab === 'mechanism') resizeMechCanvas();
}

tabBtns.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

document.getElementById('brand-logo').addEventListener('click', () => {
  triggerPlaygroundAction('meow', 1.45);
  catAudio.playMeow();
});

const liveBtn = document.getElementById('live-cursor-btn');
const liveLabel = document.getElementById('live-cursor-label');
function updateLiveCursorUI() {
  liveBtn.classList.toggle('active', state.liveCursor);
  liveLabel.textContent = state.liveCursor ? 'Cursor live' : 'Live cursor';
}
liveBtn.addEventListener('click', () => {
  state.liveCursor = !state.liveCursor;
  updateLiveCursorUI();
  postToHost({ type: 'setLiveCursor', enabled: state.liveCursor });
});

function setSkinAll(skin) {
  state.skin = skin === 'orange' ? 'orange' : 'black';
  pgCat.setSkin(state.skin);
  pgRenderer.setSkinCrease(state.skin);
  mechCat.setSkin(state.skin);
  mechRenderer.setSkinCrease(state.skin);
  buildActionDock();
  if (state.tab === 'sprites') {
    if (state.spriteDetailId) renderSpriteDetail(state.spriteDetailId);
    else renderSpriteOverview();
  }
  postToHost({ type: 'setSkin', skin: state.skin });
}

// ======================================================
// TAB 1: PLAYGROUND
// ======================================================
const stageEl = document.getElementById('playground-stage');
const pgCatWrap = document.getElementById('pg-cat-wrap');
const pgFxCanvas = document.getElementById('pg-cat-fx');
const pgFxCtx = pgFxCanvas.getContext('2d');
const pgSize = 280;
const pgDpr = Math.min(window.devicePixelRatio || 1, 1.25);
pgFxCanvas.width = Math.round(pgSize * pgDpr);
pgFxCanvas.height = Math.round(pgSize * pgDpr);

const pgRenderer = new CatStickerRenderer(pgSize, pgSize, { dpr: pgDpr, outlinePx: 4.0, showShadow: true });
const pgCat = createCatRig(state.skin);
const pgBlender = createPoseBlender(pgCat);
pgRenderer.scene.add(pgCat.root);
// Camera pulled back proportionately so the cat stays crisp studio size with 65+ px empty margin on ALL 4 sides!
pgRenderer.camera.position.set(0, 2.45, 10.6);
pgRenderer.camera.lookAt(0, 0.55, 0);
pgCatWrap.insertBefore(pgRenderer.domElement, pgFxCanvas);

// Cat physics/AI inside Playground (with smooth spring velocity steering!)
const pgState = {
  x: 420,
  y: 250,
  vx: 0,
  vy: 0,
  targetX: 420,
  targetY: 250,
  yaw: -0.62,
  targetYaw: -0.62,
  anim: 'idle',
  animTime: 0,
  actionTimer: 0,
  resting: false,
  idleSeconds: 0,
  scrollRoll: 0,
  lastPointerX: 420,
  lastPointerY: 250,
  lastPointerTime: performance.now(),
  shakeEnergy: 0,
  shakeCooldown: 0,
  demoYarnMode: false,
  pointerInside: false,
  draggingFile: false,
};

function triggerPlaygroundAction(animId, duration = 1.2, dockKey = null) {
  pgState.anim = animId;
  pgState.animTime = 0;
  pgState.actionTimer = duration;
  pgState.resting = animId === 'sleep' || animId === 'lie_down';
  pgState.idleSeconds = 0;
  if (dockKey) {
    state.activeDock = dockKey;
    highlightDockItem(dockKey);
  }
}

// --- Golden Yarn Ball & Trailing String Physics ---
const yarnBallEl = document.getElementById('yarn-ball');
const yarnCanvas = document.getElementById('yarn-canvas');
const yarnStringOutline = document.getElementById('yarn-string-outline');
const yarnStringPath = document.getElementById('yarn-string-path');

const yarn = {
  x: 560,
  y: 340,
  vx: 0,
  vy: 0,
  angle: 0,
  dragging: false,
  dragOffX: 0,
  dragOffY: 0,
  lastX: 560,
  lastY: 340,
  tail: Array.from({ length: 8 }, (_, i) => ({ x: 560 + 24 + i * 10, y: 362 + Math.sin(i * 0.8) * 6, ox: 560 + 24 + i * 10, oy: 362 })),
};

// Pre-render the golden yarn ball sphere ONCE to an offscreen canvas (50x faster per frame!)
const yarnSprite = document.createElement('canvas');
yarnSprite.width = 96;
yarnSprite.height = 96;
(function bakeYarnSprite() {
  const ctx = yarnSprite.getContext('2d');
  const cx = 48;
  const cy = 48;
  const r = 27;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const grad = ctx.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, r + 4);
  grad.addColorStop(0, '#f7cd5d');
  grad.addColorStop(0.7, '#e8b337');
  grad.addColorStop(1, '#c38c17');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  ctx.translate(cx, cy);
  const drawBundle = (rot, offsets, color) => {
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    offsets.forEach((off) => {
      ctx.beginPath();
      ctx.moveTo(-r - 4, off - 6);
      ctx.quadraticCurveTo(0, off + 9, r + 4, off - 5);
      ctx.stroke();
    });
    ctx.restore();
  };
  drawBundle(-0.4, [-16, -9, -2, 5, 12], 'rgba(138, 92, 10, 0.45)');
  drawBundle(0.65, [-18, -11, -4, 3, 10, 17], 'rgba(112, 72, 6, 0.42)');
  drawBundle(1.42, [-14, -7, 0, 7, 14], 'rgba(255, 232, 146, 0.55)');
})();

function drawYarnBall(angle = 0) {
  const ctx = yarnCanvas.getContext('2d');
  const cx = 48;
  const cy = 48;
  const r = 27;
  ctx.clearRect(0, 0, 96, 96);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.beginPath();
  ctx.ellipse(cx + 4, cy + r - 2, r * 0.95, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.drawImage(yarnSprite, -48, -48);
  ctx.restore();

  ctx.strokeStyle = 'rgba(130, 88, 12, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

let lastYarnRenderKey = '';
function updateYarnPhysics(dt) {
  const sw = stageEl.clientWidth || 760;
  const sh = stageEl.clientHeight || 560;
  const minX = 48;
  const maxX = sw - 48;
  const minY = 56;
  const maxY = sh - 165;

  if (pgState.demoYarnMode && !yarn.dragging) {
    const t = performance.now() * 0.0022;
    const gx = sw * 0.5 + Math.cos(t) * 120;
    const gy = sh * 0.42 + Math.sin(t * 1.4) * 52;
    yarn.vx += (gx - yarn.x) * 8 * dt;
    yarn.vy += (gy - yarn.y) * 8 * dt;
    yarn.vx *= Math.pow(0.28, dt);
    yarn.vy *= Math.pow(0.28, dt);
    yarn.x += yarn.vx * dt;
    yarn.y += yarn.vy * dt;
    yarn.angle += yarn.vx * 0.18 * dt;
  } else if (!yarn.dragging) {
    yarn.x += yarn.vx * dt;
    yarn.y += yarn.vy * dt;
    yarn.vx *= Math.pow(0.18, dt);
    yarn.vy *= Math.pow(0.18, dt);
    yarn.angle += Math.hypot(yarn.vx, yarn.vy) * 0.015 * dt * (yarn.vx >= 0 ? 1 : -1);

    if (yarn.x < minX) { yarn.x = minX; yarn.vx = Math.abs(yarn.vx) * 0.65; catAudio.playBoing(); }
    if (yarn.x > maxX) { yarn.x = maxX; yarn.vx = -Math.abs(yarn.vx) * 0.65; catAudio.playBoing(); }
    if (yarn.y < minY) { yarn.y = minY; yarn.vy = Math.abs(yarn.vy) * 0.65; catAudio.playBoing(); }
    if (yarn.y > maxY) { yarn.y = maxY; yarn.vy = -Math.abs(yarn.vy) * 0.65; catAudio.playBoing(); }
  }

  yarn.x = Math.max(minX, Math.min(maxX, yarn.x));
  yarn.y = Math.max(minY, Math.min(maxY, yarn.y));

  // Only redraw canvas & SVG path when the yarn ball or string actually moved/rotated!
  const t = yarn.tail;
  const floorY = yarn.y + 22;
  t[0].x = yarn.x + 20;
  t[0].y = yarn.y + 18;
  let moved = false;
  for (let i = 1; i < t.length; i++) {
    const p = t[i];
    const targetX = yarn.x + 22 + i * 8.5 + Math.sin(yarn.angle * 0.4 + i) * 1.6;
    const targetY = floorY + Math.sin(i * 0.95 + yarn.angle * 0.3) * 4.5;
    const k = 1 - Math.exp(-(12 - i * 0.9) * dt);
    const nx = p.x + (targetX - p.x) * k;
    const ny = p.y + (targetY - p.y) * k;
    if (Math.abs(nx - p.x) > 0.08 || Math.abs(ny - p.y) > 0.08) moved = true;
    p.x = nx;
    p.y = ny;
  }

  const key = `${yarn.x.toFixed(1)},${yarn.y.toFixed(1)},${yarn.angle.toFixed(2)}`;
  if (key === lastYarnRenderKey && !moved) return;
  lastYarnRenderKey = key;

  yarnBallEl.style.transform = `translate3d(${yarn.x.toFixed(1)}px, ${yarn.y.toFixed(1)}px, 0)`;
  drawYarnBall(yarn.angle);

  let dStr = `M ${t[0].x.toFixed(1)} ${t[0].y.toFixed(1)}`;
  for (let i = 1; i < t.length - 1; i++) {
    const mx = (t[i].x + t[i + 1].x) * 0.5;
    const my = (t[i].y + t[i + 1].y) * 0.5;
    dStr += ` Q ${t[i].x.toFixed(1)} ${t[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  dStr += ` L ${t[t.length - 1].x.toFixed(1)} ${t[t.length - 1].y.toFixed(1)}`;
  yarnStringOutline.setAttribute('d', dStr);
  yarnStringPath.setAttribute('d', dStr);
}

yarnBallEl.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  yarn.dragging = true;
  pgState.demoYarnMode = false;
  const rect = stageEl.getBoundingClientRect();
  yarn.dragOffX = e.clientX - rect.left - yarn.x;
  yarn.dragOffY = e.clientY - rect.top - yarn.y;
  yarn.lastX = yarn.x;
  yarn.lastY = yarn.y;
  yarnBallEl.setPointerCapture(e.pointerId);
  state.activeDock = 'drag_yarn';
  highlightDockItem('drag_yarn');
});

yarnBallEl.addEventListener('pointermove', (e) => {
  if (!yarn.dragging) return;
  const rect = stageEl.getBoundingClientRect();
  const nx = e.clientX - rect.left - yarn.dragOffX;
  const ny = e.clientY - rect.top - yarn.dragOffY;
  yarn.vx = (nx - yarn.lastX) * 28;
  yarn.vy = (ny - yarn.lastY) * 28;
  yarn.angle += (nx - yarn.lastX) * 0.04;
  yarn.lastX = nx;
  yarn.lastY = ny;
  yarn.x = nx;
  yarn.y = ny;
});

yarnBallEl.addEventListener('pointerup', (e) => {
  if (!yarn.dragging) return;
  yarn.dragging = false;
  yarnBallEl.releasePointerCapture(e.pointerId);
  catAudio.playPawTap(1.2);
});

// --- Desktop Files (`meow.txt` + Context Menu + Info Modal + Notepad Preview!) ---
const filesLayer = document.getElementById('files-layer');
const windowsLayer = document.getElementById('windows-layer');
const ctxMenu = document.getElementById('context-menu');

let files = [
  {
    id: 'meow-1',
    name: 'meow.txt',
    x: -1, // auto top-right on first layout
    y: 26,
    tagColor: null,
    content: 'meow\nmeow meow\nmeow meow meow\n\nTo do\n1. Nap\n2. Catch the yarn\n3. Nap again',
    created: 'Thursday, December 24, 2026',
  },
];
let selectedFileId = null;
let openWindows = [];

const txtSvg = `
<svg class="file-icon" viewBox="0 0 48 58" aria-hidden="true">
  <path d="M8 2 h22 l12 12 v40 a2 2 0 0 1 -2 2 H8 a2 2 0 0 1 -2 -2 V4 a2 2 0 0 1 2 -2 Z" fill="#f9f9f8" stroke="#c8c8c4" stroke-width="1.5"/>
  <path d="M30 2 v10 a2 2 0 0 0 2 2 h10" fill="#e6e6e3" stroke="#c8c8c4" stroke-width="1.4"/>
  <line x1="12" y1="22" x2="35" y2="22" stroke="#cbcbc7" stroke-width="2" stroke-linecap="round"/>
  <line x1="12" y1="28" x2="35" y2="28" stroke="#cbcbc7" stroke-width="2" stroke-linecap="round"/>
  <line x1="12" y1="34" x2="29" y2="34" stroke="#cbcbc7" stroke-width="2" stroke-linecap="round"/>
  <text x="24" y="48" text-anchor="middle" font-size="9" font-weight="800" fill="#6f6f6b" font-family="Segoe UI, sans-serif">TXT</text>
</svg>`;

function renderFiles() {
  filesLayer.innerHTML = '';
  const sw = stageEl.clientWidth || 760;
  files.forEach((f) => {
    if (f.x < 0) f.x = sw - 96;
    const el = document.createElement('div');
    el.className = 'desktop-file' + (f.id === selectedFileId ? ' selected' : '');
    el.style.left = `${f.x}px`;
    el.style.top = `${f.y}px`;
    const tagDot = f.tagColor ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${f.tagColor};margin-right:3px;vertical-align:middle;"></span>` : '';
    el.innerHTML = `${txtSvg}<div class="file-label">${tagDot}${f.name}</div>`;

    let dragging = false;
    let dx = 0;
    let dy = 0;
    let moved = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      e.stopPropagation();
      hideContextMenu();
      selectedFileId = f.id;
      renderFiles();
      dragging = true;
      pgState.draggingFile = true;
      moved = false;
      const rect = stageEl.getBoundingClientRect();
      dx = e.clientX - rect.left - f.x;
      dy = e.clientY - rect.top - f.y;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = stageEl.getBoundingClientRect();
      f.x = Math.max(8, Math.min(rect.width - 84, e.clientX - rect.left - dx));
      f.y = Math.max(8, Math.min(rect.height - 170, e.clientY - rect.top - dy));
      el.style.left = `${f.x}px`;
      el.style.top = `${f.y}px`;
      moved = true;
    });
    el.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      pgState.draggingFile = false;
      if (moved) catAudio.playPawTap(1.1);
    });
    el.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      openTextWindow(f);
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      selectedFileId = f.id;
      renderFiles();
      showFileContextMenu(f, e);
      triggerPlaygroundAction('right_paw', 0.85, 'right_click');
      catAudio.playPawTap(0.95);
    });
    filesLayer.appendChild(el);
  });
}

function hideContextMenu() {
  ctxMenu.classList.add('hidden');
}

function showFileContextMenu(file, e) {
  const rect = stageEl.getBoundingClientRect();
  const tagColors = ['#ff5f57', '#ff9f0a', '#ffd60a', '#34c759', '#0a84ff', '#bf5af2', '#98989d'];
  ctxMenu.innerHTML = `
    <button class="ctx-item" data-act="open">Open</button>
    <button class="ctx-item" data-act="open">Open With <span>›</span></button>
    <div class="ctx-sep"></div>
    <button class="ctx-item" data-act="trash">Move to Recycle Bin</button>
    <div class="ctx-sep"></div>
    <button class="ctx-item" data-act="info">Get Info</button>
    <button class="ctx-item" data-act="rename">Rename</button>
    <button class="ctx-item" data-act="duplicate">Duplicate</button>
    <button class="ctx-item" data-act="copy">Copy</button>
    <div class="ctx-sep"></div>
    <div class="ctx-tags">
      ${tagColors.map((c) => `<button class="ctx-tag-dot" data-tag="${c}" style="background:${c}" title="Tag color"></button>`).join('')}
    </div>
  `;
  const left = Math.min(rect.width - 210, Math.max(12, e.clientX - rect.left));
  const top = Math.min(rect.height - 270, Math.max(12, e.clientY - rect.top));
  ctxMenu.style.left = `${left}px`;
  ctxMenu.style.top = `${top}px`;
  ctxMenu.classList.remove('hidden');

  ctxMenu.querySelectorAll('.ctx-item').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const act = btn.dataset.act;
      hideContextMenu();
      if (act === 'open') openTextWindow(file);
      else if (act === 'info') openInfoWindow(file);
      else if (act === 'duplicate') {
        const copyName = file.name.replace(/(\.[^.]+)$/, ' copy$1');
        files.push({
          ...file,
          id: 'file-' + Date.now(),
          name: copyName,
          x: Math.max(24, file.x - 160),
          y: file.y + 42,
        });
        renderFiles();
        catAudio.playPawTap(1.3);
      } else if (act === 'rename') {
        const next = prompt('Rename file:', file.name);
        if (next && next.trim()) { file.name = next.trim(); renderFiles(); }
      } else if (act === 'trash') {
        if (files.length > 1) {
          files = files.filter((x) => x.id !== file.id);
          renderFiles();
        } else {
          // Gently restore notice so stage stays playful
          file.tagColor = '#ff5f57';
          renderFiles();
        }
      } else if (act === 'copy') {
        navigator.clipboard?.writeText(file.content).catch(() => {});
      }
    });
  });

  ctxMenu.querySelectorAll('.ctx-tag-dot').forEach((dot) => {
    dot.addEventListener('click', (ev) => {
      ev.stopPropagation();
      file.tagColor = dot.dataset.tag;
      hideContextMenu();
      renderFiles();
    });
  });
}

function makeMiniWindow(id, title, bodyHtml, x, y, width = 260) {
  openWindows = openWindows.filter((w) => w.id !== id);
  openWindows.push({ id, title, bodyHtml, x, y, width });
  renderWindows();
}

function openTextWindow(file) {
  const sw = stageEl.clientWidth || 760;
  makeMiniWindow(
    'txt-' + file.id,
    file.name,
    `<pre>${file.content}</pre>`,
    Math.round(sw * 0.34),
    150,
    248
  );
}

function openInfoWindow(file) {
  const sw = stageEl.clientWidth || 760;
  makeMiniWindow(
    'info-' + file.id,
    `${file.name} Info`,
    `<div class="info-grid">
      <div class="k">Kind:</div><div class="v">Plain Text Document</div>
      <div class="k">Size:</div><div class="v">${file.content.length} bytes (4 KB on disk)</div>
      <div class="k">Where:</div><div class="v">Desktop • Mr Cat Cursor</div>
      <div class="k">Created:</div><div class="v">${file.created}</div>
      <div class="k">Tags:</div><div class="v">${file.tagColor ? 'Tagged' : 'None'}</div>
    </div>`,
    Math.round(sw * 0.31),
    160,
    295
  );
}

function renderWindows() {
  windowsLayer.innerHTML = '';
  openWindows.forEach((win) => {
    const el = document.createElement('div');
    el.className = 'mini-win';
    el.style.left = `${win.x}px`;
    el.style.top = `${win.y}px`;
    el.style.width = `${win.width}px`;
    el.innerHTML = `
      <div class="mini-win-titlebar">
        <div class="win-dots">
          <button class="win-dot close" title="Close"></button>
          <button class="win-dot min" title="Minimize"></button>
          <button class="win-dot max" title="Zoom"></button>
        </div>
        <div class="mini-win-title">${win.title}</div>
      </div>
      <div class="mini-win-body">${win.bodyHtml}</div>
    `;
    el.querySelector('.win-dot.close').addEventListener('click', (e) => {
      e.stopPropagation();
      openWindows = openWindows.filter((w) => w.id !== win.id);
      renderWindows();
    });
    const tb = el.querySelector('.mini-win-titlebar');
    let drag = false;
    let dx = 0;
    let dy = 0;
    tb.addEventListener('pointerdown', (e) => {
      if (e.target.classList.contains('win-dot')) return;
      e.stopPropagation();
      drag = true;
      dx = e.clientX - win.x;
      dy = e.clientY - win.y;
      tb.setPointerCapture(e.pointerId);
    });
    tb.addEventListener('pointermove', (e) => {
      if (!drag) return;
      win.x = e.clientX - dx;
      win.y = e.clientY - dy;
      el.style.left = `${win.x}px`;
      el.style.top = `${win.y}px`;
    });
    tb.addEventListener('pointerup', () => { drag = false; });
    windowsLayer.appendChild(el);
  });
}

// --- Vertical Golden Volume Slider ---
const volWidget = document.getElementById('volume-widget');
const volTrack = document.getElementById('volume-track');
const volFill = document.getElementById('volume-fill');

function setVolumeUI(v, notifyHost = true) {
  state.volume = Math.max(0, Math.min(1, v));
  volFill.style.height = `${Math.round(state.volume * 100)}%`;
  catAudio.setVolume(state.volume);
  if (notifyHost) {
    postToHost({ type: 'setVolume', volume: state.volume });
  }
}

let volDrag = false;
let lastMeowAt = 0;
function updateVolFromPointer(e) {
  const rect = volTrack.getBoundingClientRect();
  const v = 1 - (e.clientY - rect.top) / rect.height;
  setVolumeUI(v, true);
  triggerPlaygroundAction('meow', 1.35, 'volume');
  const now = performance.now();
  if (now - lastMeowAt > 520) {
    lastMeowAt = now;
    catAudio.playMeow();
  }
}
volTrack.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  volDrag = true;
  volTrack.setPointerCapture(e.pointerId);
  updateVolFromPointer(e);
});
volTrack.addEventListener('pointermove', (e) => {
  if (!volDrag) return;
  updateVolFromPointer(e);
});
volTrack.addEventListener('pointerup', () => { volDrag = false; });

// --- Stage Pointer Interactions ---
stageEl.addEventListener('pointermove', (e) => {
  const rect = stageEl.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const now = performance.now();
  const dt = Math.max(1, now - pgState.lastPointerTime);
  const dx = px - pgState.lastPointerX;
  const dy = py - pgState.lastPointerY;
  const speed = Math.hypot(dx, dy) / dt; // px/ms

  pgState.pointerInside = true;
  pgState.lastPointerX = px;
  pgState.lastPointerY = py;
  pgState.lastPointerTime = now;
  pgState.idleSeconds = 0;

  if (!yarn.dragging && !pgState.demoYarnMode) {
    pgState.targetX = px;
    pgState.targetY = py;
  }

  // Detect gentle vs hard mouse shake
  if (speed > 1.35) {
    pgState.shakeEnergy = Math.min(2.2, pgState.shakeEnergy + speed * 0.085);
    if (pgState.shakeCooldown <= 0) {
      if (pgState.shakeEnergy > 1.65) {
        triggerPlaygroundAction('spin_fall', 2.1, 'shake_hard');
        pgState.shakeCooldown = 1.4;
        pgState.shakeEnergy = 0;
        catAudio.playBoing();
      } else if (pgState.shakeEnergy > 0.85) {
        triggerPlaygroundAction('purr_turn', 2.0, 'shake_gentle');
        pgState.shakeCooldown = 1.0;
        catAudio.playPurr();
      }
    }
  }
});

stageEl.addEventListener('pointerdown', (e) => {
  hideContextMenu();
  if (e.target.closest('.action-dock') || e.target.closest('.volume-widget') || e.target.closest('.mini-win') || e.target.closest('.yarn-ball') || e.target.closest('.desktop-file')) return;
  selectedFileId = null;
  renderFiles();
  pgState.demoYarnMode = false;

  if (e.button === 0) {
    triggerPlaygroundAction('left_paw', 0.72, 'left_click');
    catAudio.playPawTap(1.0);
  } else if (e.button === 1) {
    e.preventDefault();
    triggerPlaygroundAction('both_paws', 0.82, 'middle_click');
    catAudio.playPawTap(0.75);
  } else if (e.button === 2) {
    triggerPlaygroundAction('right_paw', 0.72, 'right_click');
    catAudio.playPawTap(1.08);
  }
});

stageEl.addEventListener('contextmenu', (e) => e.preventDefault());

stageEl.addEventListener('wheel', (e) => {
  if (state.tab !== 'playground') return;
  pgState.scrollRoll = 0.7;
  pgState.anim = 'roll';
  pgState.animTime += e.deltaY * 0.0022;
  pgState.idleSeconds = 0;
  state.activeDock = 'scroll';
  highlightDockItem('scroll');
}, { passive: true });

// --- Bottom 2 x 6 Action Dock ---
const dockEl = document.getElementById('action-dock');
const DOCK_ITEMS = [
  { key: 'move', label: 'Move', anim: 'walk', progress: 0.25 },
  { key: 'left_click', label: 'Left click', anim: 'left_paw', progress: 0.42 },
  { key: 'right_click', label: 'Right click', anim: 'right_paw', progress: 0.42 },
  { key: 'middle_click', label: 'Middle click', anim: 'both_paws', progress: 0.42 },
  { key: 'drag_yarn', label: 'Drag yarn', anim: 'stretch', progress: 0.5 },
  { key: 'load', label: 'Load', anim: 'loading', progress: 0.25, yaw: -0.22 },
  { key: 'scroll', label: 'Scroll', anim: 'roll', progress: 0.12, yaw: -0.28 },
  { key: 'volume', label: 'Volume', anim: 'meow', progress: 0.48, yaw: -0.58 },
  { key: 'shake_gentle', label: 'Shake gently', anim: 'purr_turn', progress: 0.08, yaw: -0.35 },
  { key: 'shake_hard', label: 'Shake hard', anim: 'spin_fall', progress: 0.72, yaw: -0.25 },
  { key: 'rest', label: 'Rest', anim: 'sleep', progress: 0.35, yaw: -0.52 },
  { key: 'toggle_skin', label: () => (state.skin === 'orange' ? 'Black cat' : 'Orange cat'), anim: 'walk', progress: 0.2, forceOtherSkin: true },
];

function highlightDockItem(key) {
  dockEl.querySelectorAll('.dock-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.key === key);
  });
}

function buildActionDock() {
  dockEl.innerHTML = '';
  DOCK_ITEMS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dock-item' + (state.activeDock === item.key ? ' active' : '');
    btn.dataset.key = item.key;

    const thumbSkin = item.forceOtherSkin ? (state.skin === 'orange' ? 'black' : 'orange') : state.skin;
    const url = bakePoseDataUrl(item.anim, item.progress, thumbSkin, item.yaw ?? -0.62, true);
    const label = typeof item.label === 'function' ? item.label() : item.label;

    btn.innerHTML = `
      <div class="dock-thumb-wrap">
        <div class="dock-puddle"></div>
        <img class="dock-thumb" src="${url}" alt="${label}" draggable="false" />
      </div>
      <span class="dock-label">${label}</span>
    `;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (item.key === 'toggle_skin') {
        setSkinAll(state.skin === 'orange' ? 'black' : 'orange');
        catAudio.playPawTap(1.25);
        return;
      }

      pgState.demoYarnMode = false;
      if (item.key !== 'volume') {
        state.volumeVisible = false;
        volWidget.classList.add('hidden');
      }

      switch (item.key) {
        case 'move':
          triggerPlaygroundAction('walk', 0.9, 'move');
          break;
        case 'left_click':
          triggerPlaygroundAction('left_paw', 1.4, 'left_click');
          catAudio.playPawTap(1.0);
          break;
        case 'right_click':
          triggerPlaygroundAction('right_paw', 1.4, 'right_click');
          catAudio.playPawTap(1.08);
          break;
        case 'middle_click':
          triggerPlaygroundAction('both_paws', 1.4, 'middle_click');
          catAudio.playPawTap(0.76);
          break;
        case 'drag_yarn':
          pgState.demoYarnMode = true;
          state.activeDock = 'drag_yarn';
          highlightDockItem('drag_yarn');
          pgState.actionTimer = 0;
          pgState.resting = false;
          break;
        case 'load':
          triggerPlaygroundAction('loading', 999, 'load');
          break;
        case 'scroll':
          pgState.scrollRoll = 2.0;
          pgState.anim = 'roll';
          state.activeDock = 'scroll';
          highlightDockItem('scroll');
          break;
        case 'volume':
          state.volumeVisible = !state.volumeVisible;
          volWidget.classList.toggle('hidden', !state.volumeVisible);
          triggerPlaygroundAction('meow', 2.2, 'volume');
          catAudio.playMeow();
          break;
        case 'shake_gentle':
          triggerPlaygroundAction('purr_turn', 2.8, 'shake_gentle');
          catAudio.playPurr();
          break;
        case 'shake_hard':
          triggerPlaygroundAction('spin_fall', 2.6, 'shake_hard');
          catAudio.playBoing();
          break;
        case 'rest':
          triggerPlaygroundAction('sleep', 999, 'rest');
          break;
      }
    });
    dockEl.appendChild(btn);
  });
}

// ======================================================
// TAB 2: SPRITE SHEET
// ======================================================
const spriteOverview = document.getElementById('sprite-overview');
const spriteGrid = document.getElementById('sprite-grid');
const spriteDetail = document.getElementById('sprite-detail');
const spriteDetailTitle = document.getElementById('sprite-detail-title');
const spriteDetailGrid = document.getElementById('sprite-detail-grid');

document.getElementById('sprite-back-btn').addEventListener('click', () => {
  state.spriteDetailId = null;
  spriteDetail.classList.add('hidden');
  spriteOverview.classList.remove('hidden');
  renderSpriteOverview();
});

document.getElementById('export-sheet-btn').addEventListener('click', () => {
  const anim = ANIM_BY_ID[state.spriteDetailId];
  if (!anim) return;
  const sheet = document.createElement('canvas');
  sheet.width = 4 * 168;
  sheet.height = 4 * 168;
  const sctx = sheet.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    bakePoseDataUrl(anim.id, i / 15, state.skin, -0.58, true);
    sctx.drawImage(bakeCanvas, col * 168, row * 168, 168, 168);
  }
  const a = document.createElement('a');
  a.download = `cat-cursor-${state.skin}-${anim.id}.png`;
  a.href = sheet.toDataURL('image/png');
  a.click();
});

function renderSpriteOverview() {
  spriteOverview.classList.remove('hidden');
  spriteDetail.classList.add('hidden');
  spriteGrid.innerHTML = '';

  ANIMATIONS.forEach((anim) => {
    const card = document.createElement('div');
    card.className = 'sprite-row-card';
    card.innerHTML = `<div class="sprite-row-title">${anim.name}</div><div class="sprite-frames-4"></div>`;
    const row = card.querySelector('.sprite-frames-4');
    [0.05, 0.34, 0.64, 0.92].forEach((p, idx) => {
      const url = bakePoseDataUrl(anim.id, p, state.skin, -0.58, true);
      const cell = document.createElement('div');
      cell.className = 'sprite-cell' + (idx === 0 ? '' : '');
      cell.innerHTML = `<div class="cell-puddle"></div><img src="${url}" alt="${anim.name} frame ${idx + 1}" />`;
      row.appendChild(cell);
    });
    card.addEventListener('click', () => renderSpriteDetail(anim.id));
    spriteGrid.appendChild(card);
  });
}

function renderSpriteDetail(animId) {
  const anim = ANIM_BY_ID[animId];
  if (!anim) return;
  state.spriteDetailId = animId;
  spriteOverview.classList.add('hidden');
  spriteDetail.classList.remove('hidden');
  spriteDetailTitle.textContent = anim.name;
  spriteDetailGrid.innerHTML = '';

  for (let i = 0; i < 16; i++) {
    const p = i / 15;
    const url = bakePoseDataUrl(anim.id, p, state.skin, -0.58, true);
    const card = document.createElement('div');
    card.className = 'detail-frame-card';
    card.innerHTML = `<img src="${url}" alt="${anim.name} ${i + 1}" /><span class="detail-frame-num">${i + 1}</span>`;
    spriteDetailGrid.appendChild(card);
  }
}

// ======================================================
// TAB 3: MECHANISM
// ======================================================
const mechStage = document.getElementById('mech-stage');
const mechCatWrap = document.getElementById('mech-cat-wrap');
const mechOverlayCanvas = document.getElementById('mech-overlay-canvas');
const mechOverlayCtx = mechOverlayCanvas.getContext('2d');
const mechTurntableDots = document.getElementById('turntable-dots');
const mechAnimPills = document.getElementById('mech-anim-pills');
const mechFrameLabel = document.getElementById('mech-frame-label');
const mechScrubber = document.getElementById('mech-scrubber');
const mechPlayBtn = document.getElementById('mech-play');
const showBonesBtn = document.getElementById('show-bones-btn');

const mechSize = 430;
const mechRenderer = new CatStickerRenderer(mechSize, mechSize, { dpr: Math.min(window.devicePixelRatio || 1, 1.25), outlinePx: 4.8, showShadow: true });
const mechCat = createCatRig(state.skin);
const mechBlender = createPoseBlender(mechCat);
mechRenderer.scene.add(mechCat.root);
mechRenderer.camera.position.set(0, 2.35, 8.4);
mechRenderer.camera.lookAt(0, 0.66, 0);
mechCatWrap.insertBefore(mechRenderer.domElement, mechOverlayCanvas);

function resizeMechCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  mechOverlayCanvas.width = Math.round(mechSize * dpr);
  mechOverlayCanvas.height = Math.round(mechSize * dpr);
  mechOverlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeMechCanvas();

// Build 8 turntable rim dots matching reference video
function buildTurntableDots() {
  mechTurntableDots.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const yaw = COMPASS_YAWS[i];
    // +Z faces down (+PI/2); positive yaw rotates toward +X (right), negative toward -X (left)
    const ang = Math.PI * 0.5 - yaw;
    const x = 50 + Math.cos(ang) * 44;
    const y = 50 + Math.sin(ang) * 40;
    const dot = document.createElement('div');
    dot.className = 'tt-dot' + (i === state.mechDirIdx ? ' active' : '');
    dot.style.left = `${x}%`;
    dot.style.top = `${y}%`;
    mechTurntableDots.appendChild(dot);
  }
}

// Build exact 3-row animation selector pills
const MECH_ROWS = [
  ['idle', 'walk', 'run', 'sit', 'loading', 'lie_down', 'sleep'],
  ['wake_up', 'left_paw', 'right_paw', 'both_paws'],
  ['spin_fall', 'purr_turn', 'stretch', 'meow', 'roll'],
];
function buildMechPills() {
  mechAnimPills.innerHTML = '';
  MECH_ROWS.forEach((rowIds) => {
    const row = document.createElement('div');
    row.className = 'pill-row';
    rowIds.forEach((id) => {
      const a = ANIM_BY_ID[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'anim-pill' + (state.mechAnim === id ? ' active' : '');
      btn.textContent = a.name;
      btn.addEventListener('click', () => {
        state.mechAnim = id;
        state.mechFrame = 0;
        mechScrubber.max = String(a.frames);
        mechScrubber.value = '1';
        buildMechPills();
        if (id === 'meow') catAudio.playMeow();
        if (id === 'purr_turn') catAudio.playPurr();
      });
      row.appendChild(btn);
    });
    mechAnimPills.appendChild(row);
  });
}

// Compass rose (smoothly orbits to selected angle!)
document.querySelectorAll('#compass-pad button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = Number(btn.dataset.dir);
    state.mechDirIdx = idx;
    state.mechTargetYaw = COMPASS_YAWS[idx];
    document.querySelectorAll('#compass-pad button').forEach((b) => b.classList.toggle('active', b === btn));
    buildTurntableDots();
  });
});

// Drag on turntable stage to orbit smoothly
let orbiting = false;
let orbitStartX = 0;
let orbitStartYaw = 0;
mechStage.addEventListener('pointerdown', (e) => {
  orbiting = true;
  orbitStartX = e.clientX;
  orbitStartYaw = state.mechTargetYaw;
  mechStage.setPointerCapture(e.pointerId);
});
mechStage.addEventListener('pointermove', (e) => {
  if (!orbiting) return;
  state.mechTargetYaw = orbitStartYaw + (e.clientX - orbitStartX) * 0.012;
  let best = 0;
  let bestDiff = 999;
  for (let i = 0; i < 8; i++) {
    let d = Math.atan2(Math.sin(state.mechTargetYaw - COMPASS_YAWS[i]), Math.cos(state.mechTargetYaw - COMPASS_YAWS[i]));
    if (Math.abs(d) < bestDiff) { bestDiff = Math.abs(d); best = i; }
  }
  state.mechDirIdx = best;
  document.querySelectorAll('#compass-pad button').forEach((b) => b.classList.toggle('active', Number(b.dataset.dir) === best));
  buildTurntableDots();
});
mechStage.addEventListener('pointerup', () => { orbiting = false; });

// Transport controls
mechPlayBtn.addEventListener('click', () => {
  state.mechPlaying = !state.mechPlaying;
  mechPlayBtn.textContent = state.mechPlaying ? '⏸' : '▶';
});
document.getElementById('mech-prev').addEventListener('click', () => {
  const a = ANIM_BY_ID[state.mechAnim];
  state.mechPlaying = false;
  mechPlayBtn.textContent = '▶';
  state.mechFrame = (Math.floor(state.mechFrame) - 1 + a.frames) % a.frames;
});
document.getElementById('mech-next').addEventListener('click', () => {
  const a = ANIM_BY_ID[state.mechAnim];
  state.mechPlaying = false;
  mechPlayBtn.textContent = '▶';
  state.mechFrame = (Math.floor(state.mechFrame) + 1) % a.frames;
});
mechScrubber.addEventListener('input', () => {
  state.mechPlaying = false;
  mechPlayBtn.textContent = '▶';
  state.mechFrame = Math.max(0, Number(mechScrubber.value) - 1);
});
document.querySelectorAll('.speed-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.mechSpeed = Number(btn.dataset.speed);
    document.querySelectorAll('.speed-pill').forEach((b) => b.classList.toggle('active', b === btn));
  });
});
showBonesBtn.addEventListener('click', () => {
  state.mechShowBones = !state.mechShowBones;
  showBonesBtn.classList.toggle('active', state.mechShowBones);
});

// ======================================================
// Messages From C# Native Host
// ======================================================
if (host) {
  host.addEventListener('message', (ev) => {
    const msg = ev.data || {};
    if (msg.type === 'stateSync') {
      if (typeof msg.liveCursor === 'boolean') {
        state.liveCursor = msg.liveCursor;
        updateLiveCursorUI();
      }
      if (msg.skin && msg.skin !== state.skin) {
        setSkinAll(msg.skin);
      }
      if (typeof msg.volume === 'number') {
        setVolumeUI(msg.volume, false);
      }
      if (typeof msg.muted === 'boolean') {
        catAudio.setMuted(msg.muted);
      }
    }
  });
}

// ======================================================
// Main Animation Loop (60 FPS)
// ======================================================
let lastTime = performance.now();
let smoothedDt = 0.008;
let pgHadFx = true;
let mechHadFx = true;
let lastMechLabel = '';
let lastMechMax = '';
let fpsCount = 0;
let fpsLast = performance.now();
window.__catFps = 0;

function hasAnyFx(fx) {
  return fx.meow > 0.1 || fx.zzz > 0.1 || fx.purr > 0.1 || fx.hearts > 0.1 || fx.loading > 0.1 || fx.stars > 0.1 || fx.dustLeft > 0.05 || fx.dustRight > 0.05;
}

function tick(now) {
  const rawDt = Math.min(0.05, Math.max(0.0005, (now - lastTime) / 1000));
  lastTime = now;
  smoothedDt += (rawDt - smoothedDt) * 0.35;
  const dt = smoothedDt;

  fpsCount++;
  if (now - fpsLast >= 500) {
    window.__catFps = Math.round((fpsCount * 1000) / (now - fpsLast));
    fpsCount = 0;
    fpsLast = now;
  }

  // --- Playground Update ---
  if (state.tab === 'playground') {
    updateYarnPhysics(dt);
    pgState.shakeEnergy = Math.max(0, pgState.shakeEnergy - dt * 1.4);
    pgState.shakeCooldown = Math.max(0, pgState.shakeCooldown - dt);

    const chaseYarn = yarn.dragging || pgState.demoYarnMode || Math.hypot(yarn.vx, yarn.vy) > 65;
    if (chaseYarn && pgState.actionTimer <= 0) {
      pgState.targetX = yarn.x;
      pgState.targetY = yarn.y;
    }

    const dx = pgState.targetX - pgState.x;
    const dy = pgState.targetY - pgState.y;
    const dist = Math.hypot(dx, dy);

    if (pgState.scrollRoll > 0) {
      pgState.scrollRoll -= dt;
      pgState.anim = 'roll';
      if (pgState.scrollRoll <= 0) {
        pgState.anim = 'idle';
        state.activeDock = 'move';
        highlightDockItem('move');
      }
    } else if (pgState.actionTimer > 0) {
      pgState.actionTimer -= dt;
      const a = ANIM_BY_ID[pgState.anim] || ANIM_BY_ID.idle;
      pgState.animTime += dt * (a.fps / a.frames);
      if (pgState.actionTimer <= 0 && !pgState.resting) {
        pgState.anim = 'idle';
        state.activeDock = 'move';
        highlightDockItem('move');
      }
    } else {
      const followDist = chaseYarn ? 42 : 24;
      if (dist > followDist) {
        pgState.idleSeconds = 0;
        const desiredSpeed = Math.min(460, Math.max(105, dist * 4.4));
        const tvx = (dx / dist) * desiredSpeed;
        const tvy = (dy / dist) * desiredSpeed;
        const accel = 1 - Math.exp(-16.5 * dt);
        pgState.vx += (tvx - pgState.vx) * accel;
        pgState.vy += (tvy - pgState.vy) * accel;
        pgState.x += pgState.vx * dt;
        pgState.y += pgState.vy * dt;
        const speed = Math.hypot(pgState.vx, pgState.vy);
        pgState.targetYaw = Math.atan2(pgState.vx, pgState.vy * 0.55 + 0.001);
        pgState.anim = dist > 140 || chaseYarn ? 'run' : 'walk';
        if (pgState.resting) {
          pgState.resting = false;
          triggerPlaygroundAction('wake_up', 0.55);
        }
        const a = ANIM_BY_ID[pgState.anim];
        pgState.animTime += dt * (a.fps / a.frames) * Math.min(1.6, Math.max(0.75, speed / 150));
      } else {
        const decel = Math.exp(-12 * dt);
        pgState.vx *= decel;
        pgState.vy *= decel;
        pgState.x += pgState.vx * dt;
        pgState.y += pgState.vy * dt;
        pgState.idleSeconds += dt;
        if (chaseYarn) {
          pgState.anim = 'stretch';
          pgState.animTime += dt * 1.1;
          pgState.targetYaw = Math.atan2(yarn.x - pgState.x, (yarn.y - pgState.y) * 0.6 + 10);
        } else if (pgState.idleSeconds > 7.0) {
          pgState.anim = 'sleep';
          pgState.resting = true;
          pgState.animTime += dt * 0.36;
        } else if (pgState.idleSeconds > 4.2) {
          pgState.anim = 'sit';
          pgState.animTime += dt * 0.52;
        } else {
          pgState.anim = 'idle';
          pgState.animTime += dt * 0.5;
        }
      }
    }

    // Frame-rate independent smooth yaw turn + GPU-composited translate3d (zero layout reflow!)
    const yawDiff = Math.atan2(Math.sin(pgState.targetYaw - pgState.yaw), Math.cos(pgState.targetYaw - pgState.yaw));
    pgState.yaw += yawDiff * (1 - Math.exp(-16 * dt));

    pgCatWrap.style.transform = `translate3d(${pgState.x.toFixed(1)}px, ${pgState.y.toFixed(1)}px, 0)`;
    pgCat.root.rotation.y = pgState.yaw;

    const u = ((pgState.animTime % 1) + 1) % 1;
    const fx = pgBlender.apply(pgState.anim, u, dt);
    pgRenderer.render();

    // Only touch the 2D FX overlay canvas when an effect is active (or clearing last active frame)
    const fxOn = hasAnyFx(fx);
    if (fxOn || pgHadFx) {
      pgFxCtx.setTransform(pgDpr, 0, 0, pgDpr, 0, 0);
      pgFxCtx.clearRect(0, 0, pgSize, pgSize);
      if (fxOn) {
        const headAnchor = pgCat.getHeadAnchor2D(pgRenderer.camera, pgSize, pgSize, [0, 0.45, 0]);
        drawCatEffects2D(pgFxCtx, fx, pgSize, pgSize, headAnchor.x, headAnchor.y, 1.0, state.skin);
      }
      pgHadFx = fxOn;
    }
  }

  // --- Mechanism Update ---
  if (state.tab === 'mechanism') {
    const a = ANIM_BY_ID[state.mechAnim];
    if (state.mechPlaying) {
      state.mechFrame = (state.mechFrame + dt * a.fps * state.mechSpeed) % a.frames;
    }
    const displayFrame = Math.floor(state.mechFrame) + 1;
    const u = a.frames > 1 ? state.mechFrame / a.frames : 0;

    // Only mutate DOM when frame readout actually changes (zero 144Hz DOM thrash!)
    const labelStr = `Frame ${displayFrame} of ${a.frames}`;
    if (labelStr !== lastMechLabel) {
      lastMechLabel = labelStr;
      mechFrameLabel.textContent = labelStr;
      mechScrubber.value = String(displayFrame);
    }
    const maxStr = String(a.frames);
    if (maxStr !== lastMechMax) {
      lastMechMax = maxStr;
      mechScrubber.max = maxStr;
    }

    // Smoothly orbit toward compass target yaw
    const yd = Math.atan2(Math.sin(state.mechTargetYaw - state.mechYaw), Math.cos(state.mechTargetYaw - state.mechYaw));
    state.mechYaw += yd * (1 - Math.exp(-16 * dt));

    mechCat.root.rotation.y = state.mechYaw;
    const fx = mechBlender.apply(state.mechAnim, u, dt, !state.mechPlaying);
    mechRenderer.render();

    const fxOn = hasAnyFx(fx) || state.mechShowBones;
    if (fxOn || mechHadFx) {
      mechOverlayCtx.clearRect(0, 0, mechSize, mechSize);
      if (hasAnyFx(fx)) {
        const anchor = mechCat.getHeadAnchor2D(mechRenderer.camera, mechSize, mechSize, [0, 0.46, 0]);
        drawCatEffects2D(mechOverlayCtx, fx, mechSize, mechSize, anchor.x, anchor.y, 1.38, state.skin);
      }
      if (state.mechShowBones) {
        const bones2D = mechCat.getProjectedBones(mechRenderer.camera, mechSize, mechSize);
        drawBonesOverlay(mechOverlayCtx, bones2D);
      }
      mechHadFx = fxOn;
    }
  }

  requestAnimationFrame(tick);
}

// ======================================================
// Boot!
// ======================================================
buildActionDock();
renderFiles();
buildTurntableDots();
buildMechPills();
requestAnimationFrame(() => {
  const sw = stageEl.clientWidth || 760;
  const sh = stageEl.clientHeight || 560;
  pgState.x = sw * 0.46;
  pgState.y = sh * 0.44;
  pgState.targetX = pgState.x;
  pgState.targetY = pgState.y;
  yarn.x = sw * 0.72;
  yarn.y = sh * 0.56;
  yarn.tail.forEach((p, i) => {
    p.x = yarn.x + 22 + i * 8.5;
    p.y = yarn.y + 22 + Math.sin(i * 0.95) * 4.5;
    p.ox = p.x;
    p.oy = p.y;
  });
  renderFiles();
  // Make sure yarn starts crisp right away & keep initial render tight
  updateYarnPhysics(0.016);
  requestAnimationFrame(tick);
});
postToHost({ type: 'ready' });

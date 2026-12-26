import { CatStickerRenderer, createCatRig } from './catRig.js';
import { ANIM_BY_ID, createPoseBlender, drawCatEffects2D } from './animations.js';
import { catAudio } from './audio.js';

/**
 * Real Windows Desktop Cat Companion Overlay!
 * Generous 300x300 transparent canvas keeps ears, tail, paws, shadow, Zzz, hearts, and MEOW!
 * completely unclipped at every pose & animation frame.
 */
const wrap = document.getElementById('overlay-wrap');
const fxCanvas = document.getElementById('overlay-fx');
const fxCtx = fxCanvas.getContext('2d');
const volEl = document.getElementById('overlay-vol');
const volFill = document.getElementById('overlay-vol-fill');

const size = 300;
const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
fxCanvas.width = Math.round(size * dpr);
fxCanvas.height = Math.round(size * dpr);

const renderer = new CatStickerRenderer(size, size, { dpr, outlinePx: 4.5, showShadow: true });
const cat = createCatRig('black');
const blender = createPoseBlender(cat);
renderer.scene.add(cat.root);
// Camera pulled back so cat stays crisp desktop size with 65+ px clear margin on ALL 4 sides!
renderer.camera.position.set(0, 2.35, 9.5);
renderer.camera.lookAt(0, 0.54, 0);
wrap.insertBefore(renderer.domElement, fxCanvas);

const st = {
  skin: 'black',
  anim: 'idle',
  animTime: 0,
  actionTimer: 0,
  yaw: -0.58,
  targetYaw: -0.58,
  movingSpeed: 0,
  loading: false,
  resting: false,
  idleSec: 0,
  scrollTimer: 0,
  volHideTimer: 0,
};

function setSkin(skin) {
  st.skin = skin === 'orange' ? 'orange' : 'black';
  cat.setSkin(st.skin);
  renderer.setSkinCrease(st.skin);
}

function trigger(anim, duration = 0.9) {
  st.anim = anim;
  st.animTime = 0;
  st.actionTimer = duration;
  st.idleSec = 0;
  st.resting = anim === 'sleep';
}

const host = window.chrome?.webview;
if (host) {
  host.addEventListener('message', (ev) => {
    const m = ev.data || {};
    switch (m.type) {
      case 'skin':
        setSkin(m.skin);
        break;
      case 'muted':
        catAudio.setMuted(m.muted);
        break;
      case 'volume':
        catAudio.setVolume(m.volume);
        volFill.style.height = `${Math.round(m.volume * 100)}%`;
        if (m.showHud) {
          volEl.classList.add('visible');
          st.volHideTimer = 1.6;
          trigger('meow', 1.35);
          catAudio.playMeow();
        }
        break;
      case 'motion':
        st.movingSpeed = m.speed || 0;
        if (st.movingSpeed > 12) {
          st.idleSec = 0;
          st.targetYaw = Math.atan2(m.dx, m.dy * 0.6 + 0.01);
          if (st.resting) {
            st.resting = false;
            trigger('wake_up', 0.52);
          }
        }
        break;
      case 'click':
        if (m.button === 'left') { trigger('left_paw', 0.68); catAudio.playPawTap(1.0); }
        else if (m.button === 'right') { trigger('right_paw', 0.68); catAudio.playPawTap(1.08); }
        else if (m.button === 'middle') { trigger('both_paws', 0.78); catAudio.playPawTap(0.75); }
        break;
      case 'wheel':
        st.scrollTimer = 0.65;
        st.anim = 'roll';
        st.animTime += (m.delta || 120) * 0.002;
        st.idleSec = 0;
        break;
      case 'shakeGentle':
        trigger('purr_turn', 1.8);
        catAudio.playPurr();
        break;
      case 'shakeHard':
        trigger('spin_fall', 2.1);
        catAudio.playBoing();
        break;
      case 'loading':
        st.loading = !!m.active;
        break;
    }
  });
}

let last = performance.now();
let smoothedDt = 0.008;
let hadFx = true;
function hasAnyFx(fx) {
  return fx.meow > 0.1 || fx.zzz > 0.1 || fx.purr > 0.1 || fx.hearts > 0.1 || fx.loading > 0.1 || fx.stars > 0.1 || fx.dustLeft > 0.05 || fx.dustRight > 0.05;
}
function loop(now) {
  const rawDt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000));
  last = now;
  smoothedDt += (rawDt - smoothedDt) * 0.35;
  const dt = smoothedDt;

  if (st.volHideTimer > 0) {
    st.volHideTimer -= dt;
    if (st.volHideTimer <= 0) volEl.classList.remove('visible');
  }

  if (st.scrollTimer > 0) {
    st.scrollTimer -= dt;
    st.anim = 'roll';
  } else if (st.actionTimer > 0) {
    st.actionTimer -= dt;
    const a = ANIM_BY_ID[st.anim] || ANIM_BY_ID.idle;
    st.animTime += dt * (a.fps / a.frames);
    if (st.actionTimer <= 0 && !st.resting) st.anim = 'idle';
  } else if (st.loading) {
    st.anim = 'loading';
    st.animTime += dt * 0.65;
  } else if (st.movingSpeed > 18) {
    st.anim = st.movingSpeed > 420 ? 'run' : 'walk';
    const a = ANIM_BY_ID[st.anim];
    st.animTime += dt * (a.fps / a.frames) * Math.min(1.8, Math.max(0.85, st.movingSpeed / 260));
    st.movingSpeed *= Math.pow(0.08, dt);
  } else {
    st.movingSpeed *= Math.pow(0.05, dt);
    st.idleSec += dt;
    if (st.idleSec > 8) { st.anim = 'sleep'; st.resting = true; st.animTime += dt * 0.35; }
    else if (st.idleSec > 4.5) { st.anim = 'sit'; st.animTime += dt * 0.5; }
    else { st.anim = 'idle'; st.animTime += dt * 0.45; }
  }

  const diff = Math.atan2(Math.sin(st.targetYaw - st.yaw), Math.cos(st.targetYaw - st.yaw));
  st.yaw += diff * (1 - Math.exp(-16 * dt));

  cat.root.rotation.y = st.yaw;
  const u = ((st.animTime % 1) + 1) % 1;
  const fx = blender.apply(st.anim, u, dt);
  renderer.render();

  const fxOn = hasAnyFx(fx);
  if (fxOn || hadFx) {
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.clearRect(0, 0, size, size);
    if (fxOn) {
      const anchor = cat.getHeadAnchor2D(renderer.camera, size, size, [0, 0.46, 0]);
      drawCatEffects2D(fxCtx, fx, size, size, anchor.x, anchor.y, 1.0, st.skin);
    }
    hadFx = fxOn;
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

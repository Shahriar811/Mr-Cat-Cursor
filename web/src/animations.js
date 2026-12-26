/**
 * All 16 skeletal keyframe animations matching the exact names, feel, and frame counts
 * from the Cat cursor reference video.
 */

export const ANIMATIONS = [
  { id: 'idle', name: 'Idle', frames: 32, fps: 16, loop: true },
  { id: 'walk', name: 'Walk', frames: 16, fps: 16, loop: true },
  { id: 'run', name: 'Run', frames: 16, fps: 22, loop: true },
  { id: 'sit', name: 'Sit', frames: 24, fps: 14, loop: true },
  { id: 'loading', name: 'Loading', frames: 24, fps: 16, loop: true },
  { id: 'lie_down', name: 'Lie down', frames: 20, fps: 14, loop: false },
  { id: 'sleep', name: 'Sleep', frames: 32, fps: 12, loop: true },
  { id: 'wake_up', name: 'Wake up', frames: 16, fps: 14, loop: false },
  { id: 'left_paw', name: 'Left paw', frames: 16, fps: 20, loop: true },
  { id: 'right_paw', name: 'Right paw', frames: 16, fps: 20, loop: true },
  { id: 'both_paws', name: 'Both paws', frames: 16, fps: 18, loop: true },
  { id: 'spin_fall', name: 'Spin and fall', frames: 28, fps: 18, loop: true },
  { id: 'purr_turn', name: 'Purr and turn', frames: 40, fps: 16, loop: true },
  { id: 'stretch', name: 'Stretch', frames: 24, fps: 14, loop: true },
  { id: 'meow', name: 'Meow', frames: 28, fps: 16, loop: true },
  { id: 'roll', name: 'Roll', frames: 16, fps: 18, loop: true },
];

export const ANIM_BY_ID = Object.fromEntries(ANIMATIONS.map((a) => [a.id, a]));

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (t) => t * t * (3 - 2 * t);

function setTailCurve(tail, baseX, baseY, baseZ, curlX, swayY = 0, swayZ = 0, phase = 0) {
  const n = tail.length;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const wave = Math.sin(phase - f * 2.2);
    tail[i].rotation.x = i === 0 ? baseX : curlX * (0.65 + f * 0.55);
    tail[i].rotation.y = (i === 0 ? baseY : 0) + swayY * wave * (0.4 + f);
    tail[i].rotation.z = (i === 0 ? baseZ : swayZ * (0.5 + f * 0.9)) + swayZ * wave * 0.3;
  }
}

export function applyAnimationPose(rig, animId, uRaw) {
  const u = clamp01(uRaw);
  const ph = u * TAU;
  rig.resetPose();
  const b = rig.bones;
  const fx = {
    meow: 0,
    zzz: 0,
    purr: 0,
    hearts: 0,
    loading: 0,
    stars: 0,
    dustLeft: 0,
    dustRight: 0,
    phase: u,
  };

  switch (animId) {
    case 'idle': {
      const breath = Math.sin(ph);
      b.hips.position.y = 0.555 + breath * 0.015;
      b.spine.rotation.x = breath * 0.025;
      b.head.rotation.x = -breath * 0.03 + Math.sin(ph * 0.5) * 0.02;
      b.head.rotation.y = Math.sin(ph) * 0.08;
      b.earL.rotation.z = -0.22 - Math.max(0, Math.sin(ph * 2)) * 0.05;
      b.earR.rotation.z = 0.22 + Math.max(0, Math.cos(ph * 2)) * 0.05;
      setTailCurve(b.tailSegments, -0.35, 0, 0, -0.045, 0, 0.12, ph);
      if (u > 0.78 && u < 0.89) rig.setEyeState('sleep');
      break;
    }

    case 'walk': {
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const bounce = Math.abs(Math.sin(ph));
      b.hips.position.y = 0.54 + bounce * 0.045;
      b.hips.rotation.y = s * 0.06;
      b.spine.rotation.x = 0.04;
      b.chest.rotation.z = -s * 0.04;
      b.head.rotation.x = -0.05 + bounce * 0.04;
      b.head.rotation.z = s * 0.035;

      const stride = 0.52;
      b.frontLegL.hip.rotation.x = s * stride;
      b.frontLegL.knee.rotation.x = Math.max(0, -c) * 0.48;
      b.backLegR.hip.rotation.x = s * stride * 0.92;
      b.backLegR.knee.rotation.x = Math.max(0, -c) * 0.35;

      b.frontLegR.hip.rotation.x = -s * stride;
      b.frontLegR.knee.rotation.x = Math.max(0, c) * 0.48;
      b.backLegL.hip.rotation.x = -s * stride * 0.92;
      b.backLegL.knee.rotation.x = Math.max(0, c) * 0.35;

      setTailCurve(b.tailSegments, -0.32, 0, 0, -0.035, 0, 0.12, ph);
      break;
    }

    case 'run': {
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const air = Math.max(0, s);
      b.hips.position.y = 0.56 + Math.abs(s) * 0.14;
      b.hips.rotation.x = c * 0.28;
      b.spine.rotation.x = -c * 0.20 + 0.08;
      b.head.rotation.x = -0.18 - air * 0.08;
      b.earL.rotation.x = -0.28;
      b.earR.rotation.x = -0.28;

      const fSwing = s * 0.85;
      const bSwing = -s * 0.92;
      b.frontLegL.hip.rotation.x = fSwing - 0.18;
      b.frontLegR.hip.rotation.x = fSwing + 0.08;
      b.frontLegL.knee.rotation.x = Math.max(0, c) * 0.5;
      b.frontLegR.knee.rotation.x = Math.max(0, c) * 0.5;

      b.backLegL.hip.rotation.x = bSwing + 0.22;
      b.backLegR.hip.rotation.x = bSwing - 0.06;
      b.backLegL.knee.rotation.x = Math.max(0, -c) * 0.45;
      b.backLegR.knee.rotation.x = Math.max(0, -c) * 0.45;

      setTailCurve(b.tailSegments, -1.05, 0, 0, -0.02, 0, 0.1, ph);
      break;
    }

    case 'sit':
    case 'loading': {
      const breath = Math.sin(ph);
      b.hips.position.set(0, 0.40, -0.14);
      b.hips.rotation.x = -0.64;
      b.spine.rotation.x = -0.22 + breath * 0.02;
      b.chest.rotation.x = -0.04;
      b.neck.rotation.x = 0.38;
      b.head.rotation.x = 0.50 - breath * 0.02;
      b.head.rotation.y = Math.sin(ph * 0.5) * 0.06;

      b.frontLegL.hip.rotation.x = 0.88;
      b.frontLegR.hip.rotation.x = 0.88;
      b.frontLegL.knee.rotation.x = -0.04;
      b.frontLegR.knee.rotation.x = -0.04;

      b.backLegL.hip.rotation.set(-0.35, 0.15, -0.22);
      b.backLegR.hip.rotation.set(-0.35, -0.15, 0.22);
      b.backLegL.knee.rotation.x = 0.88;
      b.backLegR.knee.rotation.x = 0.88;

      b.tailSegments[0].rotation.set(-0.88, -0.85, 0.25);
      b.tailSegments[1].rotation.set(0.0, -0.28, 0.05);
      for (let i = 2; i < b.tailSegments.length; i++) {
        b.tailSegments[i].rotation.set(0.0, 0.12, Math.sin(ph + i * 0.3) * 0.015);
      }

      if (animId === 'loading') {
        fx.loading = 1;
        b.head.rotation.z = Math.sin(ph) * 0.04;
        rig.setEyeState('open');
      } else if (u > 0.72 && u < 0.85) {
        rig.setEyeState('sleep');
      }
      break;
    }

    case 'lie_down': {
      const t = smooth(clamp01(u * 1.15));
      b.hips.position.y = lerp(0.55, 0.23, t);
      b.hips.position.z = lerp(-0.12, -0.10, t);
      b.hips.rotation.x = lerp(0, 0.08, t);
      b.spine.rotation.x = lerp(0, -0.06, t);
      b.head.position.y = lerp(0.26, 0.16, t);
      b.head.rotation.x = lerp(0, 0.06, t);
      b.head.rotation.z = lerp(0, -0.1, t);

      b.frontLegL.hip.rotation.x = lerp(0, -1.35, t);
      b.frontLegR.hip.rotation.x = lerp(0, -1.35, t);
      b.frontLegL.knee.rotation.x = lerp(0, 0.22, t);
      b.frontLegR.knee.rotation.x = lerp(0, 0.22, t);

      b.backLegL.hip.rotation.x = lerp(0, -1.18, t);
      b.backLegR.hip.rotation.x = lerp(0, -1.18, t);
      b.backLegL.knee.rotation.x = lerp(0, 0.6, t);
      b.backLegR.knee.rotation.x = lerp(0, 0.6, t);

      setTailCurve(b.tailSegments, lerp(-0.3, -1.35, t), 0, 0, lerp(0.04, 0.02, t), 0, lerp(0.1, 0.18, t), ph);
      if (t > 0.6) rig.setEyeState('sleep');
      break;
    }

    case 'sleep': {
      const breath = Math.sin(ph);
      rig.bodyRoot.rotation.y = 0.25;
      b.hips.position.set(0, 0.34 + breath * 0.014, -0.06);
      b.hips.rotation.set(0.05, 0.15, 0.04);
      b.spine.rotation.y = 0.18;
      b.spine.rotation.x = -0.04;
      b.chest.scale.set(1 + breath * 0.02, 1 + breath * 0.035, 1);
      b.head.position.set(0.06, 0.16, 0.18);
      b.head.rotation.set(0.10, -0.22, -0.14 + breath * 0.02);

      b.frontLegL.hip.rotation.set(-1.38, 0.15, 0.1);
      b.frontLegR.hip.rotation.set(-1.32, -0.18, -0.1);
      b.frontLegL.knee.rotation.x = 0.35;
      b.frontLegR.knee.rotation.x = 0.4;
      b.backLegL.hip.rotation.set(-1.22, 0.1, -0.15);
      b.backLegR.hip.rotation.set(-1.22, -0.1, 0.15);
      b.backLegL.knee.rotation.x = 0.55;
      b.backLegR.knee.rotation.x = 0.55;

      b.tailSegments[0].rotation.set(-1.32, -0.65, 0.2);
      for (let i = 1; i < b.tailSegments.length; i++) {
        b.tailSegments[i].rotation.set(0.02, -0.22, 0.02);
      }
      rig.setEyeState('sleep');
      fx.zzz = 1;
      break;
    }

    case 'wake_up': {
      if (u < 0.32) {
        const t = smooth(u / 0.32);
        b.hips.position.y = lerp(0.22, 0.44, t);
        b.head.position.y = lerp(0.14, 0.24, t);
        b.frontLegL.hip.rotation.x = lerp(-1.35, -0.78, t);
        b.frontLegR.hip.rotation.x = lerp(-1.35, -0.78, t);
        b.backLegL.hip.rotation.x = lerp(-1.15, -0.35, t);
        b.backLegR.hip.rotation.x = lerp(-1.15, -0.35, t);
        setTailCurve(b.tailSegments, lerp(-1.2, -0.2, t), 0, 0, 0.05, 0, 0.04, ph);
        rig.setEyeState(t > 0.35 ? 'open' : 'sleep');
      } else if (u < 0.72) {
        const t = Math.sin(((u - 0.32) / 0.4) * Math.PI);
        b.hips.position.y = lerp(0.46, 0.62, t);
        b.hips.rotation.x = lerp(0, 0.42, t);
        b.spine.rotation.x = lerp(0, 0.16, t);
        b.head.rotation.x = lerp(0, -0.45, t);
        b.frontLegL.hip.rotation.x = lerp(0, -1.12, t);
        b.frontLegR.hip.rotation.x = lerp(0, -1.12, t);
        setTailCurve(b.tailSegments, -0.1, 0, 0, 0.03, 0, 0.06, ph);
      } else {
        const t = smooth((u - 0.72) / 0.28);
        b.hips.position.y = lerp(0.48, 0.555, t);
        setTailCurve(b.tailSegments, -0.28, 0, 0, 0.05, 0, 0.08, ph);
      }
      break;
    }

    case 'left_paw':
    case 'right_paw': {
      const isLeft = animId === 'left_paw';
      const activeLeg = isLeft ? b.frontLegL : b.frontLegR;
      const side = isLeft ? 1 : -1;

      let raise = 0;
      if (u < 0.36) raise = smooth(u / 0.36);
      else if (u < 0.56) raise = 1 - smooth((u - 0.36) / 0.2) * 1.45;
      else raise = lerp(-0.45, 0, smooth((u - 0.56) / 0.44));

      b.hips.position.y = 0.54 + Math.max(0, raise) * 0.03;
      b.chest.rotation.x = -raise * 0.22;
      b.chest.rotation.y = side * raise * 0.16;
      b.head.rotation.x = -0.08 + raise * 0.08;
      b.head.rotation.y = -side * 0.14;

      activeLeg.hip.rotation.x = -raise * 1.38 - 0.22;
      activeLeg.hip.rotation.z = side * Math.max(0, raise) * 0.26;
      activeLeg.knee.rotation.x = Math.max(0, raise) * 0.35;

      const supportLeg = isLeft ? b.frontLegR : b.frontLegL;
      supportLeg.hip.rotation.x = 0.08;

      setTailCurve(b.tailSegments, -0.34, 0, 0, -0.04, 0, 0.10, ph);
      if (u > 0.46 && u < 0.85) {
        const dp = 1 - (u - 0.46) / 0.39;
        if (isLeft) fx.dustLeft = dp;
        else fx.dustRight = dp;
      }
      break;
    }

    case 'both_paws': {
      let lift = 0;
      if (u < 0.38) lift = smooth(u / 0.38);
      else if (u < 0.58) lift = lerp(1, -0.2, smooth((u - 0.38) / 0.2));
      else lift = lerp(-0.2, 0, smooth((u - 0.58) / 0.42));

      b.hips.position.y = 0.54 + Math.max(0, lift) * 0.10;
      b.hips.rotation.x = -Math.max(0, lift) * 0.48 + Math.max(0, -lift) * 0.25;
      b.head.rotation.x = Math.max(0, lift) * 0.28;
      b.frontLegL.hip.rotation.set(-lift * 1.25 - 0.15, 0, 0.22 * Math.max(0, lift));
      b.frontLegR.hip.rotation.set(-lift * 1.25 - 0.15, 0, -0.22 * Math.max(0, lift));
      b.backLegL.hip.rotation.x = Math.max(0, lift) * 0.48;
      b.backLegR.hip.rotation.x = Math.max(0, lift) * 0.48;
      setTailCurve(b.tailSegments, -0.38 + lift * 0.15, 0, 0, -0.035, 0, 0.12, ph);
      if (lift > 0.4) rig.setEyeState('wide');
      if (u > 0.50 && u < 0.88) {
        const dp = 1 - (u - 0.50) / 0.38;
        fx.dustLeft = dp;
        fx.dustRight = dp;
      }
      break;
    }

    case 'spin_fall': {
      if (u < 0.42) {
        const t = u / 0.42;
        rig.bodyRoot.rotation.y = t * TAU * 1.5;
        b.hips.position.y = 0.56 + Math.sin(t * Math.PI) * 0.24;
        b.frontLegL.hip.rotation.x = -0.8;
        b.frontLegR.hip.rotation.x = -0.8;
        setTailCurve(b.tailSegments, -0.9, 0, 0, 0.08, 0, 0.25, ph * 2);
        rig.setEyeState('wide');
        fx.stars = t * 0.6;
      } else {
        const t = smooth(clamp01((u - 0.42) / 0.18));
        rig.bodyRoot.rotation.y = 0;
        rig.bodyRoot.rotation.z = lerp(0, Math.PI * 0.96, t);
        rig.bodyRoot.position.y = lerp(0, 1.05, t);
        b.hips.position.y = lerp(0.56, 0.52, t) + Math.abs(Math.sin(ph * 4)) * 0.03;
        b.hips.rotation.x = lerp(0, -0.15, t);
        b.head.rotation.x = -0.35;
        const k = Math.sin(ph * 6) * 0.35;
        b.frontLegL.hip.rotation.x = -0.65 + k;
        b.frontLegR.hip.rotation.x = -0.55 - k;
        b.backLegL.hip.rotation.x = 0.35 - k;
        b.backLegR.hip.rotation.x = 0.45 + k;
        setTailCurve(b.tailSegments, -0.85, 0, 0, -0.05, 0, 0.25, ph * 3);
        rig.setEyeState('sleep');
        fx.stars = 1;
      }
      break;
    }

    case 'purr_turn': {
      rig.setEyeState('happy');
      rig.bodyRoot.rotation.y = Math.sin(ph * 0.5) * 0.25 + (u > 0.15 && u < 0.85 ? smooth((u - 0.15) / 0.7) * TAU : 0);
      const vib = Math.sin(ph * 8) * 0.014;
      b.hips.position.set(vib, 0.52 + Math.abs(Math.sin(ph * 2)) * 0.03, -0.12);
      b.spine.rotation.x = 0.06;
      b.head.rotation.x = -0.12;
      b.head.rotation.z = Math.sin(ph * 2) * 0.12;
      b.frontLegL.hip.rotation.x = Math.sin(ph * 2) * 0.14;
      b.frontLegR.hip.rotation.x = -Math.sin(ph * 2) * 0.14;
      setTailCurve(b.tailSegments, -0.28, 0, 0, -0.04, 0.14, 0.16, ph * 2);
      fx.purr = 1;
      fx.hearts = 1;
      break;
    }

    case 'stretch': {
      const s = 0.72 + Math.sin(ph) * 0.28;
      b.hips.position.set(0, 0.62 * s + 0.52 * (1 - s), -0.18);
      b.hips.rotation.x = 0.48 * s;
      b.spine.rotation.x = 0.18 * s;
      b.chest.rotation.x = -0.12 * s;
      b.head.rotation.x = -0.56 * s;
      b.frontLegL.hip.rotation.x = -1.28 * s;
      b.frontLegR.hip.rotation.x = -1.28 * s;
      b.frontLegL.knee.rotation.x = 0.12;
      b.frontLegR.knee.rotation.x = 0.12;
      b.backLegL.hip.rotation.x = -0.35 * s;
      b.backLegR.hip.rotation.x = -0.35 * s;
      setTailCurve(b.tailSegments, -0.45, 0, 0, 0.015, 0, 0.05, ph);
      if (s > 0.88) rig.setEyeState('happy');
      break;
    }

    case 'meow': {
      const m = u < 0.22 ? smooth(u / 0.22) : u < 0.78 ? 1 : 1 - smooth((u - 0.78) / 0.22);
      b.hips.position.y = 0.55 + m * 0.025;
      b.spine.rotation.x = -m * 0.1;
      b.head.rotation.x = -m * 0.34;
      b.head.rotation.z = Math.sin(ph) * 0.05;
      b.earL.rotation.z = -0.22 - m * 0.08;
      b.earR.rotation.z = 0.22 + m * 0.08;
      rig.mouthGroup.visible = m > 0.2;
      rig.mouthGroup.scale.setScalar(0.55 + m * 0.65);
      rig.setEyeState(m > 0.32 ? 'happy' : 'open');
      setTailCurve(b.tailSegments, -0.32, 0, 0, -0.04, 0, 0.12, ph * 1.5);
      fx.meow = m;
      break;
    }

    case 'roll': {
      rig.bodyRoot.visible = false;
      rig.rollBall.visible = true;
      rig.rollBall.position.y = 0.56 + Math.abs(Math.sin(ph)) * 0.05;
      rig.rollBall.rotation.x = Math.sin(ph) * 0.42;
      rig.rollBall.rotation.z = ph;
      break;
    }

    default:
      break;
  }

  return fx;
}

export function drawCatEffects2D(ctx, fx, width, height, anchorX, anchorY, scale = 1, skin = 'black') {
  ctx.save();
  const s = scale;

  // 1. MEOW! comic thought bubble
  if (fx.meow > 0.1) {
    ctx.save();
    const pop = Math.min(1, fx.meow * 1.3);
    const bx = anchorX - 18 * s;
    const by = Math.max(24 * s, anchorY - 46 * s);
    ctx.translate(bx, by);
    ctx.scale(pop, pop);
    ctx.globalAlpha = Math.min(1, fx.meow * 1.2);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = Math.max(1.4, 2.2 * s);
    ctx.beginPath();
    ctx.arc(10 * s, 26 * s, 3.8 * s, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(4 * s, 17 * s, 5.2 * s, 0, TAU);
    ctx.fill();
    ctx.stroke();

    const bw = 68 * s;
    const bh = 28 * s;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#111113';
    ctx.font = `800 ${Math.round(13.5 * s)}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MEOW!', 0, 1 * s);
    ctx.restore();
  }

  // 2. Sleep Zzz
  if (fx.zzz > 0.1) {
    ctx.save();
    ctx.fillStyle = skin === 'orange' ? '#3d210f' : '#18181c';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const p = (fx.phase + i / 3) % 1;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.92;
      const zx = anchorX + (20 + p * 18) * s;
      const zy = anchorY + (14 - p * 42) * s;
      const fz = Math.max(8, Math.round((10 + p * 10) * s));
      ctx.font = `800 ${fz}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillText('Z', zx, zy);
    }
    ctx.restore();
  }

  // 3. Purr vibration arcs (( ))
  if (fx.purr > 0.1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(85, 85, 90, 0.55)';
    ctx.lineWidth = Math.max(1.4, 2.4 * s);
    ctx.lineCap = 'round';
    const cy = height * 0.55;
    const wob = Math.sin(fx.phase * TAU * 6) * 2.5 * s;
    for (const side of [-1, 1]) {
      for (let r = 0; r < 2; r++) {
        const x = width * 0.5 + side * (50 + r * 9) * s + side * wob;
        ctx.beginPath();
        ctx.arc(x - side * 12 * s, cy, (22 + r * 6) * s, side > 0 ? -0.45 : Math.PI - 0.45, side > 0 ? 0.45 : Math.PI + 0.45);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 4. Floating Golden Hearts
  if (fx.hearts > 0.1) {
    const drawHeart = (x, y, sz, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sz, sz);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#e8b337';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.bezierCurveTo(-12, -2, -14, -14, -6, -15);
      ctx.bezierCurveTo(-1, -15, 0, -10, 0, -8);
      ctx.bezierCurveTo(0, -10, 1, -15, 6, -15);
      ctx.bezierCurveTo(14, -14, 12, -2, 0, 6);
      ctx.fill();
      ctx.restore();
    };
    const p1 = fx.phase;
    const p2 = (fx.phase + 0.45) % 1;
    drawHeart(anchorX - 36 * s, anchorY - 10 * s - p1 * 30 * s, 0.9 * s, Math.sin(p1 * Math.PI));
    drawHeart(anchorX + 34 * s, anchorY - 6 * s - p2 * 24 * s, 0.68 * s, Math.sin(p2 * Math.PI));
  }

  // 5. Spinning golden loading ring on forehead
  if (fx.loading > 0.1) {
    ctx.save();
    const lx = anchorX;
    const ly = anchorY + 26 * s;
    const r = Math.max(4.5, 9.0 * s);
    ctx.strokeStyle = 'rgba(242, 194, 63, 0.34)';
    ctx.lineWidth = Math.max(1.8, 2.8 * s);
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = '#f2c23f';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(lx, ly, r, fx.phase * TAU * 2, fx.phase * TAU * 2 + Math.PI * 1.15);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Dizzy golden stars
  if (fx.stars > 0.1) {
    ctx.save();
    ctx.fillStyle = '#e8b337';
    for (let i = 0; i < 4; i++) {
      const ang = fx.phase * TAU * 2 + i * (TAU / 4);
      const sx = width * 0.5 + Math.cos(ang) * 36 * s;
      const sy = height * 0.30 + Math.sin(ang) * 14 * s;
      const sz = (5 + (i % 2) * 2.5) * s;
      ctx.globalAlpha = fx.stars;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sz);
      ctx.quadraticCurveTo(sx, sy, sx + sz, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + sz);
      ctx.quadraticCurveTo(sx, sy, sx - sz, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - sz);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Cute paw-impact dust ticks
  const drawDust = (dx, dy, amount) => {
    if (amount <= 0.05) return;
    ctx.save();
    ctx.strokeStyle = `rgba(90, 90, 95, ${amount * 0.65})`;
    ctx.lineWidth = Math.max(1.2, 2.0 * s);
    ctx.lineCap = 'round';
    const spread = (1 - amount) * 14 * s;
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * 0.8 + i * 0.45;
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(a) * (10 * s + spread), dy + Math.sin(a) * (4 * s + spread * 0.4));
      ctx.lineTo(dx + Math.cos(a) * (16 * s + spread), dy + Math.sin(a) * (8 * s + spread * 0.5));
      ctx.stroke();
    }
    ctx.restore();
  };
  drawDust(width * 0.44, height * 0.72, fx.dustLeft);
  drawDust(width * 0.56, height * 0.72, fx.dustRight);

  ctx.restore();
}

export function createPoseBlender(rig) {
  const b = rig.bones;
  const targets = [
    rig.bodyRoot,
    b.hips,
    b.spine,
    b.chest,
    b.neck,
    b.head,
    b.earL,
    b.earR,
    b.frontLegL.hip, b.frontLegL.knee, b.frontLegL.ankle,
    b.frontLegR.hip, b.frontLegR.knee, b.frontLegR.ankle,
    b.backLegL.hip, b.backLegL.knee, b.backLegL.ankle,
    b.backLegR.hip, b.backLegR.knee, b.backLegR.ankle,
    ...b.tailSegments,
  ];
  const prev = targets.map((o) => ({
    px: o.position.x, py: o.position.y, pz: o.position.z,
    rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z,
    sx: o.scale.x, sy: o.scale.y, sz: o.scale.z,
  }));
  let initialized = false;
  let lastAnim = null;

  const lerpAngle = (a, c, t) => {
    const d = Math.atan2(Math.sin(c - a), Math.cos(c - a));
    return a + d * t;
  };

  return {
    apply(animId, u, dt, instant = false) {
      const fx = applyAnimationPose(rig, animId, u);
      const isRoll = animId === 'roll' || lastAnim === 'roll';
      if (!initialized || instant || isRoll) {
        for (let i = 0; i < targets.length; i++) {
          const o = targets[i];
          const p = prev[i];
          p.px = o.position.x; p.py = o.position.y; p.pz = o.position.z;
          p.rx = o.rotation.x; p.ry = o.rotation.y; p.rz = o.rotation.z;
          p.sx = o.scale.x; p.sy = o.scale.y; p.sz = o.scale.z;
        }
        initialized = true;
        lastAnim = animId;
        return fx;
      }

      // Exponential smoothing independent of frame rate (silky at 60Hz, 120Hz, 144Hz!)
      const k = 1 - Math.exp(-16.0 * Math.max(0.001, Math.min(0.05, dt)));
      for (let i = 0; i < targets.length; i++) {
        const o = targets[i];
        const p = prev[i];
        p.px = lerp(p.px, o.position.x, k);
        p.py = lerp(p.py, o.position.y, k);
        p.pz = lerp(p.pz, o.position.z, k);
        p.rx = lerpAngle(p.rx, o.rotation.x, k);
        p.ry = lerpAngle(p.ry, o.rotation.y, k);
        p.rz = lerpAngle(p.rz, o.rotation.z, k);
        p.sx = lerp(p.sx, o.scale.x, k);
        p.sy = lerp(p.sy, o.scale.y, k);
        p.sz = lerp(p.sz, o.scale.z, k);

        o.position.set(p.px, p.py, p.pz);
        o.rotation.set(p.rx, p.ry, p.rz);
        o.scale.set(p.sx, p.sy, p.sz);
      }
      lastAnim = animId;
      return fx;
    },
  };
}

export function drawBonesOverlay(ctx, boneLinks) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const sorted = [...boneLinks].sort((x, y) => (y.a.z + y.b.z) - (x.a.z + x.b.z));

  for (const lnk of sorted) {
    ctx.strokeStyle = lnk.color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(lnk.a.x, lnk.a.y);
    ctx.lineTo(lnk.b.x, lnk.b.y);
    ctx.stroke();
  }

  const drawn = new Set();
  for (const lnk of sorted) {
    for (const p of [lnk.a, lnk.b]) {
      const key = `${Math.round(p.x)}:${Math.round(p.y)}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = lnk.color;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.0, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

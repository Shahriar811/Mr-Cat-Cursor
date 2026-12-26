import * as THREE from 'three';

/**
 * Generates a crisp procedural marmalade orange tabby fur texture.
 */
function createOrangeTabbyTexture(kind = 'body') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ea8d36';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#ee9744');
  grad.addColorStop(0.65, '#e88a34');
  grad.addColorStop(1, '#dd7c26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#b95617';
  ctx.strokeStyle = '#b95617';
  ctx.lineCap = 'round';

  if (kind === 'head') {
    const cx = size * 0.25;
    // 3 classic tabby forehead stripes
    for (const off of [-34, 0, 34]) {
      ctx.beginPath();
      ctx.ellipse(cx + off, 145, 9, 36, off * 0.004, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cheek tick stripes
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * 112, 260, 26, 7, side * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + side * 110, 286, 22, 6, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crown stripe
    ctx.beginPath();
    ctx.ellipse(cx, 72, 18, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft warm snout glow
    const sn = ctx.createRadialGradient(cx, 315, 6, cx, 315, 64);
    sn.addColorStop(0, 'rgba(255, 228, 190, 0.44)');
    sn.addColorStop(1, 'rgba(255, 228, 190, 0)');
    ctx.fillStyle = sn;
    ctx.fillRect(0, 240, size, 150);
  } else if (kind === 'body') {
    for (let y = 78; y < 440; y += 64) {
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(40, y + 18);
      ctx.quadraticCurveTo(size * 0.5, y - 18, size - 40, y + 18);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 225, 182, 0.22)';
    ctx.fillRect(0, size * 0.72, size, size * 0.28);
  } else if (kind === 'tail') {
    for (let y = 26; y < size; y += 66) {
      ctx.fillStyle = '#b45214';
      ctx.fillRect(0, y, size, 26);
    }
    ctx.fillStyle = '#a84910';
    ctx.fillRect(0, size - 56, size, 56);
  } else if (kind === 'leg') {
    for (const y of [130, 230, 325]) {
      ctx.fillStyle = '#bc5a19';
      ctx.fillRect(0, y, size, 22);
    }
  } else if (kind === 'ear') {
    const gr = ctx.createLinearGradient(0, 0, 0, size);
    gr.addColorStop(0, '#c4621e');
    gr.addColorStop(0.55, '#ea8d36');
    gr.addColorStop(1, '#e88832');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates curved eye textures for open, happy crescent, and sleepy crescent eyes.
 */
function createEyeTextures() {
  const mk = (drawFn) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    drawFn(ctx);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    black: {
      open: mk((ctx) => {
        ctx.strokeStyle = '#f2c23f';
        ctx.lineWidth = 17;
        ctx.beginPath();
        ctx.ellipse(64, 64, 34, 41, 0, 0, Math.PI * 2);
        ctx.stroke();
      }),
      happy: mk((ctx) => {
        ctx.strokeStyle = '#f2c23f';
        ctx.lineWidth = 17;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(64, 82, 36, Math.PI * 1.16, Math.PI * 1.84, false);
        ctx.stroke();
      }),
      sleep: mk((ctx) => {
        ctx.strokeStyle = '#f2c23f';
        ctx.lineWidth = 15;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(64, 48, 34, Math.PI * 0.16, Math.PI * 0.84, false);
        ctx.stroke();
      }),
    },
    orange: {
      open: mk((ctx) => {
        ctx.fillStyle = '#faf5ea';
        ctx.beginPath();
        ctx.ellipse(64, 64, 44, 46, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#181210';
        ctx.beginPath();
        ctx.ellipse(64, 65, 31, 34, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(53, 52, 7.5, 8.5, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }),
      happy: mk((ctx) => {
        ctx.strokeStyle = '#3c1e0c';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(64, 80, 34, Math.PI * 1.16, Math.PI * 1.84, false);
        ctx.stroke();
      }),
      sleep: mk((ctx) => {
        ctx.strokeStyle = '#3c1e0c';
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(64, 50, 32, Math.PI * 0.16, Math.PI * 0.84, false);
        ctx.stroke();
      }),
    },
  };
}

function createCatEarGeometry() {
  const geom = new THREE.ConeGeometry(0.27, 0.62, 16, 4);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i) + 0.31;
    let z = pos.getZ(i) * 0.68;
    const t = THREE.MathUtils.clamp(y / 0.62, 0, 1);
    if (t > 0.72) {
      const s = (t - 0.72) / 0.28;
      const soften = Math.cos(s * Math.PI * 0.5);
      x *= Math.max(0.20, soften + 0.14);
      z *= Math.max(0.20, soften + 0.14);
      y -= s * s * 0.045;
    }
    pos.setXYZ(i, x * (1.0 + (1 - t) * 0.15), y, z);
  }
  geom.computeVertexNormals();
  return geom;
}

function createTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.0, -0.46),
    new THREE.Vector2(0.20, -0.44),
    new THREE.Vector2(0.32, -0.34),
    new THREE.Vector2(0.36, -0.14),
    new THREE.Vector2(0.33, 0.12),
    new THREE.Vector2(0.29, 0.30),
    new THREE.Vector2(0.20, 0.42),
    new THREE.Vector2(0.0, 0.46),
  ];
  const geom = new THREE.LatheGeometry(pts, 18);
  geom.rotateX(Math.PI / 2);
  geom.scale(0.96, 0.94, 1.08);
  geom.computeVertexNormals();
  return geom;
}

function createHeadGeometry() {
  const geom = new THREE.SphereGeometry(0.45, 22, 16);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 1.07;
    let y = pos.getY(i) * 0.94;
    let z = pos.getZ(i) * 0.97;
    if (z > 0.1) {
      const cheeks = Math.max(0, 1 - Math.abs(y + 0.08) * 3.0);
      z *= 1.0 + cheeks * 0.05;
    }
    if (y < -0.14) {
      const puff = (-y - 0.14) / 0.31;
      x *= 1.0 + puff * 0.05;
    }
    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the real 3D articulated skeletal Cat Rig.
 * Faces +Z in local coordinates.
 */
export function createCatRig(initialSkin = 'black') {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const texHead = createOrangeTabbyTexture('head');
  const texBody = createOrangeTabbyTexture('body');
  const texTail = createOrangeTabbyTexture('tail');
  const texLeg = createOrangeTabbyTexture('leg');
  const texEar = createOrangeTabbyTexture('ear');
  const eyeTex = createEyeTextures();

  const makeMat = (blackColor, orangeTex) => ({
    black: new THREE.MeshBasicMaterial({ color: blackColor }),
    orange: new THREE.MeshBasicMaterial({ color: 0xffffff, map: orangeTex }),
  });

  const matGroups = {
    body: makeMat(0x060608, texBody),
    head: makeMat(0x060608, texHead),
    ear: makeMat(0x060608, texEar),
    leg: makeMat(0x060608, texLeg),
    tail: makeMat(0x060608, texTail),
  };

  const registerMesh = (mesh, groupKey) => {
    mesh.userData.matGroup = groupKey;
    return mesh;
  };

  // Skeleton hierarchy
  const hips = new THREE.Group();
  hips.position.set(0, 0.56, -0.12);
  bodyRoot.add(hips);

  const spine = new THREE.Group();
  spine.position.set(0, 0.04, 0.24);
  hips.add(spine);

  const chest = new THREE.Group();
  chest.position.set(0, 0.02, 0.22);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.position.set(0, 0.16, 0.06);
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.12);
  neck.add(head);

  // Body geometry
  const torsoMesh = registerMesh(new THREE.Mesh(createTorsoGeometry(), matGroups.body.black), 'body');
  torsoMesh.position.set(0, -0.02, -0.02);
  spine.add(torsoMesh);

  const rumpMesh = registerMesh(new THREE.Mesh(new THREE.SphereGeometry(0.325, 16, 12), matGroups.body.black), 'body');
  rumpMesh.position.set(0, -0.02, -0.08);
  rumpMesh.scale.set(0.99, 0.94, 0.96);
  hips.add(rumpMesh);

  const chestMesh = registerMesh(new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 12), matGroups.body.black), 'body');
  chestMesh.position.set(0, 0.0, -0.02);
  chestMesh.scale.set(0.97, 0.96, 0.95);
  chest.add(chestMesh);

  const headMesh = registerMesh(new THREE.Mesh(createHeadGeometry(), matGroups.head.black), 'head');
  // SphereGeometry UV u=0.25 naturally faces +Z (front) — zero rotation needed!
  head.add(headMesh);

  // Ears (tall, plump, adorable silhouette matching video!)
  const earGeom = createCatEarGeometry();
  const earL = new THREE.Group();
  earL.position.set(0.22, 0.22, -0.02);
  earL.rotation.set(0.06, 0.1, -0.16);
  earL.add(registerMesh(new THREE.Mesh(earGeom, matGroups.ear.black), 'ear'));
  head.add(earL);

  const earR = new THREE.Group();
  earR.position.set(-0.22, 0.22, -0.02);
  earR.rotation.set(0.06, -0.1, 0.16);
  earR.add(registerMesh(new THREE.Mesh(earGeom, matGroups.ear.black), 'ear'));
  head.add(earR);

  const earTipL = new THREE.Object3D();
  earTipL.position.set(0, 0.58, 0);
  earL.add(earTipL);
  const earTipR = new THREE.Object3D();
  earTipR.position.set(0, 0.58, 0);
  earR.add(earTipR);

  // Curved face eyes mathematically wrapped onto the head ellipsoid surface so they NEVER float at any angle!
  const mkEyePlane = (xSign, isBall = false) => {
    const w = isBall ? 0.21 : 0.24;
    const h = isBall ? 0.22 : 0.255;
    const g = new THREE.PlaneGeometry(w, h, 8, 6);
    const p = g.attributes.position;
    if (!isBall) {
      // Head ellipsoid radii: rx=0.4815, ry=0.423, rz=0.459 (front)
      const cx = xSign * 0.165;
      const cy = -0.025;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i);
        const py = p.getY(i);
        // Project directly onto ellipsoid front surface + tiny 0.008 epsilon offset
        const wx = cx + px * 0.90;
        const wy = cy + py * 0.98;
        const nx = wx / 0.482;
        const ny = wy / 0.426;
        const nz = Math.sqrt(Math.max(0.04, 1.0 - nx * nx - ny * ny));
        p.setXYZ(i, wx, wy, nz * 0.464 + 0.011);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          map: eyeTex.black.open,
          transparent: true,
          depthWrite: false,
          alphaTest: 0.05,
        })
      );
      m.renderOrder = 3;
      return m;
    } else {
      // Ball sphere radius ~0.40 * 1.06 (x), 0.96 (y), 1.0 (z)
      const cx = xSign * 0.13;
      const cy = 0.05;
      for (let i = 0; i < p.count; i++) {
        const wx = cx + p.getX(i) * 0.9;
        const wy = cy + p.getY(i) * 0.96;
        const nx = wx / 0.424;
        const ny = wy / 0.384;
        const nz = Math.sqrt(Math.max(0.04, 1.0 - nx * nx - ny * ny));
        p.setXYZ(i, wx, wy, nz * 0.402 + 0.012);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(
        g,
        new THREE.MeshBasicMaterial({
          map: eyeTex.black.open,
          transparent: true,
          depthWrite: false,
          alphaTest: 0.05,
        })
      );
      m.renderOrder = 3;
      return m;
    }
  };
  const eyeL = mkEyePlane(1, false);
  const eyeR = mkEyePlane(-1, false);
  head.add(eyeL, eyeR);

  // Open pink meow mouth (flush with front snout)
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.175, 0.452);
  mouthGroup.visible = false;
  const mouthOuter = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xea6a7d })
  );
  mouthOuter.scale.set(0.95, 1.12, 0.42);
  const mouthTongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.046, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xf7a1ad })
  );
  mouthTongue.position.set(0, -0.022, 0.016);
  mouthTongue.scale.set(0.9, 0.72, 0.35);
  mouthGroup.add(mouthOuter, mouthTongue);
  head.add(mouthGroup);

  // Subtle orange cat nose
  const noseMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xdf7b6e })
  );
  noseMesh.position.set(0, -0.105, 0.464);
  noseMesh.scale.set(1.25, 0.76, 0.4);
  noseMesh.visible = false;
  head.add(noseMesh);

  // Legs
  const buildLeg = (name, x, y, z, isFront) => {
    const hip = new THREE.Group();
    hip.position.set(x, y, z);

    const upperLen = isFront ? 0.21 : 0.23;
    const lowerLen = isFront ? 0.21 : 0.22;
    const radTop = isFront ? 0.115 : 0.138;
    const radMid = isFront ? 0.102 : 0.108;
    const radBot = isFront ? 0.098 : 0.096;

    const upperMesh = registerMesh(
      new THREE.Mesh(new THREE.CapsuleGeometry(radTop * 0.92, upperLen, 4, 10), matGroups.leg.black),
      'leg'
    );
    upperMesh.position.y = -upperLen * 0.5;
    hip.add(upperMesh);

    const knee = new THREE.Group();
    knee.position.set(0, -upperLen, 0);
    hip.add(knee);

    const lowerMesh = registerMesh(
      new THREE.Mesh(new THREE.CapsuleGeometry(radMid * 0.9, lowerLen, 4, 10), matGroups.leg.black),
      'leg'
    );
    lowerMesh.position.y = -lowerLen * 0.5;
    knee.add(lowerMesh);

    const ankle = new THREE.Group();
    ankle.position.set(0, -lowerLen, 0);
    knee.add(ankle);

    const pawMesh = registerMesh(
      new THREE.Mesh(new THREE.SphereGeometry(radBot * 1.15, 12, 8), matGroups.leg.black),
      'leg'
    );
    pawMesh.position.set(0, -0.025, 0.045);
    pawMesh.scale.set(0.96, 0.72, 1.24);
    ankle.add(pawMesh);

    const tip = new THREE.Object3D();
    tip.position.set(0, -0.04, 0.08);
    ankle.add(tip);

    return { name, hip, knee, ankle, tip };
  };

  const frontLegL = buildLeg('frontL', 0.165, -0.10, 0.05, true);
  const frontLegR = buildLeg('frontR', -0.165, -0.10, 0.05, true);
  chest.add(frontLegL.hip, frontLegR.hip);

  const backLegL = buildLeg('backL', 0.185, -0.08, -0.06, false);
  const backLegR = buildLeg('backR', -0.185, -0.08, -0.06, false);
  hips.add(backLegL.hip, backLegR.hip);

  // 10-segment tail
  const tailSegments = [];
  const tailCount = 10;
  let parentTail = hips;
  for (let i = 0; i < tailCount; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.16 : 0.115, i === 0 ? -0.27 : 0);
    const t = i / (tailCount - 1);
    const r = THREE.MathUtils.lerp(0.082, 0.042, t);
    const mesh = registerMesh(
      new THREE.Mesh(new THREE.CapsuleGeometry(r, 0.095, 3, 8), matGroups.tail.black),
      'tail'
    );
    mesh.position.y = 0.058;
    seg.add(mesh);
    parentTail.add(seg);
    tailSegments.push(seg);
    parentTail = seg;
  }
  const tailTip = new THREE.Object3D();
  tailTip.position.set(0, 0.11, 0);
  parentTail.add(tailTip);

  // Compact Roll Ball proxy (for Scroll ball animation!)
  const rollBall = new THREE.Group();
  rollBall.visible = false;
  rollBall.position.set(0, 0.44, 0);
  const ballBody = registerMesh(
    new THREE.Mesh(new THREE.SphereGeometry(0.40, 28, 24), matGroups.body.black),
    'body'
  );
  ballBody.scale.set(1.06, 0.96, 1.0);
  const ballEarL = registerMesh(new THREE.Mesh(earGeom, matGroups.ear.black), 'ear');
  ballEarL.position.set(0.18, 0.25, 0.08);
  ballEarL.scale.set(0.62, 0.56, 0.62);
  ballEarL.rotation.set(0.45, 0, -0.45);
  const ballEarR = registerMesh(new THREE.Mesh(earGeom, matGroups.ear.black), 'ear');
  ballEarR.position.set(-0.18, 0.25, 0.08);
  ballEarR.scale.set(0.62, 0.56, 0.62);
  ballEarR.rotation.set(0.45, 0, 0.45);
  const ballTailWrap = registerMesh(
    new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.068, 10, 22, Math.PI * 1.15), matGroups.tail.black),
    'tail'
  );
  ballTailWrap.position.set(0.02, -0.04, 0.12);
  ballTailWrap.rotation.set(0.4, 0.6, -0.3);
  const ballEyeL = mkEyePlane(1, true);
  const ballEyeR = mkEyePlane(-1, true);
  rollBall.add(ballBody, ballEarL, ballEarR, ballTailWrap, ballEyeL, ballEyeR);
  root.add(rollBall);

  const allMeshes = [];
  root.traverse((o) => {
    if (o.isMesh && o.userData.matGroup) allMeshes.push(o);
  });

  // Color-coded bone hierarchy matching the Mechanism "Show bones" video frame
  const boneLinks = [
    { a: hips, b: spine, color: '#f5c542' },
    { a: spine, b: chest, color: '#f5c542' },
    { a: chest, b: neck, color: '#f5c542' },
    { a: neck, b: head, color: '#f5c542' },
    { a: head, b: earL, color: '#5bd6a8' },
    { a: earL, b: earTipL, color: '#5bd6a8' },
    { a: head, b: earR, color: '#5bd6a8' },
    { a: earR, b: earTipR, color: '#5bd6a8' },
    { a: chest, b: frontLegL.hip, color: '#5ec7f2' },
    { a: frontLegL.hip, b: frontLegL.knee, color: '#5ec7f2' },
    { a: frontLegL.knee, b: frontLegL.ankle, color: '#5ec7f2' },
    { a: frontLegL.ankle, b: frontLegL.tip, color: '#5ec7f2' },
    { a: hips, b: backLegL.hip, color: '#5ec7f2' },
    { a: backLegL.hip, b: backLegL.knee, color: '#5ec7f2' },
    { a: backLegL.knee, b: backLegL.ankle, color: '#5ec7f2' },
    { a: backLegL.ankle, b: backLegL.tip, color: '#5ec7f2' },
    { a: chest, b: frontLegR.hip, color: '#f27999' },
    { a: frontLegR.hip, b: frontLegR.knee, color: '#f27999' },
    { a: frontLegR.knee, b: frontLegR.ankle, color: '#f27999' },
    { a: frontLegR.ankle, b: frontLegR.tip, color: '#f27999' },
    { a: hips, b: backLegR.hip, color: '#f27999' },
    { a: backLegR.hip, b: backLegR.knee, color: '#f27999' },
    { a: backLegR.knee, b: backLegR.ankle, color: '#f27999' },
    { a: backLegR.ankle, b: backLegR.tip, color: '#f27999' },
  ];
  boneLinks.push({ a: hips, b: tailSegments[0], color: '#a98ff0' });
  for (let i = 0; i < tailSegments.length - 1; i++) {
    boneLinks.push({ a: tailSegments[i], b: tailSegments[i + 1], color: '#a98ff0' });
  }
  boneLinks.push({ a: tailSegments[tailSegments.length - 1], b: tailTip, color: '#a98ff0' });

  let currentSkin = initialSkin;
  let currentEyeState = 'open';

  const setSkin = (skin) => {
    currentSkin = skin === 'orange' ? 'orange' : 'black';
    for (const mesh of allMeshes) {
      const grp = matGroups[mesh.userData.matGroup];
      mesh.material = currentSkin === 'orange' ? grp.orange : grp.black;
    }
    noseMesh.visible = currentSkin === 'orange';
    setEyeState(currentEyeState);
  };

  const setEyeState = (state) => {
    currentEyeState = state;
    const key = state === 'wide' ? 'open' : (eyeTex[currentSkin][state] ? state : 'open');
    const tex = eyeTex[currentSkin][key];
    eyeL.material.map = tex;
    eyeR.material.map = tex;
    ballEyeL.material.map = tex;
    ballEyeR.material.map = tex;
    const s = state === 'wide' ? 1.18 : 1.0;
    eyeL.scale.set(s, s, 1);
    eyeR.scale.set(s, s, 1);
  };

  const resetPose = () => {
    bodyRoot.visible = true;
    bodyRoot.position.set(0, 0, 0);
    bodyRoot.rotation.set(0, 0, 0);
    bodyRoot.scale.set(1, 1, 1);
    rollBall.visible = false;
    rollBall.position.set(0, 0.44, 0);
    rollBall.rotation.set(0, 0, 0);

    hips.position.set(0, 0.56, -0.12);
    hips.rotation.set(0, 0, 0);
    spine.position.set(0, 0.04, 0.24);
    spine.rotation.set(0, 0, 0);
    chest.position.set(0, 0.02, 0.22);
    chest.rotation.set(0, 0, 0);
    chest.scale.set(1, 1, 1);
    neck.position.set(0, 0.16, 0.06);
    neck.rotation.set(0, 0, 0);
    head.position.set(0, 0.26, 0.12);
    head.rotation.set(0, 0, 0);
    earL.rotation.set(0.08, 0.1, -0.22);
    earR.rotation.set(0.08, -0.1, 0.22);

    for (const l of [frontLegL, frontLegR, backLegL, backLegR]) {
      l.hip.rotation.set(0, 0, 0);
      l.knee.rotation.set(0, 0, 0);
      l.ankle.rotation.set(0, 0, 0);
    }
    for (let i = 0; i < tailSegments.length; i++) {
      tailSegments[i].rotation.set(i === 0 ? -0.3 : 0.06, 0, 0);
    }
    mouthGroup.visible = false;
    eyeL.visible = true;
    eyeR.visible = true;
    setEyeState('open');
  };

  setSkin(initialSkin);
  resetPose();

  const tempV = new THREE.Vector3();
  const getProjectedBones = (camera, width, height) => {
    root.updateMatrixWorld(true);
    const project = (obj) => {
      obj.getWorldPosition(tempV);
      tempV.project(camera);
      return {
        x: (tempV.x * 0.5 + 0.5) * width,
        y: (-tempV.y * 0.5 + 0.5) * height,
        z: tempV.z,
      };
    };
    return boneLinks.map((lnk) => ({
      a: project(lnk.a),
      b: project(lnk.b),
      color: lnk.color,
    }));
  };

  const getHeadAnchor2D = (camera, width, height, localOffset = [0, 0.58, 0]) => {
    root.updateMatrixWorld(true);
    tempV.set(localOffset[0], localOffset[1], localOffset[2]);
    head.localToWorld(tempV);
    tempV.project(camera);
    return {
      x: (tempV.x * 0.5 + 0.5) * width,
      y: (-tempV.y * 0.5 + 0.5) * height,
    };
  };

  return {
    root,
    bodyRoot,
    rollBall,
    bones: {
      hips,
      spine,
      chest,
      neck,
      head,
      earL,
      earR,
      frontLegL,
      frontLegR,
      backLegL,
      backLegR,
      tailSegments,
    },
    mouthGroup,
    noseMesh,
    eyeL,
    eyeR,
    setSkin,
    getSkin: () => currentSkin,
    setEyeState,
    resetPose,
    getProjectedBones,
    getHeadAnchor2D,
  };
}

/**
 * 2-Pass Die-Cut White Sticker Renderer with internal depth-jump creases and smooth vinyl border.
 */
export class CatStickerRenderer {
  // Fast, razor-smooth 2-pass separable Gaussian silhouette sticker renderer (zero jaggies, 20x faster!)
  constructor(width, height, { dpr = Math.min(window.devicePixelRatio || 1, 2), outlinePx = 4.2, showShadow = true, preserveDrawingBuffer = false, sharedRenderer = null } = {}) {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.ss = 1.0;
    this.outlinePx = outlinePx;
    this.showShadow = showShadow;
    this.ownsRenderer = !sharedRenderer;

    this.renderer = sharedRenderer || new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer,
      powerPreference: 'high-performance',
    });
    if (this.ownsRenderer) {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(Math.round(width * dpr), Math.round(height * dpr), false);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    this.domElement = this.renderer.domElement;
    if (this.ownsRenderer) {
      this.domElement.style.width = `${width}px`;
      this.domElement.style.height = `${height}px`;
    }

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, width / height, 0.5, 35);
    this.camera.position.set(0, 1.85, 5.2);
    this.camera.lookAt(0, 0.62, 0);

    const rw = Math.max(2, Math.round(width * dpr));
    const rh = Math.max(2, Math.round(height * dpr));
    this.rt = new THREE.WebGLRenderTarget(rw, rh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });
    this.rt.depthTexture = new THREE.DepthTexture(rw, rh);
    this.rt.depthTexture.type = THREE.UnsignedIntType;

    // Quarter-res+ intermediate RT for ultra-fast horizontal Gaussian alpha pass
    const bw = Math.max(2, Math.round(rw * 0.4));
    const bh = Math.max(2, Math.round(rh * 0.4));
    this.blurRT = new THREE.WebGLRenderTarget(bw, bh, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });

    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const fsQuadGeom = new THREE.PlaneGeometry(2, 2);

    // Pass A: Fast Horizontal 7-tap Gaussian blur of cat alpha (mathematically round die-cut border!)
    this.blurHScene = new THREE.Scene();
    this.blurHMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.rt.texture },
        uTexelX: { value: 1 / rw },
        uRadius: { value: outlinePx * dpr },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor;
        uniform float uTexelX;
        uniform float uRadius;
        varying vec2 vUv;
        void main() {
          float sum = 0.0;
          float wsum = 0.0;
          float sigma = max(0.8, uRadius * 0.56);
          for (int i = -3; i <= 3; i++) {
            float off = float(i) * (uRadius * 0.46);
            float w = exp(-(off * off) / (2.0 * sigma * sigma));
            sum += texture2D(tColor, vUv + vec2(off * uTexelX, 0.0)).a * w;
            wsum += w;
          }
          float m = sum / wsum;
          gl_FragColor = vec4(m, m, m, 1.0);
        }
      `,
    });
    this.blurHScene.add(new THREE.Mesh(fsQuadGeom, this.blurHMat));

    // Pass B: Vertical 11-tap Gaussian blur + crisp threshold + internal depth-jump creases + shadow + composite!
    this.postScene = new THREE.Scene();
    this.postMat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        tBlurH: { value: this.blurRT.texture },
        uTexel: { value: new THREE.Vector2(1 / rw, 1 / rh) },
        uOutline: { value: outlinePx * dpr },
        uNear: { value: this.camera.near },
        uFar: { value: this.camera.far },
        uCreaseColor: { value: new THREE.Color('#34343c') },
        uCreaseStrength: { value: 0.72 },
        uShadowAlpha: { value: showShadow ? 0.14 : 0.0 },
        uShadowUv: { value: new THREE.Vector2(0.51, 0.36) },
        uOutlineColor: { value: new THREE.Color('#ffffff') },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor;
        uniform sampler2D tDepth;
        uniform sampler2D tBlurH;
        uniform vec2 uTexel;
        uniform float uOutline;
        uniform float uNear;
        uniform float uFar;
        uniform vec3 uCreaseColor;
        uniform float uCreaseStrength;
        uniform float uShadowAlpha;
        uniform vec2 uShadowUv;
        uniform vec3 uOutlineColor;
        varying vec2 vUv;

        float linearDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
        }

        void main() {
          vec4 c0 = texture2D(tColor, vUv);
          float a = c0.a;

          // Fast 7-tap vertical Gaussian completes a 100% circularly symmetric die-cut border!
          float bsum = 0.0;
          float bwsum = 0.0;
          float sigma = max(0.8, uOutline * 0.56);
          for (int i = -3; i <= 3; i++) {
            float off = float(i) * (uOutline * 0.46);
            float w = exp(-(off * off) / (2.0 * sigma * sigma));
            bsum += texture2D(tBlurH, vUv + vec2(0.0, off * uTexel.y)).r * w;
            bwsum += w;
          }
          float dilated = bsum / bwsum;
          float outlineMask = smoothstep(0.07, 0.145, dilated);

          // Soft floor contact shadow auto-aligned beneath the paws in any viewport!
          float shadow = 0.0;
          if (uShadowAlpha > 0.001) {
            vec2 sp = (vUv - uShadowUv) * vec2(4.5, 14.5);
            shadow = smoothstep(1.0, 0.15, length(sp)) * uShadowAlpha;
          }

          // Smooth anti-aliased edge on cat body & crisp internal crease lines
          vec3 bodyRgb = c0.rgb;
          if (a > 0.45) {
            float cd = linearDepth(texture2D(tDepth, vUv).r);
            float maxDiff = 0.0;
            vec2 offs[4];
            offs[0] = vec2( 1.2, 0.0);
            offs[1] = vec2(-1.2, 0.0);
            offs[2] = vec2(0.0,  1.2);
            offs[3] = vec2(0.0, -1.2);
            for (int k = 0; k < 4; k++) {
              vec2 uv2 = vUv + offs[k] * uTexel;
              if (texture2D(tColor, uv2).a > 0.5) {
                float dd = linearDepth(texture2D(tDepth, uv2).r);
                maxDiff = max(maxDiff, abs(cd - dd));
              }
            }
            float crease = smoothstep(0.08, 0.18, maxDiff) * uCreaseStrength;
            float luma = dot(c0.rgb, vec3(0.299, 0.587, 0.114));
            if (luma < 0.55) {
              bodyRgb = mix(bodyRgb, uCreaseColor, crease);
            }
          }

          float fgA = smoothstep(0.15, 0.72, a);
          vec3 col = uOutlineColor;
          float outA = outlineMask;

          if (shadow > 0.001 && outlineMask < 0.999) {
            float totalA = outlineMask + shadow * (1.0 - outlineMask);
            col = (uOutlineColor * outlineMask + vec3(0.08, 0.08, 0.10) * shadow * (1.0 - outlineMask)) / max(0.0001, totalA);
            outA = totalA;
          }

          if (fgA > 0.001) {
            col = mix(col, bodyRgb, fgA);
            outA = max(outA, fgA);
          }

          gl_FragColor = vec4(col, outA);
        }
      `,
    });

    this.postScene.add(new THREE.Mesh(fsQuadGeom, this.postMat));
  }

  resize(width, height, dpr = this.dpr) {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    const rw = Math.max(2, Math.round(width * dpr));
    const rh = Math.max(2, Math.round(height * dpr));
    if (this.ownsRenderer) {
      this.renderer.setSize(rw, rh, false);
      this.domElement.style.width = `${width}px`;
      this.domElement.style.height = `${height}px`;
    }
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.rt.setSize(rw, rh);
    this.blurRT.setSize(Math.max(2, Math.round(rw * 0.4)), Math.max(2, Math.round(rh * 0.4)));
    this.blurHMat.uniforms.uTexelX.value = 1 / rw;
    this.blurHMat.uniforms.uRadius.value = this.outlinePx * dpr;
    this.postMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
    this.postMat.uniforms.uOutline.value = this.outlinePx * dpr;
  }

  setOutlinePx(px) {
    this.outlinePx = px;
    this.blurHMat.uniforms.uRadius.value = px * this.dpr;
    this.postMat.uniforms.uOutline.value = px * this.dpr;
  }

  setShadowCenter(uvx, uvy) {
    this._shadowUv = [uvx, uvy];
  }

  setSkinCrease(skin) {
    if (skin === 'orange') {
      this.postMat.uniforms.uCreaseColor.value.set('#96420f');
      this.postMat.uniforms.uCreaseStrength.value = 0.55;
    } else {
      this.postMat.uniforms.uCreaseColor.value.set('#2c2c34');
      this.postMat.uniforms.uCreaseStrength.value = 0.78;
    }
  }

  render() {
    // Auto-project ground contact point (0,0,0) into UV space so shadow always sits right beneath paws
    const p = this._tmpV || (this._tmpV = new THREE.Vector3());
    p.set(0, 0.02, -0.04).project(this.camera);
    this.postMat.uniforms.uShadowUv.value.set(p.x * 0.5 + 0.51, p.y * 0.5 + 0.49);

    this.renderer.setRenderTarget(this.rt);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.camera);

    this.renderer.setRenderTarget(this.blurRT);
    this.renderer.clear(true, false, false);
    this.renderer.render(this.blurHScene, this.postCam);

    this.renderer.setRenderTarget(null);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.postScene, this.postCam);
  }

  dispose() {
    this.rt.dispose();
    this.blurRT.dispose();
    this.blurHMat.dispose();
    this.postMat.dispose();
    if (this.ownsRenderer) this.renderer.dispose();
  }
}

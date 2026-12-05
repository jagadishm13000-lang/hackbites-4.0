import * as THREE from 'three';

export interface FetalRig {
  root: THREE.Group;
  babyGroup: THREE.Group;
  headGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  leftHandGroup: THREE.Group;
  rightHandGroup: THREE.Group;
  leftLegGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  leftFootGroup: THREE.Group;
  rightFootGroup: THREE.Group;
  heartGlow: THREE.Mesh;
  wombShellGroup: THREE.Group;
  motes: THREE.InstancedMesh;
  moteBasePositions: Array<{
    x: number;
    y: number;
    z: number;
    speed: number;
    phase: number;
    scale: number;
  }>;
  skinMaterial: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

/**
 * Generates a realistic multi-layered procedural newborn/fetal skin albedo texture
 * with warm rosy-peach tone, gentle cheek/extremity blush, and ultra-fine organic variation.
 */
function createRealisticSkinAlbedoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich warm peach-ivory skin base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0, '#f7cfc0');
    baseGrad.addColorStop(0.35, '#f2c0ae');
    baseGrad.addColorStop(0.7, '#eab29f');
    baseGrad.addColorStop(1, '#e1a392');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Soft natural rosy dermal undertone patches
    for (let i = 0; i < 650; i++) {
      const x = (i * 97 + (i % 7) * 23) % size;
      const y = (i * 151 + (i % 11) * 19) % size;
      const r = 8 + (i % 24);
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      if (i % 3 === 0) {
        rg.addColorStop(0, 'rgba(255, 224, 214, 0.08)');
        rg.addColorStop(1, 'rgba(255, 224, 214, 0)');
      } else if (i % 3 === 1) {
        rg.addColorStop(0, 'rgba(222, 126, 118, 0.06)');
        rg.addColorStop(1, 'rgba(222, 126, 118, 0)');
      } else {
        rg.addColorStop(0, 'rgba(242, 178, 154, 0.05)');
        rg.addColorStop(1, 'rgba(242, 178, 154, 0)');
      }
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a dedicated face albedo map with gentle rosy cheeks, soft eyelid blush,
 * warm lip tint, and subtle ear/nose warmth mapped to the head UV sphere.
 */
function createRealisticFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#f4c7b6');
    bg.addColorStop(0.5, '#f6ccbc');
    bg.addColorStop(1, '#e8b3a2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Helper for soft radial blush
    const paintBlush = (cx: number, cy: number, rx: number, ry: number, color: string) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(235, 140, 130, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // On Three.js SphereGeometry, +Z faces u = 0.25 (phiStart=0 -> x=-cos(u*2pi), z=sin(u*2pi))
    // Center of face is at u = 0.25 -> x = 128, v = 0.5 -> y = 256
    const faceU = w * 0.25;

    // Soft rosy cheeks
    paintBlush(faceU - 34, h * 0.55, 28, 22, 'rgba(228, 128, 126, 0.34)');
    paintBlush(faceU + 34, h * 0.55, 28, 22, 'rgba(228, 128, 126, 0.34)');

    // Gentle nose tip blush
    paintBlush(faceU, h * 0.54, 12, 10, 'rgba(225, 132, 128, 0.24)');

    // Soft warm closed-eyelid shadow & delicate lash crease
    paintBlush(faceU - 23, h * 0.495, 16, 8, 'rgba(182, 118, 114, 0.28)');
    paintBlush(faceU + 23, h * 0.495, 16, 8, 'rgba(182, 118, 114, 0.28)');

    // Delicate sleeping eyelid line
    ctx.strokeStyle = 'rgba(138, 86, 82, 0.46)';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(faceU - 23, h * 0.488, 11, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(faceU + 23, h * 0.488, 11, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();

    // Very soft natural brows
    ctx.strokeStyle = 'rgba(176, 128, 112, 0.24)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(faceU - 23, h * 0.476, 13, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(faceU + 23, h * 0.476, 13, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Natural rosy baby lips
    paintBlush(faceU, h * 0.618, 13, 7, 'rgba(208, 102, 106, 0.42)');
    ctx.strokeStyle = 'rgba(155, 76, 82, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(faceU - 9, h * 0.618);
    ctx.quadraticCurveTo(faceU, h * 0.623, faceU + 9, h * 0.618);
    ctx.stroke();

    // Soft fine skin grain
    for (let i = 0; i < 400; i++) {
      const gx = (i * 83) % w;
      const gy = (i * 139) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,228,0.05)' : 'rgba(195,120,110,0.04)';
      ctx.beginPath();
      ctx.arc(gx, gy, 5 + (i % 9), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a linear subtle skin roughness/micro-bump map (velvety peach-fuzz feel).
 */
function createSkinRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8c8c8c'; // ~0.55 base roughness
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const x = (i * 59) % size;
      const y = (i * 113) % size;
      const v = 120 + (i % 45);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a warm luminous peach-blush-rose studio backdrop matching the reference design.
 */
export function createSanctuaryBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(246, 215, 24, 256, 256, 355);
    grad.addColorStop(0, '#fff5f0');
    grad.addColorStop(0.38, '#fbe1db');
    grad.addColorStop(0.74, '#f7cfe0');
    grad.addColorStop(1, '#f0c5df');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Injects warm physical subsurface scattering (SSS) wrap lighting and edge translucency
 * into MeshPhysicalMaterial via onBeforeCompile for realistic soft fetal/newborn skin.
 */
function enhanceWithSubsurfaceScattering(mat: THREE.MeshPhysicalMaterial): void {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      // Soft rosy-peach subsurface scattering & warm translucent rim glow
      vec3 viewDir = normalize(vViewPosition);
      float rimTerm = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.35);
      vec3 sssTint = vec3(0.98, 0.56, 0.50);
      reflectedLight.directDiffuse += sssTint * rimTerm * 0.24;
      reflectedLight.indirectDiffuse += vec3(0.96, 0.68, 0.62) * 0.08;
      `,
    );
  };
  mat.customProgramCacheKey = () => 'fetal-sss-skin-v2';
}

/**
 * Builds a seamless, variable-radius organic swept tube along a 3D CatmullRomCurve3
 * with rounded hemispherical end caps — ideal for natural limbs, fingers, torso, and cord.
 */
function createOrganicTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusAt: (t: number) => number,
  tubularSegments = 36,
  radialSegments = 22,
  capEnds = true,
  crossSectionScale?: (t: number) => { sx: number; sy: number },
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const rings: Array<{ center: THREE.Vector3; normal: THREE.Vector3; binormal: THREE.Vector3; r: number; t: number }> = [];

  const pushRing = (t: number, r: number, offsetAlongTangent = 0) => {
    const idx = Math.min(tubularSegments, Math.max(0, Math.round(t * tubularSegments)));
    const pt = curve.getPointAt(THREE.MathUtils.clamp(t, 0, 1));
    if (offsetAlongTangent !== 0) {
      pt.addScaledVector(frames.tangents[idx], offsetAlongTangent);
    }
    rings.push({
      center: pt,
      normal: frames.normals[idx],
      binormal: frames.binormals[idx],
      r,
      t,
    });
  };

  if (capEnds) {
    const r0 = radiusAt(0);
    pushRing(0, 0.0005, -r0 * 0.92);
    pushRing(0, r0 * 0.58, -r0 * 0.68);
    pushRing(0, r0 * 0.88, -r0 * 0.34);
  }

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    pushRing(t, radiusAt(t), 0);
  }

  if (capEnds) {
    const r1 = radiusAt(1);
    pushRing(1, r1 * 0.88, r1 * 0.34);
    pushRing(1, r1 * 0.58, r1 * 0.68);
    pushRing(1, 0.0005, r1 * 0.92);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ringCount = rings.length;
  const vertsPerRing = radialSegments + 1;

  const p = new THREE.Vector3();
  for (let i = 0; i < ringCount; i++) {
    const ring = rings[i];
    const scale = crossSectionScale ? crossSectionScale(ring.t) : { sx: 1, sy: 1 };
    const vCoord = i / (ringCount - 1);

    for (let j = 0; j <= radialSegments; j++) {
      const uCoord = j / radialSegments;
      const theta = uCoord * Math.PI * 2;
      const cosT = Math.cos(theta) * ring.r * scale.sx;
      const sinT = Math.sin(theta) * ring.r * scale.sy;

      p.copy(ring.center)
        .addScaledVector(ring.normal, cosT)
        .addScaledVector(ring.binormal, sinT);

      positions.push(p.x, p.y, p.z);
      uvs.push(uCoord, vCoord);
    }
  }

  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * vertsPerRing + j;
      const b = (i + 1) * vertsPerRing + j;
      const c = (i + 1) * vertsPerRing + (j + 1);
      const d = i * vertsPerRing + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a lifelike, serene sleeping fetal/baby head with realistic cranial vault,
 * soft orbital indentations, closed eyelids, delicate button nose, philtrum, soft lips,
 * chubby cheeks, and tapered chin.
 */
function createLifelikeBabyHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.45, 72, 56);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / 0.45;
    const ny = v.y / 0.45;
    const nz = v.z / 0.45;

    // Base baby cranial proportions: full rounded dome, slightly taller than wide, deep occiput
    let x = v.x * 0.94;
    let y = v.y * 1.07;
    let z = v.z * 1.04;

    // Rounded baby forehead prominence
    if (nz > 0.2 && ny > 0.08) {
      const forehead =
        Math.exp(-Math.pow((ny - 0.34) / 0.34, 2)) *
        Math.exp(-Math.pow(nx / 0.62, 2)) *
        Math.max(0, nz);
      z += 0.048 * forehead;
    }

    // Fuller occiput (back of cranium)
    if (nz < -0.15 && ny > -0.25) {
      const occiput = Math.exp(-Math.pow((ny - 0.1) / 0.48, 2)) * Math.max(0, -nz);
      z -= 0.055 * occiput;
    }

    // Soft orbital sockets (gentle concave depression around closed eyes)
    if (nz > 0.45) {
      const leftEye =
        Math.exp(-Math.pow((nx + 0.32) / 0.16, 2)) *
        Math.exp(-Math.pow((ny - 0.01) / 0.11, 2));
      const rightEye =
        Math.exp(-Math.pow((nx - 0.32) / 0.16, 2)) *
        Math.exp(-Math.pow((ny - 0.01) / 0.11, 2));
      const eyeSocket = leftEye + rightEye;
      z -= 0.024 * eyeSocket;

      // Soft domed closed eyelids sitting inside the sockets
      const leftLid =
        Math.exp(-Math.pow((nx + 0.31) / 0.11, 2)) *
        Math.exp(-Math.pow((ny - 0.005) / 0.068, 2));
      const rightLid =
        Math.exp(-Math.pow((nx - 0.31) / 0.11, 2)) *
        Math.exp(-Math.pow((ny - 0.005) / 0.068, 2));
      z += 0.021 * (leftLid + rightLid);

      // Gentle brow ridge above eyes
      const leftBrow =
        Math.exp(-Math.pow((nx + 0.3) / 0.18, 2)) *
        Math.exp(-Math.pow((ny - 0.13) / 0.065, 2));
      const rightBrow =
        Math.exp(-Math.pow((nx - 0.3) / 0.18, 2)) *
        Math.exp(-Math.pow((ny - 0.13) / 0.065, 2));
      z += 0.014 * (leftBrow + rightBrow);
    }

    // Soft rounded baby cheeks (characteristic buccal fat pads)
    if (nz > 0.05 && ny < 0.02 && ny > -0.62) {
      const cheekL =
        Math.exp(-Math.pow((nx + 0.48) / 0.28, 2)) *
        Math.exp(-Math.pow((ny + 0.22) / 0.24, 2));
      const cheekR =
        Math.exp(-Math.pow((nx - 0.48) / 0.28, 2)) *
        Math.exp(-Math.pow((ny + 0.22) / 0.24, 2));
      const cheeks = cheekL + cheekR;
      x += Math.sign(nx) * 0.044 * cheeks;
      z += 0.042 * cheeks;
    }

    // Delicate baby button nose sculpted directly into face mesh (zero harsh seam)
    if (nz > 0.55) {
      const noseBridge =
        Math.exp(-Math.pow(nx / 0.085, 2)) *
        Math.exp(-Math.pow((ny + 0.04) / 0.11, 2));
      const noseTip =
        Math.exp(-Math.pow(nx / 0.105, 2)) *
        Math.exp(-Math.pow((ny + 0.135) / 0.085, 2));
      const nostrilWingL =
        Math.exp(-Math.pow((nx + 0.095) / 0.055, 2)) *
        Math.exp(-Math.pow((ny + 0.165) / 0.045, 2));
      const nostrilWingR =
        Math.exp(-Math.pow((nx - 0.095) / 0.055, 2)) *
        Math.exp(-Math.pow((ny + 0.165) / 0.045, 2));
      z += 0.022 * noseBridge + 0.062 * noseTip + 0.018 * (nostrilWingL + nostrilWingR);
      y -= 0.008 * noseTip;
    }

    // Soft sculpted upper & lower lips + subtle mouth line
    if (nz > 0.55 && ny < -0.18 && ny > -0.52) {
      const upperLip =
        Math.exp(-Math.pow(nx / 0.16, 2)) *
        Math.exp(-Math.pow((ny + 0.295) / 0.048, 2));
      const lowerLip =
        Math.exp(-Math.pow(nx / 0.145, 2)) *
        Math.exp(-Math.pow((ny + 0.365) / 0.052, 2));
      const lipPart =
        Math.exp(-Math.pow(nx / 0.135, 2)) *
        Math.exp(-Math.pow((ny + 0.33) / 0.018, 2));
      z += 0.032 * upperLip + 0.03 * lowerLip - 0.016 * lipPart;
    }

    // Soft chin & jaw taper
    if (ny < -0.25) {
      const jawT = Math.min(1, (-ny - 0.25) / 0.72);
      x *= 1 - jawT * 0.24;
      if (nz > 0.2) {
        const chin =
          Math.exp(-Math.pow(nx / 0.22, 2)) *
          Math.exp(-Math.pow((ny + 0.52) / 0.16, 2));
        z += 0.036 * chin;
      } else {
        z *= 1 - jawT * 0.22;
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a natural sculpted baby hand with palm, 4 curled fingers, and an opposable thumb.
 */
function buildBabyHandGroup(
  side: -1 | 1,
  skinMaterial: THREE.MeshPhysicalMaterial,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  castShadow: boolean,
): THREE.Group {
  const hand = new THREE.Group();

  // Soft rounded palm
  const palmGeo = trackGeo(new THREE.SphereGeometry(0.068, 22, 18));
  palmGeo.scale(0.95, 1.05, 0.58);
  const palm = new THREE.Mesh(palmGeo, skinMaterial);
  palm.castShadow = castShadow;
  hand.add(palm);

  // 4 delicate softly curled fingers
  const fingerSpecs = [
    { x: -0.044, len: 0.072, r: 0.014, curl: 0.58 },
    { x: -0.015, len: 0.082, r: 0.0145, curl: 0.64 },
    { x: 0.015, len: 0.078, r: 0.014, curl: 0.7 },
    { x: 0.042, len: 0.064, r: 0.0125, curl: 0.76 },
  ];

  for (const f of fingerSpecs) {
    const fx = f.x * side;
    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(fx, -0.042, 0.0),
      new THREE.Vector3(fx, -0.042 - f.len * 0.52, 0.022 * f.curl),
      new THREE.Vector3(fx * 0.92, -0.042 - f.len * 0.88, 0.046 * f.curl),
    ]);
    const fGeo = trackGeo(
      createOrganicTubeGeometry(
        fCurve,
        (t) => THREE.MathUtils.lerp(f.r, f.r * 0.76, t),
        10,
        10,
        true,
      ),
    );
    const fMesh = new THREE.Mesh(fGeo, skinMaterial);
    fMesh.castShadow = castShadow;
    hand.add(fMesh);
  }

  // Delicate thumb resting slightly inward
  const thumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.052, -0.008, 0.012),
    new THREE.Vector3(-side * 0.068, -0.036, 0.034),
    new THREE.Vector3(-side * 0.046, -0.058, 0.05),
  ]);
  const thumbGeo = trackGeo(
    createOrganicTubeGeometry(
      thumbCurve,
      (t) => THREE.MathUtils.lerp(0.0165, 0.013, t),
      10,
      10,
      true,
    ),
  );
  const thumbMesh = new THREE.Mesh(thumbGeo, skinMaterial);
  thumbMesh.castShadow = castShadow;
  hand.add(thumbMesh);

  return hand;
}

/**
 * Creates a realistic chubby baby foot with heel, arch, forefoot, and 5 tiny toes.
 */
function buildBabyFootGroup(
  side: -1 | 1,
  skinMaterial: THREE.MeshPhysicalMaterial,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  castShadow: boolean,
): THREE.Group {
  const foot = new THREE.Group();

  const footCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.01, -0.032),
    new THREE.Vector3(0, -0.008, 0.028),
    new THREE.Vector3(0, -0.004, 0.095),
  ]);
  const footBodyGeo = trackGeo(
    createOrganicTubeGeometry(
      footCurve,
      (t) => THREE.MathUtils.lerp(0.046, 0.056, t),
      16,
      16,
      true,
      (t) => ({ sx: THREE.MathUtils.lerp(0.85, 1.15, t), sy: 0.66 }),
    ),
  );
  const footMesh = new THREE.Mesh(footBodyGeo, skinMaterial);
  footMesh.castShadow = castShadow;
  foot.add(footMesh);

  // 5 tiny rounded toes (big toe medially)
  const toes = [
    { x: -side * 0.04, z: 0.138, r: 0.019 },
    { x: -side * 0.018, z: 0.141, r: 0.015 },
    { x: side * 0.004, z: 0.136, r: 0.014 },
    { x: side * 0.024, z: 0.128, r: 0.013 },
    { x: side * 0.041, z: 0.118, r: 0.0115 },
  ];

  for (const toe of toes) {
    const toeGeo = trackGeo(new THREE.SphereGeometry(toe.r, 12, 10));
    toeGeo.scale(0.95, 0.85, 1.25);
    const toeMesh = new THREE.Mesh(toeGeo, skinMaterial);
    toeMesh.position.set(toe.x, -0.006, toe.z);
    foot.add(toeMesh);
  }

  return foot;
}

/**
 * Builds the complete lifelike, warmly lit, anatomically smooth 3D fetal development rig.
 */
export function buildFetalRig(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
): FetalRig {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableTex: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  const skinAlbedo = createRealisticSkinAlbedoTexture(maxAnisotropy);
  const faceAlbedo = createRealisticFaceTexture(maxAnisotropy);
  const skinRoughness = createSkinRoughnessTexture();
  disposableTex.push(skinAlbedo, faceAlbedo, skinRoughness);

  // Lifelike soft peach-blush skin with subsurface scattering & velvety sheen
  const skinMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fce2d8'),
      map: skinAlbedo,
      roughnessMap: skinRoughness,
      roughness: 0.56,
      metalness: 0.0,
      clearcoat: 0.12,
      clearcoatRoughness: 0.65,
      sheen: 0.65,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#ffede6'),
      emissive: new THREE.Color('#cc726c'),
      emissiveIntensity: 0.055,
    }),
  );
  enhanceWithSubsurfaceScattering(skinMaterial);

  const faceMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fde5dc'),
      map: faceAlbedo,
      roughnessMap: skinRoughness,
      roughness: 0.54,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.62,
      sheen: 0.68,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#fff0ea'),
      emissive: new THREE.Color('#cc726c'),
      emissiveIntensity: 0.055,
    }),
  );
  enhanceWithSubsurfaceScattering(faceMaterial);

  const cordMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eec4cf'),
      roughness: 0.28,
      metalness: 0.0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      transparent: true,
      opacity: 0.72,
      emissive: new THREE.Color('#c87690'),
      emissiveIntensity: 0.06,
    }),
  );

  const root = new THREE.Group();
  const babyGroup = new THREE.Group();
  // Slight gentle serene diagonal float matching the reference posture
  babyGroup.rotation.set(0.06, -0.22, -0.14);
  root.add(babyGroup);

  const castShadow = !isSoftwareGl;

  // =========================================================================
  // 1. CONTINUOUS ORGANIC TORSO (NECK -> SHOULDERS -> CHEST -> BELLY -> PELVIS)
  // =========================================================================
  const torsoGroup = new THREE.Group();
  babyGroup.add(torsoGroup);

  const torsoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, 0.14),   // neck base
    new THREE.Vector3(0, 0.34, 0.02),   // upper chest / shoulders
    new THREE.Vector3(0, 0.02, -0.12),  // mid back / thorax curve
    new THREE.Vector3(0, -0.32, -0.08), // rounded abdomen
    new THREE.Vector3(0, -0.62, 0.05),  // soft rounded pelvis / bottom
  ]);

  const torsoGeo = trackGeo(
    createOrganicTubeGeometry(
      torsoCurve,
      (t) => {
        // Organic radius profile: slender neck -> broad soft shoulders -> full belly -> rounded bottom
        if (t < 0.16) return THREE.MathUtils.lerp(0.155, 0.255, t / 0.16);
        if (t < 0.45) return THREE.MathUtils.lerp(0.255, 0.315, (t - 0.16) / 0.29);
        if (t < 0.78) return THREE.MathUtils.lerp(0.315, 0.335, (t - 0.45) / 0.33);
        return THREE.MathUtils.lerp(0.335, 0.265, (t - 0.78) / 0.22);
      },
      44,
      32,
      true,
      (t) => {
        // Wider across shoulders & hips, deeper across belly
        const shoulderWidth = 1.0 + 0.22 * Math.exp(-Math.pow((t - 0.24) / 0.18, 2));
        const hipWidth = 1.0 + 0.12 * Math.exp(-Math.pow((t - 0.85) / 0.18, 2));
        return { sx: shoulderWidth * hipWidth, sy: 0.96 };
      },
    ),
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, skinMaterial);
  torsoMesh.castShadow = castShadow;
  torsoMesh.receiveShadow = castShadow;
  torsoGroup.add(torsoMesh);

  // Softly blended rounded anterior baby belly fullness
  const bellyFillGeo = trackGeo(new THREE.SphereGeometry(0.29, 32, 24));
  bellyFillGeo.scale(1.02, 1.12, 0.92);
  const bellyFill = new THREE.Mesh(bellyFillGeo, skinMaterial);
  bellyFill.position.set(0, -0.22, 0.07);
  bellyFill.castShadow = castShadow;
  torsoGroup.add(bellyFill);

  // Subtle shoulder caps blending smoothly into upper arms
  for (const side of [-1, 1] as const) {
    const shGeo = trackGeo(new THREE.SphereGeometry(0.145, 22, 18));
    shGeo.scale(1.05, 0.95, 0.95);
    const sh = new THREE.Mesh(shGeo, skinMaterial);
    sh.position.set(side * 0.245, 0.27, 0.03);
    sh.castShadow = castShadow;
    torsoGroup.add(sh);
  }

  // Subtle internal warm heartbeat radiance (very soft, non-graphic)
  const heartGlowGeo = trackGeo(new THREE.SphereGeometry(0.11, 20, 16));
  const heartGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff7a9c'),
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    }),
  );
  const heartGlow = new THREE.Mesh(heartGlowGeo, heartGlowMat);
  heartGlow.position.set(0.04, 0.16, 0.2);
  torsoGroup.add(heartGlow);

  // =========================================================================
  // 2. LIFELIKE SCULPTED HEAD & DETAILED EARS
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.78, 0.24);
  headGroup.rotation.set(0.36, 0.04, 0); // peaceful sleeping chin tuck
  torsoGroup.add(headGroup);

  const headGeo = trackGeo(createLifelikeBabyHeadGeometry());
  const headMesh = new THREE.Mesh(headGeo, faceMaterial);
  headMesh.castShadow = castShadow;
  headMesh.receiveShadow = castShadow;
  headGroup.add(headMesh);

  // Detailed soft sculpted ears (helix + inner concha fold)
  for (const side of [-1, 1] as const) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.415, -0.05, -0.015);
    earGroup.rotation.set(0.08, side * -1.32, side * -0.14);

    const outerHelixCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.075, 0.01),
      new THREE.Vector3(0.046, 0.045, -0.01),
      new THREE.Vector3(0.048, -0.03, -0.008),
      new THREE.Vector3(0.015, -0.078, 0.01),
    ]);
    const helixGeo = trackGeo(
      createOrganicTubeGeometry(
        outerHelixCurve,
        (t) => THREE.MathUtils.lerp(0.017, 0.022, t),
        14,
        10,
        true,
      ),
    );
    const helixMesh = new THREE.Mesh(helixGeo, skinMaterial);
    earGroup.add(helixMesh);

    const earCupGeo = trackGeo(new THREE.SphereGeometry(0.042, 14, 12));
    earCupGeo.scale(0.95, 1.32, 0.45);
    const earCup = new THREE.Mesh(earCupGeo, skinMaterial);
    earCup.position.set(0.015, -0.005, -0.01);
    earGroup.add(earCup);

    headGroup.add(earGroup);
  }

  // =========================================================================
  // 3. CONTINUOUS SWEPT ARMS WITH REALISTIC ELBOW BEND & CURLED HANDS NEAR FACE
  // =========================================================================
  const buildRealisticArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.26, 0.25, 0.04);

    // Continuous anatomical curve from shoulder -> outer elbow -> wrist tucked near cheek/chin
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.15, -0.17, 0.08),
      new THREE.Vector3(side * 0.16, -0.29, 0.24),
      new THREE.Vector3(side * 0.04, -0.12, 0.42),
      new THREE.Vector3(side * -0.06, 0.06, 0.46),
    ]);

    const armGeo = trackGeo(
      createOrganicTubeGeometry(
        armCurve,
        (t) => {
          // Soft baby upper arm fullness -> subtle elbow crease -> plump forearm -> delicate wrist
          const base = THREE.MathUtils.lerp(0.105, 0.056, t);
          const wristCrease = 1 - 0.08 * Math.exp(-Math.pow((t - 0.88) / 0.06, 2));
          const forearmPlump = 1 + 0.08 * Math.exp(-Math.pow((t - 0.68) / 0.14, 2));
          return base * wristCrease * forearmPlump;
        },
        36,
        22,
        true,
      ),
    );
    const armMesh = new THREE.Mesh(armGeo, skinMaterial);
    armMesh.castShadow = castShadow;
    armMesh.receiveShadow = castShadow;
    armPivot.add(armMesh);

    // Sculpted 5-finger baby hand gently resting near cheek/mouth
    const handGroup = buildBabyHandGroup(side, skinMaterial, trackGeo, castShadow);
    handGroup.position.set(side * -0.075, 0.105, 0.465);
    handGroup.rotation.set(2.35, side * -0.55, side * 0.45);
    armPivot.add(handGroup);

    torsoGroup.add(armPivot);
    return { armPivot, handGroup };
  };

  const leftArm = buildRealisticArm(-1);
  const rightArm = buildRealisticArm(1);
  // Subtle natural asymmetry so the pose feels candid and alive (like the reference!)
  rightArm.armPivot.rotation.set(-0.08, -0.06, 0.05);
  leftArm.armPivot.rotation.set(0.06, 0.08, -0.04);

  // =========================================================================
  // 4. CONTINUOUS SWEPT LEGS WITH PLUMP THIGHS, BENT KNEES & TINY FEET/TOES
  // =========================================================================
  const buildRealisticLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.17, -0.54, 0.04);

    // Natural tucked fetal leg curve: hip -> raised knee -> crossed/tucked calf & ankle
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.13, 0.06, 0.25),
      new THREE.Vector3(side * 0.17, 0.11, 0.46),
      new THREE.Vector3(side * 0.08, -0.1, 0.48),
      new THREE.Vector3(side * -0.04, -0.26, 0.34),
    ]);

    const legGeo = trackGeo(
      createOrganicTubeGeometry(
        legCurve,
        (t) => {
          // Chubby baby thigh -> gentle knee curve -> plump calf -> slender ankle
          const base = THREE.MathUtils.lerp(0.142, 0.062, Math.pow(t, 0.9));
          const calfFull = 1 + 0.09 * Math.exp(-Math.pow((t - 0.72) / 0.14, 2));
          const ankleFold = 1 - 0.1 * Math.exp(-Math.pow((t - 0.92) / 0.06, 2));
          return base * calfFull * ankleFold;
        },
        38,
        24,
        true,
      ),
    );
    const legMesh = new THREE.Mesh(legGeo, skinMaterial);
    legMesh.castShadow = castShadow;
    legMesh.receiveShadow = castShadow;
    legPivot.add(legMesh);

    const footGroup = buildBabyFootGroup(side, skinMaterial, trackGeo, castShadow);
    footGroup.position.set(side * -0.055, -0.29, 0.32);
    footGroup.rotation.set(0.42, side * -0.48, side * 0.18);
    legPivot.add(footGroup);

    torsoGroup.add(legPivot);
    return { legPivot, footGroup };
  };

  const leftLeg = buildRealisticLeg(-1);
  const rightLeg = buildRealisticLeg(1);
  // Natural crossed-ankle fetal asymmetry
  leftLeg.legPivot.position.z = 0.06;
  rightLeg.legPivot.rotation.set(0.08, -0.08, -0.05);

  // =========================================================================
  // 5. SUBTLE TRANSLUCENT UMBILICAL CORD (NON-GRAPHIC, CALM)
  // =========================================================================
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.28, 0.31),
    new THREE.Vector3(0.24, -0.36, 0.52),
    new THREE.Vector3(0.56, -0.18, 0.34),
    new THREE.Vector3(0.68, 0.16, -0.24),
    new THREE.Vector3(0.38, 0.48, -0.96),
  ]);
  const cordGeo = trackGeo(
    createOrganicTubeGeometry(cordCurve, () => 0.028, 40, 12, true),
  );
  const cordMesh = new THREE.Mesh(cordGeo, cordMaterial);
  babyGroup.add(cordMesh);

  // =========================================================================
  // 6. OPTIONAL SOFT AMNIOTIC SANCTUARY AURA & SERENE DRIFTING MOTES
  // =========================================================================
  const wombShellGroup = new THREE.Group();
  root.add(wombShellGroup);

  const outerShellGeo = trackGeo(new THREE.SphereGeometry(2.05, 48, 36));
  outerShellGeo.scale(1.04, 1.12, 0.96);
  const outerShellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fde2eb'),
      roughness: 0.22,
      metalness: 0.0,
      transmission: isSoftwareGl ? 0 : 0.68,
      thickness: 0.7,
      ior: 1.33,
      attenuationColor: new THREE.Color('#fce6ee'),
      attenuationDistance: 3.6,
      clearcoat: 0.35,
      clearcoatRoughness: 0.32,
      transparent: true,
      opacity: isSoftwareGl ? 0.16 : 0.28,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const outerShell = new THREE.Mesh(outerShellGeo, outerShellMat);
  outerShell.renderOrder = 3;
  wombShellGroup.add(outerShell);

  // Subtle floating luminous light motes (InstancedMesh)
  const moteCount = 34;
  const moteGeo = trackGeo(new THREE.SphereGeometry(0.018, 10, 8));
  const moteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motes.frustumCulled = false;
  motes.renderOrder = 2;

  const moteBasePositions: FetalRig['moteBasePositions'] = [];
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  for (let i = 0; i < moteCount; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / moteCount);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 1.28 + ((i * 37) % 100) / 145;
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.cos(phi) * 1.05;
    const z = radius * Math.sin(phi) * Math.sin(theta);
    const scale = 0.5 + ((i * 19) % 10) * 0.08;

    moteBasePositions.push({
      x,
      y,
      z,
      speed: 0.32 + ((i * 13) % 7) * 0.07,
      phase: i * 0.73,
      scale,
    });

    dummy.position.set(x, y, z);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    motes.setMatrixAt(i, dummy.matrix);

    tintColor.set(i % 3 === 0 ? '#fff2ee' : i % 3 === 1 ? '#fde3f0' : '#ffffff');
    motes.setColorAt(i, tintColor);
  }
  motes.instanceMatrix.needsUpdate = true;
  if (motes.instanceColor) motes.instanceColor.needsUpdate = true;
  root.add(motes);

  // Soft warm ambient grounding shadow beneath floating baby
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d');
  if (sCtx) {
    const sg = sCtx.createRadialGradient(128, 128, 12, 128, 128, 120);
    sg.addColorStop(0, 'rgba(182, 108, 124, 0.22)');
    sg.addColorStop(0.52, 'rgba(196, 128, 146, 0.08)');
    sg.addColorStop(1, 'rgba(196, 128, 146, 0)');
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 256, 256);
  }
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  disposableTex.push(shadowTex);

  const shadowPlaneGeo = trackGeo(new THREE.PlaneGeometry(3.4, 3.4));
  const shadowPlaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    }),
  );
  const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -1.65;
  root.add(shadowPlane);

  return {
    root,
    babyGroup,
    headGroup,
    torsoGroup,
    leftArmGroup: leftArm.armPivot,
    rightArmGroup: rightArm.armPivot,
    leftHandGroup: leftArm.handGroup,
    rightHandGroup: rightArm.handGroup,
    leftLegGroup: leftLeg.legPivot,
    rightLegGroup: rightLeg.legPivot,
    leftFootGroup: leftLeg.footGroup,
    rightFootGroup: rightLeg.footGroup,
    heartGlow,
    wombShellGroup,
    motes,
    moteBasePositions,
    skinMaterial,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
    },
  };
}

/**
 * Target proportions for a given gestational week (4 to 40).
 */
export function getWeekMorphTargets(week: number) {
  const w = THREE.MathUtils.clamp(week, 4, 40);
  const t = (w - 4) / 36;

  // Smooth natural developmental scaling (keeps baby generously visible at all weeks)
  const overallScale = THREE.MathUtils.lerp(0.56, 1.12, Math.pow(t, 0.72));

  // Head-to-body ratio decreases gradually as limbs and torso fill out
  const headScale = THREE.MathUtils.lerp(1.22, 0.94, Math.pow(t, 0.85));

  // Limbs lengthen and plump gently through second and third trimester
  const limbScale = THREE.MathUtils.lerp(0.58, 1.08, Math.pow(t, 0.68));

  // Torso subcutaneous rounding increases in third trimester
  const torsoWidthScale = THREE.MathUtils.lerp(0.8, 1.1, Math.pow(t, 0.88));

  // Gentle head-down natural tilt late in third trimester (weeks 31–40)
  const headDownProgress = THREE.MathUtils.smoothstep(w, 30, 38);
  const pitchZ = THREE.MathUtils.lerp(-0.14, Math.PI * 0.82, headDownProgress);

  return {
    overallScale,
    headScale,
    limbScale,
    torsoWidthScale,
    pitchZ,
  };
}

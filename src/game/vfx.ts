import * as THREE from 'three';
import { BLOCK_RULER_RINGS, blocksToUnits } from './alcyoneKit';
import type { CrimsonWallState } from './combat';

interface ParticleItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  gravity: number;
  active: boolean;
}

interface SlashArcItem {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
  active: boolean;
}

interface ArcaneBoltItem {
  mesh: THREE.Mesh;
  startX: number;
  startY: number;
  startZ: number;
  endX: number;
  endY: number;
  endZ: number;
  age: number;
  life: number;
  active: boolean;
}

const RUNIC_DOME_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RUNIC_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uExpand;
  uniform float uHitTime;
  uniform vec3 uHitDir;

  varying vec3 vLocalPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vViewDir;

  float hexEdgeDistance(vec2 p) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    vec2 ag = abs(gv);
    float d = max(dot(ag, normalize(vec2(1.0, 1.7320508))), ag.x);
    return 0.5 - d;
  }

  vec2 hexCellId(vec2 p) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    return floor((p - gv) * 2.0 + 0.5);
  }

  void main() {
    if (uExpand <= 0.01) discard;

    vec3 nDir = normalize(vLocalPos);
    float normY = clamp(vLocalPos.y / 5.45, 0.0, 1.0);

    float az = atan(nDir.z, nDir.x);
    float el = asin(clamp(nDir.y, -0.999, 0.999));
    vec2 hexUV = vec2(az * 3.82, el * 5.8);
    float edgeDist = hexEdgeDistance(hexUV);
    vec2 cellId = hexCellId(hexUV);

    float hexLine = 1.0 - smoothstep(0.025, 0.085, edgeDist);
    float hexSubGlow = 1.0 - smoothstep(0.0, 0.24, edgeDist);

    float cellSeed = fract(sin(dot(cellId, vec2(127.1, 311.7))) * 43758.5453);
    float cellShimmer = 0.5 + 0.5 * sin(uTime * 3.2 + cellSeed * 6.2831);

    float ndv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
    float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.35);

    float unfoldBand = smoothstep(0.11, 0.0, abs(normY - uExpand)) * (1.0 - smoothstep(0.92, 1.0, uExpand));

    float hitAge = uTime - uHitTime;
    float impactFlash = 0.0;
    float impactRing = 0.0;
    if (hitAge >= 0.0 && hitAge < 1.05) {
      float angDist = acos(clamp(dot(nDir, normalize(uHitDir)), -1.0, 1.0));
      float waveRadius = hitAge * 2.35;
      float ring = smoothstep(0.24, 0.0, abs(angDist - waveRadius));
      float fade = 1.0 - hitAge / 1.05;
      impactRing = ring * fade * (0.65 + hexLine * 1.4);
      impactFlash = smoothstep(0.55, 0.0, angDist) * exp(-hitAge * 5.2) * (0.4 + hexLine * 1.6);
    }

    vec3 deepGold = vec3(0.88, 0.54, 0.12);
    vec3 brightGold = vec3(1.0, 0.85, 0.42);
    vec3 whiteGold = vec3(1.0, 0.97, 0.84);

    vec3 col = deepGold * (0.14 + 0.12 * cellShimmer + hexSubGlow * 0.25);
    col += brightGold * (hexLine * 0.78 + fresnel * 0.72);
    col += whiteGold * (unfoldBand * 0.95 + impactRing * 1.15 + impactFlash * 1.35);

    float alpha = 0.05 + hexSubGlow * 0.08 + hexLine * 0.38 + fresnel * 0.34;
    alpha += unfoldBand * 0.45 + impactRing * 0.5 + impactFlash * 0.55;
    alpha *= smoothstep(0.0, 0.08, normY) * min(1.0, uExpand * 1.6);

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

const CRIMSON_WALL_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.x * 0.45 + uTime * 3.8) * 0.42 * uv.y;
    float ripple = cos(pos.y * 0.7 - uTime * 5.2) * 0.22 * uv.y;
    pos.z += wave + ripple;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const CRIMSON_WALL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  varying vec2 vUv;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    // Organic heavy shadow-mantle folds (ZERO checkered or striped pink/white pattern!)
    float n1 = vnoise(vec2(vUv.x * 6.5, vUv.y * 2.6 - uTime * 0.55));
    float n2 = vnoise(vec2(vUv.x * 13.0 + n1 * 1.4, vUv.y * 5.2 - uTime * 1.1));
    float clothShade = clamp(n1 * 0.65 + n2 * 0.35, 0.0, 1.0);

    // Tattered upper shadow crest
    float crestMask = smoothstep(0.98, 0.72, vUv.y + (n2 - 0.5) * 0.16);
    float edgeMask = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);

    // Deep obsidian-crimson shadow body (#2b0407 -> #120103) with subtle dark-ruby edge rim
    vec3 abyssShadow = vec3(0.065, 0.008, 0.014);
    vec3 darkMantle = vec3(0.168, 0.016, 0.027); // exact #2b0407
    vec3 subtleRubyEdge = vec3(0.36, 0.035, 0.055);

    vec3 col = mix(abyssShadow, darkMantle, clothShade);
    float borderRim = (1.0 - smoothstep(0.06, 0.18, vUv.x) * smoothstep(0.94, 0.82, vUv.x))
                    + smoothstep(0.74, 0.92, vUv.y) * 0.7;
    col += subtleRubyEdge * clamp(borderRim, 0.0, 1.0) * (0.45 + 0.35 * n2);

    float alpha = (0.86 + clothShade * 0.1) * edgeMask * crestMask * uFade;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.94));
  }
`;

function createRulerLabelTexture(text: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = 'rgba(7, 9, 13, 0.84)';
  ctx.fillRect(6, 10, 244, 44);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 10, 244, 44);

  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentHex;
  ctx.fillText(text, 128, 33);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CombatVfxPool {
  private particles: ParticleItem[] = [];
  private arcs: SlashArcItem[] = [];
  private bolts: ArcaneBoltItem[] = [];
  private disposables: { dispose: () => void }[] = [];

  // Runic Hexagonal Shield (Escudo ENE) meshes & uniforms
  private shieldGroup: THREE.Group;
  private runicFloorMesh: THREE.Mesh;
  private runicOuterRingMesh: THREE.Mesh;
  private hexDomeMesh: THREE.Mesh;
  private domeUniforms: {
    uTime: { value: number };
    uExpand: { value: number };
    uHitTime: { value: number };
    uHitDir: { value: THREE.Vector3 };
  };
  private shieldLight: THREE.PointLight;

  // v5.0: Concentric 3D Block Range Ruler (3, 5, 8.5, 13, 15, 40 Blocos!)
  private blockRulerGroup: THREE.Group;

  // v5.0: 3D Red Blood Trail (Sangramento & Rastro de Caçador)
  private bloodTrailGroup: THREE.Group;
  private bloodRibbonMesh: THREE.Mesh;
  private bloodPools: THREE.Mesh[] = [];

  // v5.0: 3D Muralha Carmesim (6s physical Crimson Cape Wall)
  private crimsonWallGroup: THREE.Group;
  private crimsonWallMesh: THREE.Mesh;
  private crimsonWallUniforms: {
    uTime: { value: number };
    uFade: { value: number };
  };
  private crimsonWallLight: THREE.PointLight;

  // v5.0: Dummy Counter-Attack warning ring
  private dummyCounterRing: THREE.Mesh;

  private vfxTime = 0;

  private matOrange: THREE.MeshBasicMaterial;
  private matGold: THREE.MeshBasicMaterial;
  private matCyan: THREE.MeshBasicMaterial;
  private matDust: THREE.MeshBasicMaterial;
  private matCrimson: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, runicCircleTex: THREE.CanvasTexture) {
    const sparkGeo = new THREE.OctahedronGeometry(0.24, 0);
    const arcGeo = new THREE.RingGeometry(1.05, 2.45, 22, 1, -Math.PI * 0.58, Math.PI * 1.16);
    const boltGeo = new THREE.CylinderGeometry(0.085, 0.19, 2.1, 8);
    boltGeo.rotateX(Math.PI / 2);
    this.disposables.push(sparkGeo, arcGeo, boltGeo);

    this.matOrange = new THREE.MeshBasicMaterial({
      color: 0xff8c2b,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matGold = new THREE.MeshBasicMaterial({
      color: 0xffe078,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matCyan = new THREE.MeshBasicMaterial({
      color: 0x5beeff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.matDust = new THREE.MeshBasicMaterial({
      color: 0xc2b9a5,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.matCrimson = new THREE.MeshBasicMaterial({
      color: 0xd9383a,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(
      this.matOrange,
      this.matGold,
      this.matCyan,
      this.matDust,
      this.matCrimson,
    );

    for (let i = 0; i < 110; i++) {
      const m = new THREE.Mesh(sparkGeo, this.matOrange.clone());
      this.disposables.push(m.material as THREE.Material);
      m.visible = false;
      scene.add(m);
      this.particles.push({
        mesh: m,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.4,
        startScale: 1,
        endScale: 0.1,
        gravity: -10,
        active: false,
      });
    }

    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        arcGeo,
        new THREE.MeshBasicMaterial({
          color: 0xff9b38,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.disposables.push(m.material as THREE.Material);
      m.visible = false;
      scene.add(m);
      this.arcs.push({
        mesh: m,
        age: 0,
        life: 0.28,
        startScale: 0.7,
        endScale: 1.8,
        spinSpeed: 8,
        active: false,
      });
    }

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        boltGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffd27a,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.disposables.push(m.material as THREE.Material);
      m.visible = false;
      scene.add(m);
      this.bolts.push({
        mesh: m,
        startX: 0,
        startY: 0,
        startZ: 0,
        endX: 0,
        endY: 0,
        endZ: 0,
        age: 0,
        life: 0.16,
        active: false,
      });
    }

    // --- RUNIC HEXAGONAL SHIELD VFX (SAMIRA ESCUDO ENE [E]) ---
    this.shieldGroup = new THREE.Group();
    this.shieldGroup.visible = false;
    scene.add(this.shieldGroup);

    const floorGeo = new THREE.PlaneGeometry(12.2, 12.2);
    const floorMat = new THREE.MeshBasicMaterial({
      map: runicCircleTex,
      color: 0xffdf80,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(floorGeo, floorMat);
    this.runicFloorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.runicFloorMesh.rotation.x = -Math.PI / 2;
    this.runicFloorMesh.position.y = 0.14;
    this.shieldGroup.add(this.runicFloorMesh);

    const outerRingGeo = new THREE.RingGeometry(4.85, 5.18, 48);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0xffc654,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(outerRingGeo, outerRingMat);
    this.runicOuterRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
    this.runicOuterRingMesh.rotation.x = -Math.PI / 2;
    this.runicOuterRingMesh.position.y = 0.18;
    this.shieldGroup.add(this.runicOuterRingMesh);

    const domeGeo = new THREE.SphereGeometry(5.4, 40, 26, 0, Math.PI * 2, 0, Math.PI * 0.52);
    this.domeUniforms = {
      uTime: { value: 0 },
      uExpand: { value: 0 },
      uHitTime: { value: -10 },
      uHitDir: { value: new THREE.Vector3(0, 0.45, -1).normalize() },
    };
    const domeMat = new THREE.ShaderMaterial({
      vertexShader: RUNIC_DOME_VERT,
      fragmentShader: RUNIC_DOME_FRAG,
      uniforms: this.domeUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.disposables.push(domeGeo, domeMat);
    this.hexDomeMesh = new THREE.Mesh(domeGeo, domeMat);
    this.hexDomeMesh.position.y = 0.08;
    this.shieldGroup.add(this.hexDomeMesh);

    this.shieldLight = new THREE.PointLight(0xffb845, 0, 24.0, 1.6);
    this.shieldLight.castShadow = false;
    this.shieldLight.position.set(0, 3.2, 0);
    this.shieldGroup.add(this.shieldLight);

    // --- v5.0: CONCENTRIC 3D BLOCK RANGE RULER (3, 5, 8.5, 13, 15, 40 BLOCOS) ---
    this.blockRulerGroup = new THREE.Group();
    this.blockRulerGroup.visible = false;
    scene.add(this.blockRulerGroup);

    const ringSpecs: Record<number, { color: number; hex: string; label: string; xOff: number }> = {
      3: { color: 0x94a3b8, hex: '#e2e8f0', label: '3B', xOff: -3.2 },
      5: { color: 0x38bdf8, hex: '#38bdf8', label: '5B', xOff: 3.2 },
      8.5: { color: 0xf97316, hex: '#fb923c', label: '8.5B GARRAS', xOff: -4.2 },
      13: { color: 0xef4444, hex: '#f87171', label: '13B CAPA Tr.', xOff: 4.5 },
      15: { color: 0xf59e0b, hex: '#fbbf24', label: '15B [Q]', xOff: -4.8 },
      40: { color: 0x22d3ee, hex: '#22d3ee', label: '40B', xOff: 0 },
    };

    for (const blocks of BLOCK_RULER_RINGS) {
      const radius = blocksToUnits(blocks);
      const spec = ringSpecs[blocks] ?? { color: 0xe5c158, hex: '#e5c158', label: `${blocks}B`, xOff: 0 };
      const ringW = blocks >= 40 ? 0.65 : blocks >= 13 ? 0.36 : 0.26;
      const ringGeo = new THREE.RingGeometry(radius - ringW * 0.5, radius + ringW * 0.5, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: blocks >= 40 ? 0.72 : 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.disposables.push(ringGeo, ringMat);
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.42;
      this.blockRulerGroup.add(ringMesh);

      // Crisp floating billboard Sprite label above each ring along the forward -Z sightline!
      const labelTex = createRulerLabelTexture(spec.label, spec.hex);
      const labelMat = new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      this.disposables.push(labelTex, labelMat);
      const labelSprite = new THREE.Sprite(labelMat);
      const sW = blocks >= 13 ? 5.6 : 4.2;
      labelSprite.scale.set(sW, sW * 0.25, 1);
      labelSprite.position.set(spec.xOff, 1.35, -radius);
      labelSprite.renderOrder = 20;
      this.blockRulerGroup.add(labelSprite);
    }

    // --- v5.0: 3D RED BLOOD TRAIL (SANGRAMENTO & RASTRO DE CAÇADOR) ---
    this.bloodTrailGroup = new THREE.Group();
    this.bloodTrailGroup.visible = false;
    scene.add(this.bloodTrailGroup);

    const ribbonGeo = new THREE.PlaneGeometry(1.7, 1.0, 2, 10);
    ribbonGeo.rotateX(-Math.PI / 2);
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0xd90429,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(ribbonGeo, ribbonMat);
    this.bloodRibbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.bloodTrailGroup.add(this.bloodRibbonMesh);

    const poolGeo = new THREE.CircleGeometry(1.05, 16);
    poolGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const pMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xb5061c : 0xff2438,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      this.disposables.push(pMat);
      const pool = new THREE.Mesh(poolGeo, pMat);
      this.bloodTrailGroup.add(pool);
      this.bloodPools.push(pool);
    }
    this.disposables.push(poolGeo);

    // --- v5.0: 3D MURALHA CARMESIM (6s PHYSICAL CRIMSON CAPE BARRIER [W]) ---
    this.crimsonWallGroup = new THREE.Group();
    this.crimsonWallGroup.visible = false;
    scene.add(this.crimsonWallGroup);

    this.crimsonWallUniforms = {
      uTime: { value: 0 },
      uFade: { value: 1 },
    };
    const wallGeo = new THREE.BoxGeometry(18.0, 10.6, 1.6, 24, 10, 1);
    wallGeo.translate(0, 5.3, 0);
    const wallMat = new THREE.ShaderMaterial({
      vertexShader: CRIMSON_WALL_VERT,
      fragmentShader: CRIMSON_WALL_FRAG,
      uniforms: this.crimsonWallUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(wallGeo, wallMat);
    this.crimsonWallMesh = new THREE.Mesh(wallGeo, wallMat);
    this.crimsonWallGroup.add(this.crimsonWallMesh);

    const wallBaseGeo = new THREE.PlaneGeometry(18.8, 3.2);
    wallBaseGeo.rotateX(-Math.PI / 2);
    const wallBaseMat = new THREE.MeshBasicMaterial({
      color: 0x240306,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(wallBaseGeo, wallBaseMat);
    const wallBase = new THREE.Mesh(wallBaseGeo, wallBaseMat);
    wallBase.position.y = 0.22;
    this.crimsonWallGroup.add(wallBase);

    this.crimsonWallLight = new THREE.PointLight(0x6b0b14, 0, 22, 1.6);
    this.crimsonWallLight.castShadow = false;
    this.crimsonWallLight.position.set(0, 4.5, 0);
    this.crimsonWallGroup.add(this.crimsonWallLight);

    // --- v5.0: DUMMY COUNTER-ATTACK TELEGRAPH RING ---
    const counterGeo = new THREE.RingGeometry(2.1, 3.3, 36);
    counterGeo.rotateX(-Math.PI / 2);
    const counterMat = new THREE.MeshBasicMaterial({
      color: 0xff2233,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(counterGeo, counterMat);
    this.dummyCounterRing = new THREE.Mesh(counterGeo, counterMat);
    this.dummyCounterRing.visible = false;
    scene.add(this.dummyCounterRing);
  }

  private allocParticle(): ParticleItem | null {
    for (let i = 0; i < this.particles.length; i++) {
      if (!this.particles[i].active) return this.particles[i];
    }
    return null;
  }

  private allocArc(): SlashArcItem | null {
    for (let i = 0; i < this.arcs.length; i++) {
      if (!this.arcs[i].active) return this.arcs[i];
    }
    return null;
  }

  public updateBlockRuler(
    x: number,
    groundY: number,
    z: number,
    visible: boolean,
    slopePitch = 0,
  ): void {
    this.blockRulerGroup.visible = visible;
    if (!visible) return;
    this.blockRulerGroup.position.set(x, groundY, z);
    // Match exact ascending stone bridge pitch so 8.5B/13B/15B/40B rings ride flush on top of the stone deck!
    this.blockRulerGroup.rotation.set(slopePitch, 0, 0);
  }

  public updateBloodTrail(
    px: number,
    py: number,
    pz: number,
    dx: number,
    dy: number,
    dz: number,
    active: boolean,
  ): void {
    this.bloodTrailGroup.visible = active;
    if (!active) return;

    const midX = (px + dx) * 0.5;
    const midY = (py + dy) * 0.5 + 0.34;
    const midZ = (pz + dz) * 0.5;
    const horizLen = Math.max(1.0, Math.hypot(dx - px, dz - pz));
    const totalLen = Math.hypot(horizLen, dy - py);
    const yaw = Math.atan2(dx - px, dz - pz);
    const pitch = -Math.atan2(dy - py, horizLen);

    this.bloodRibbonMesh.position.set(midX, midY, midZ);
    this.bloodRibbonMesh.rotation.order = 'YXZ';
    this.bloodRibbonMesh.rotation.set(pitch, yaw, 0);
    this.bloodRibbonMesh.scale.set(1 + Math.sin(this.vfxTime * 6.0) * 0.14, 1, totalLen);
    (this.bloodRibbonMesh.material as THREE.MeshBasicMaterial).opacity =
      0.56 + 0.22 * Math.sin(this.vfxTime * 5.2);

    for (let i = 0; i < this.bloodPools.length; i++) {
      const frac = (i + 0.5) / this.bloodPools.length;
      const sway = Math.sin(i * 2.4 + this.vfxTime * 2.2) * 0.65;
      const perpX = Math.cos(yaw);
      const perpZ = -Math.sin(yaw);
      const bx = px + (dx - px) * frac + perpX * sway;
      const bz = pz + (dz - pz) * frac + perpZ * sway;
      const by = py + (dy - py) * frac + 0.36;
      const pulse = 0.65 + 0.35 * Math.sin(this.vfxTime * 4.8 + i * 1.1);
      this.bloodPools[i].position.set(bx, by, bz);
      this.bloodPools[i].scale.setScalar(pulse);
    }
  }

  public updateCrimsonWall(wall: CrimsonWallState, _dt: number): void {
    if (!wall.active || wall.timer <= 0) {
      this.crimsonWallGroup.visible = false;
      this.crimsonWallLight.intensity = 0;
      return;
    }
    this.crimsonWallGroup.visible = true;
    this.crimsonWallGroup.position.set(wall.x, wall.y, wall.z);
    this.crimsonWallGroup.rotation.y = wall.yaw;

    const age = wall.maxDuration - wall.timer;
    const rise = Math.min(1, age / 0.18);
    const fadeOut = Math.min(1, wall.timer / 0.55);
    this.crimsonWallMesh.scale.set(1, 0.25 + rise * 0.75, 1);
    this.crimsonWallUniforms.uTime.value = this.vfxTime;
    this.crimsonWallUniforms.uFade.value = Math.max(0.65, rise) * fadeOut;
    this.crimsonWallLight.intensity = 10.0 * fadeOut;
  }

  public updateDummyCounterRing(x: number, groundY: number, z: number, telegraph: number): void {
    if (telegraph <= 0.01) {
      this.dummyCounterRing.visible = false;
      return;
    }
    this.dummyCounterRing.visible = true;
    this.dummyCounterRing.position.set(x, groundY + 0.34, z);
    const s = 0.65 + telegraph * 1.35;
    this.dummyCounterRing.scale.setScalar(s);
    (this.dummyCounterRing.material as THREE.MeshBasicMaterial).opacity = 0.35 + telegraph * 0.6;
  }

  public spawnAlcyoneSlash(
    x: number,
    y: number,
    z: number,
    yaw: number,
    transformed: boolean,
  ): void {
    const arc = this.allocArc();
    if (arc) {
      arc.active = true;
      arc.age = 0;
      arc.life = transformed ? 0.32 : 0.22;
      arc.startScale = transformed ? 1.1 : 0.75;
      arc.endScale = transformed ? 3.1 : 1.9;
      arc.spinSpeed = transformed ? 12 : 16;
      arc.mesh.position.set(x, y, z);
      arc.mesh.rotation.set(Math.PI / 2 - 0.18, yaw, (Math.random() - 0.5) * 0.5);
      (arc.mesh.material as THREE.MeshBasicMaterial).color.setHex(
        transformed ? 0xd90429 : 0xb8081e,
      );
      (arc.mesh.material as THREE.MeshBasicMaterial).opacity = 0.86;
      arc.mesh.visible = true;
    }

    const count = transformed ? 18 : 12;
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = Math.random() * Math.PI * 2;
      const spd = (transformed ? 5.2 : 3.4) + Math.random() * 3.6;
      p.active = true;
      p.age = 0;
      p.life = 0.26 + Math.random() * 0.2;
      p.mesh.position.set(x, y, z);
      p.vx = Math.cos(a) * spd;
      p.vy = 1.6 + Math.random() * 3.0;
      p.vz = Math.sin(a) * spd;
      p.startScale = transformed ? 1.05 : 0.8;
      p.endScale = 0.08;
      p.gravity = -11;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(
        transformed
          ? i % 3 === 0
            ? 0xa855f7
            : 0xd90429
          : i % 2 === 0
            ? 0xe11d48
            : 0x8f0d1b,
      );
      mat.opacity = 0.88;
      p.mesh.visible = true;
    }
  }

  public spawnTransformationBurst(x: number, y: number, z: number, transformed: boolean): void {
    // Subtle dark-crimson shadow embers (no neon pink/magenta squares!)
    for (let i = 0; i < 16; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = (i / 16) * Math.PI * 2;
      p.active = true;
      p.age = 0;
      p.life = 0.34 + Math.random() * 0.2;
      p.mesh.position.set(x + Math.cos(a) * 1.25, y + 0.5, z + Math.sin(a) * 1.25);
      p.vx = Math.cos(a) * (transformed ? 3.8 : 2.2);
      p.vy = 3.8 + Math.random() * 3.2;
      p.vz = Math.sin(a) * (transformed ? 3.8 : 2.2);
      p.startScale = 0.34;
      p.endScale = 0.05;
      p.gravity = -5.2;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(i % 2 === 0 ? 0x5c0912 : 0x2b0407);
      mat.opacity = 0.65;
      p.mesh.visible = true;
    }
  }

  public spawnShadowTrail(x: number, y: number, z: number): void {
    for (let i = 0; i < 6; i++) {
      const p = this.allocParticle();
      if (!p) break;
      p.active = true;
      p.age = 0;
      p.life = 0.28 + Math.random() * 0.16;
      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.9,
        y + 0.6 + Math.random() * 2.2,
        z + (Math.random() - 0.5) * 0.9,
      );
      p.vx = (Math.random() - 0.5) * 1.8;
      p.vy = 1.2 + Math.random() * 1.4;
      p.vz = (Math.random() - 0.5) * 1.8;
      p.startScale = 1.15;
      p.endScale = 0.1;
      p.gravity = -1.5;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(i % 2 === 0 ? 0xff1e32 : 0x2a0912);
      mat.opacity = 0.9;
      p.mesh.visible = true;
    }
  }

  public spawnHealBurst(x: number, y: number, z: number): void {
    for (let i = 0; i < 12; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = (i / 12) * Math.PI * 2;
      p.active = true;
      p.age = 0;
      p.life = 0.45 + Math.random() * 0.2;
      p.mesh.position.set(x + Math.cos(a) * 1.3, y + 0.4, z + Math.sin(a) * 1.3);
      p.vx = Math.cos(a) * 0.6;
      p.vy = 4.6 + Math.random() * 2.4;
      p.vz = Math.sin(a) * 0.6;
      p.startScale = 0.85;
      p.endScale = 0.12;
      p.gravity = -1.5;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(0x34d399);
      mat.opacity = 0.92;
      p.mesh.visible = true;
    }
  }

  public updateRunicShield(
    x: number,
    groundY: number,
    z: number,
    expand: number,
    dt: number,
  ): void {
    this.vfxTime += dt;
    this.domeUniforms.uTime.value = this.vfxTime;
    this.domeUniforms.uExpand.value = expand;

    if (expand <= 0.01) {
      this.shieldGroup.visible = false;
      this.shieldLight.intensity = 0;
      return;
    }

    this.shieldGroup.visible = true;
    this.shieldGroup.position.set(x, groundY, z);

    const floorScale = 0.25 + expand * 0.75;
    this.runicFloorMesh.scale.set(floorScale, floorScale, 1);
    this.runicFloorMesh.rotation.z = this.vfxTime * 0.55;
    (this.runicFloorMesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.95, expand * 1.15);

    this.runicOuterRingMesh.scale.set(floorScale, floorScale, 1);
    this.runicOuterRingMesh.rotation.z = -this.vfxTime * 0.85;
    (this.runicOuterRingMesh.material as THREE.MeshBasicMaterial).opacity = expand * 0.65;

    const domeScale = 0.25 + expand * 0.75;
    const pulse = 1.0 + Math.sin(this.vfxTime * 4.2) * 0.012;
    this.hexDomeMesh.scale.set(domeScale * pulse, domeScale * pulse, domeScale * pulse);
    this.shieldLight.intensity = expand * 18.0;
  }

  public spawnShieldConjureBurst(x: number, y: number, z: number): void {
    for (let i = 0; i < 20; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = (i / 20) * Math.PI * 2;
      const r = 4.5;
      p.active = true;
      p.age = 0;
      p.life = 0.45 + Math.random() * 0.25;
      p.mesh.position.set(x + Math.cos(a) * r, y + 0.25, z + Math.sin(a) * r);
      p.vx = Math.cos(a) * 1.4;
      p.vy = 6.2 + Math.random() * 4.5;
      p.vz = Math.sin(a) * 1.4;
      p.startScale = 1.05;
      p.endScale = 0.1;
      p.gravity = -5.2;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(i % 2 === 0 ? 0xffe48a : 0xffa834);
      mat.opacity = 0.95;
      p.mesh.visible = true;
    }
  }

  public spawnShieldDeflection(
    playerX: number,
    playerY: number,
    playerZ: number,
    hitX: number,
    hitY: number,
    hitZ: number,
    dirX: number,
    dirZ: number,
  ): void {
    this.domeUniforms.uHitTime.value = this.vfxTime;
    this.domeUniforms.uHitDir.value
      .set(hitX - playerX, hitY - (playerY + 1.0), hitZ - playerZ)
      .normalize();

    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) {
        b.active = true;
        b.age = 0;
        b.life = 0.16;
        b.startX = hitX + dirX * 12.5;
        b.startY = hitY + 2.2;
        b.startZ = hitZ + dirZ * 12.5;
        b.endX = hitX;
        b.endY = hitY;
        b.endZ = hitZ;
        b.mesh.position.set(b.startX, b.startY, b.startZ);
        b.mesh.lookAt(hitX, hitY, hitZ);
        b.mesh.visible = true;
        break;
      }
    }

    const ring = this.allocArc();
    if (ring) {
      ring.active = true;
      ring.age = 0;
      ring.life = 0.34;
      ring.startScale = 0.25;
      ring.endScale = 1.65;
      ring.spinSpeed = 6;
      ring.mesh.position.set(hitX, hitY, hitZ);
      ring.mesh.lookAt(hitX + dirX, hitY + 0.2, hitZ + dirZ);
      (ring.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xffe17a);
      (ring.mesh.material as THREE.MeshBasicMaterial).opacity = 0.96;
      ring.mesh.visible = true;
    }

    for (let i = 0; i < 24; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const spread = (Math.random() - 0.5) * 1.4;
      const spd = 2.8 + Math.random() * 5.2;
      p.active = true;
      p.age = 0;
      p.life = 0.32 + Math.random() * 0.28;
      p.mesh.position.set(hitX, hitY, hitZ);
      p.vx = dirX * spd + Math.cos(spread * 4) * 2.2;
      p.vy = 1.6 + Math.random() * 3.2;
      p.vz = dirZ * spd + Math.sin(spread * 4) * 2.2;
      p.startScale = 0.95;
      p.endScale = 0.05;
      p.gravity = -11;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(i % 3 === 0 ? 0xffffff : i % 2 === 0 ? 0xffdc70 : 0xff9a28);
      mat.opacity = 0.98;
      p.mesh.visible = true;
    }
  }

  public spawnKineticImpact(x: number, y: number, z: number, heavy = false): void {
    const count = heavy ? 18 : 11;
    for (let i = 0; i < count; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * 2.8;
      const spd = (heavy ? 4.4 : 3.2) + Math.random() * 3.4;
      p.active = true;
      p.age = 0;
      p.life = 0.25 + Math.random() * 0.22;
      p.mesh.position.set(x, y, z);
      p.vx = Math.cos(angle) * spd;
      p.vy = elev + 1.8;
      p.vz = Math.sin(angle) * spd;
      p.startScale = heavy ? 1.25 : 0.9;
      p.endScale = 0.06;
      p.gravity = -12;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(i % 3 === 0 ? 0xffd570 : 0xff7b1f);
      mat.opacity = 0.95;
      p.mesh.visible = true;
    }

    const arc = this.allocArc();
    if (arc) {
      arc.active = true;
      arc.age = 0;
      arc.life = heavy ? 0.28 : 0.2;
      arc.startScale = 0.35;
      arc.endScale = heavy ? 1.8 : 1.15;
      arc.spinSpeed = heavy ? 11 : 7;
      arc.mesh.position.set(x, y, z);
      arc.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      (arc.mesh.material as THREE.MeshBasicMaterial).color.setHex(heavy ? 0xffa63d : 0xff7c24);
      (arc.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
      arc.mesh.visible = true;
    }
  }

  public spawnKickWindArc(x: number, y: number, z: number, yaw: number, aerial = false): void {
    const arc = this.allocArc();
    if (arc) {
      arc.active = true;
      arc.age = 0;
      arc.life = 0.3;
      arc.startScale = 0.8;
      arc.endScale = aerial ? 2.1 : 1.7;
      arc.spinSpeed = 14;
      arc.mesh.position.set(x, y, z);
      arc.mesh.rotation.set(Math.PI / 2 - (aerial ? 0.28 : 0.14), yaw, 0);
      (arc.mesh.material as THREE.MeshBasicMaterial).color.setHex(aerial ? 0x62f2ff : 0xd6f4ff);
      (arc.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
      arc.mesh.visible = true;
    }

    for (let i = 0; i < 9; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = yaw + (i / 9) * Math.PI * 1.4 - 0.7;
      p.active = true;
      p.age = 0;
      p.life = 0.26 + Math.random() * 0.14;
      p.mesh.position.set(x + Math.sin(a) * 0.85, y + (Math.random() - 0.5) * 0.3, z + Math.cos(a) * 0.85);
      p.vx = Math.sin(a) * 3.8;
      p.vy = 0.5 + Math.random() * 1.2;
      p.vz = Math.cos(a) * 3.8;
      p.startScale = 0.75;
      p.endScale = 0.05;
      p.gravity = -3;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(aerial ? 0x5beeff : 0xe4f7ff);
      mat.opacity = 0.85;
      p.mesh.visible = true;
    }
  }

  public spawnRollTrail(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    for (let i = 0; i < 6; i++) {
      const p = this.allocParticle();
      if (!p) break;
      p.active = true;
      p.age = 0;
      p.life = 0.3 + Math.random() * 0.18;
      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.5,
        y + 0.18 + Math.random() * 0.4,
        z + (Math.random() - 0.5) * 0.5,
      );
      p.vx = -dirX * (1.2 + Math.random() * 1.5) + (Math.random() - 0.5) * 0.9;
      p.vy = 0.9 + Math.random() * 1.1;
      p.vz = -dirZ * (1.2 + Math.random() * 1.5) + (Math.random() - 0.5) * 0.9;
      p.startScale = 0.85;
      p.endScale = 0.12;
      p.gravity = -2.2;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(i % 2 === 0 ? 0xb52b34 : 0x9aa4a0);
      mat.opacity = 0.75;
      p.mesh.visible = true;
    }
  }

  public spawnDustPuff(x: number, y: number, z: number): void {
    for (let i = 0; i < 8; i++) {
      const p = this.allocParticle();
      if (!p) break;
      const a = (i / 8) * Math.PI * 2;
      p.active = true;
      p.age = 0;
      p.life = 0.32 + Math.random() * 0.14;
      p.mesh.position.set(x + Math.cos(a) * 0.25, y + 0.08, z + Math.sin(a) * 0.25);
      p.vx = Math.cos(a) * 2.1;
      p.vy = 0.85 + Math.random() * 0.7;
      p.vz = Math.sin(a) * 2.1;
      p.startScale = 0.8;
      p.endScale = 1.45;
      p.gravity = -1.6;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(0xb8b29e);
      mat.opacity = 0.52;
      p.mesh.visible = true;
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 9;
      const s = p.startScale + (p.endScale - p.startScale) * t;
      p.mesh.scale.setScalar(s);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.92;
    }

    for (let i = 0; i < this.arcs.length; i++) {
      const a = this.arcs[i];
      if (!a.active) continue;
      a.age += dt;
      if (a.age >= a.life) {
        a.active = false;
        a.mesh.visible = false;
        continue;
      }
      const t = a.age / a.life;
      const s = a.startScale + (a.endScale - a.startScale) * t;
      a.mesh.scale.setScalar(s);
      a.mesh.rotation.z += a.spinSpeed * dt;
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
    }

    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      const t = b.age / b.life;
      b.mesh.position.set(
        b.startX + (b.endX - b.startX) * t,
        b.startY + (b.endY - b.startY) * t,
        b.startZ + (b.endZ - b.startZ) * t,
      );
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t * 0.5;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

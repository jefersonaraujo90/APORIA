import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw } from 'lucide-react';
import {
  PSX_WEAPON_FINISHES,
  type PsxWeapon3DModelSpec,
  type PsxWeaponFinishId,
} from '../../data/psxAssets';
import type { AporiaGithubWeapon3DSpec } from '../../data/aporiaGithubPack';

export type UnifiedWeapon3DViewerSpec = PsxWeapon3DModelSpec | AporiaGithubWeapon3DSpec;

function isGithubWeaponSpec(spec: UnifiedWeapon3DViewerSpec): spec is AporiaGithubWeapon3DSpec {
  return 'modelUrl' in spec;
}

export interface PsxWeaponViewer3DProps {
  modelSpec: UnifiedWeapon3DViewerSpec;
  weaponName: string;
  finishId: PsxWeaponFinishId;
  onSelectFinish: (id: PsxWeaponFinishId) => void;
}

function detectSoftwareWebGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const PsxWeaponViewer3D: React.FC<PsxWeaponViewer3DProps> = ({
  modelSpec,
  weaponName,
  finishId,
  onSelectFinish,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  const finishRef = useRef<PsxWeaponFinishId>(finishId);
  const specRef = useRef<UnifiedWeapon3DViewerSpec>(modelSpec);
  const applyFinishRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    finishRef.current = finishId;
    applyFinishRef.current?.();
  }, [finishId]);

  useEffect(() => {
    specRef.current = modelSpec;
  }, [modelSpec]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;
    let frameId = 0;
    const isSoftwareGl = detectSoftwareWebGl();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));

    const w = Math.max(240, mount.clientWidth);
    const h = Math.max(180, mount.clientHeight);
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c131f);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 40);
    camera.position.set(0, 0.42, 4.15);
    camera.lookAt(0, 0.04, 0);

    // 3-point warm/cool studio lighting rig
    const hemi = new THREE.HemisphereLight(0xb2cde6, 0x1d2028, 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe8c6, 2.0);
    key.position.set(3.5, 4.2, 4.4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x5ec8f2, 1.2);
    rim.position.set(-4.0, 2.0, -3.5);
    scene.add(rim);

    // Subtle gothic turntable ring & radial contact shadow
    const ringGeo = new THREE.RingGeometry(0.84, 0.92, 40);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xebd084,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.82;
    scene.add(ring);

    const shadowGeo = new THREE.CircleGeometry(0.9, 32);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.position.y = -0.84;
    scene.add(shadowPlane);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const weaponMats: THREE.MeshStandardMaterial[] = [];
    const texLoader = new THREE.TextureLoader();

    let rotY = modelSpec.showcaseRotation[1];
    let rotX = modelSpec.showcaseRotation[0];
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    let renderQueued = false;

    function drawNow() {
      if (disposed) return;
      renderQueued = false;
      pivot.rotation.y = rotY;
      pivot.rotation.x = rotX;
      renderer.render(scene, camera);
    }

    function requestRender() {
      if (disposed || renderQueued) return;
      renderQueued = true;
      frameId = requestAnimationFrame(drawNow);
    }

    const modelUrl = isGithubWeaponSpec(modelSpec) ? modelSpec.modelUrl : modelSpec.fbxUrl;
    const isGlb = isGithubWeaponSpec(modelSpec) && modelSpec.format === 'glb';
    const overrideTexUrl = isGithubWeaponSpec(modelSpec)
      ? modelSpec.textureUrl ?? null
      : modelSpec.textureUrl;
    const bloodTexUrl = isGithubWeaponSpec(modelSpec) ? null : modelSpec.bloodTextureUrl ?? null;
    const orientationKind = isGithubWeaponSpec(modelSpec) ? 'generic' : modelSpec.orientationKind;

    const wTex = overrideTexUrl
      ? texLoader.load(overrideTexUrl, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.magFilter = THREE.NearestFilter;
          t.needsUpdate = true;
          requestRender();
        })
      : null;
    const bloodTex = bloodTexUrl
      ? texLoader.load(bloodTexUrl, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.magFilter = THREE.NearestFilter;
          t.needsUpdate = true;
          requestRender();
        })
      : null;

    function applyFinish() {
      const fin =
        PSX_WEAPON_FINISHES.find((f) => f.id === finishRef.current) ?? PSX_WEAPON_FINISHES[0];
      const useBloodTex = finishRef.current === 'carmesim' && Boolean(bloodTex);
      for (const m of weaponMats) {
        if (!isGlb) {
          m.map = useBloodTex && bloodTex ? bloodTex : wTex;
        }
        m.color.setHex(useBloodTex ? 0xffffff : fin.colorTint);
        m.metalness = isGlb ? Math.min(0.85, fin.metalness * 0.75) : fin.metalness;
        m.roughness = fin.roughness;
        m.emissive.setHex(fin.emissive);
        m.emissiveIntensity = fin.emissiveIntensity;
        m.needsUpdate = true;
      }
      requestRender();
    }
    applyFinishRef.current = applyFinish;

    const mountNormalizedMeshes = (primaryObj: THREE.Object3D, preserveEmbeddedMaps: boolean) => {
      if (disposed) return;
      primaryObj.updateMatrixWorld(true);

      const fin =
        PSX_WEAPON_FINISHES.find((f) => f.id === finishRef.current) ?? PSX_WEAPON_FINISHES[0];
      const useBloodTex = finishRef.current === 'carmesim' && Boolean(bloodTex);

      const rotMat = new THREE.Matrix4();
      if (orientationKind === 'revolver') {
        rotMat.makeRotationX(-Math.PI / 2);
      } else if (orientationKind === 'sword') {
        rotMat.makeRotationZ(Math.PI);
      }

      const bakedItems: { geo: THREE.BufferGeometry; embeddedMap: THREE.Texture | null }[] = [];
      const combinedBox = new THREE.Box3();
      primaryObj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh || !mesh.geometry) return;
        const geo = mesh.geometry.clone();
        geo.applyMatrix4(mesh.matrixWorld);
        geo.applyMatrix4(rotMat);
        geo.computeBoundingBox();
        if (geo.boundingBox && !geo.boundingBox.isEmpty()) {
          combinedBox.union(geo.boundingBox);
          const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const origMap =
            preserveEmbeddedMaps && origMat && 'map' in origMat
              ? ((origMat as THREE.MeshStandardMaterial).map ?? null)
              : null;
          if (origMap) {
            origMap.colorSpace = THREE.SRGBColorSpace;
            origMap.magFilter = THREE.NearestFilter;
          }
          bakedItems.push({ geo, embeddedMap: origMap });
        } else {
          geo.dispose();
        }
      });

      const size = combinedBox.getSize(new THREE.Vector3());
      const center = combinedBox.getCenter(new THREE.Vector3());
      const maxDim = Math.max(0.01, size.x, size.y, size.z);
      const targetSpan = Math.min(2.25, modelSpec.showcaseScale * 0.86);
      const scale = targetSpan / maxDim;

      const weaponGroup = new THREE.Group();
      for (const { geo, embeddedMap } of bakedItems) {
        geo.translate(-center.x, -center.y, -center.z);
        geo.scale(scale, scale, scale);
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();

        const resolvedMap = preserveEmbeddedMaps
          ? embeddedMap ?? wTex
          : useBloodTex && bloodTex
            ? bloodTex
            : wTex;

        const std = new THREE.MeshStandardMaterial({
          map: resolvedMap ?? undefined,
          color: new THREE.Color(useBloodTex ? 0xffffff : fin.colorTint),
          metalness: preserveEmbeddedMaps ? Math.min(0.85, fin.metalness * 0.75) : fin.metalness,
          roughness: fin.roughness,
          emissive: new THREE.Color(fin.emissive),
          emissiveIntensity: fin.emissiveIntensity,
          side: THREE.DoubleSide,
        });
        weaponMats.push(std);
        const cleanMesh = new THREE.Mesh(geo, std);
        cleanMesh.frustumCulled = false;
        weaponGroup.add(cleanMesh);
      }

      weaponGroup.position.set(0, 0.08, 0);

      const tiltWrap = new THREE.Group();
      tiltWrap.rotation.z = modelSpec.showcaseRotation[2];
      tiltWrap.add(weaponGroup);
      pivot.add(tiltWrap);
      setLoaded(true);
      drawNow();
    };

    setLoaded(false);
    if (isGlb) {
      const gltfLoader = new GLTFLoader();
      gltfLoader.load(
        modelUrl,
        (gltf) => {
          mountNormalizedMeshes(gltf.scene, true);
        },
        undefined,
        (err) => {
          console.warn('3D GLB weapon load failed:', err);
        },
      );
    } else {
      const loader = new FBXLoader();
      loader.load(
        modelUrl,
        (fbx) => {
          if (disposed) return;
          fbx.updateMatrixWorld(true);
          const primaryObj =
            orientationKind === 'revolver'
              ? fbx.getObjectByName('Cylinder001') ?? fbx
              : orientationKind === 'sword'
                ? fbx.getObjectByName('Sword') ?? fbx
                : fbx;
          mountNormalizedMeshes(primaryObj, false);
        },
        undefined,
        (err) => {
          console.warn('PSX 3D weapon load failed:', err);
        },
      );
    }

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.012;
      rotX = Math.max(-0.8, Math.min(0.8, rotX + dy * 0.01));
      requestRender();
    };
    const onUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    // Gentle idle turntable on GPU (on-demand crisp pose on software WebGL)
    let spinId = 0;
    if (!isSoftwareGl) {
      let prev = performance.now();
      const spin = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        if (!dragging) {
          rotY += dt * 0.42;
          drawNow();
        }
        spinId = requestAnimationFrame(spin);
      };
      spinId = requestAnimationFrame(spin);
    }

    const resizeObs = new ResizeObserver(() => {
      if (disposed || !mount) return;
      const nw = Math.max(240, mount.clientWidth);
      const nh = Math.max(180, mount.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      drawNow();
    });
    resizeObs.observe(mount);

    drawNow();

    return () => {
      disposed = true;
      applyFinishRef.current = null;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(spinId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      ringGeo.dispose();
      ringMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      wTex?.dispose();
      bloodTex?.dispose();
      envTex.dispose();
      weaponMats.forEach((m) => m.dispose());
      pivot.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry?.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [modelSpec.weaponId, modelSpec.showcaseScale]);

  return (
    <div
      data-testid="psx-weapon-viewer-3d"
      className="relative w-full h-full bg-[#0c131f] overflow-hidden select-none"
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left 3D PSX Badge */}
      <div className="pointer-events-none absolute top-2 left-2 z-10 px-2.5 py-0.5 bg-[#0a1019]/90 border border-[#ebd084] flex items-center gap-1.5">
        <RotateCw className="w-3.5 h-3.5 text-[#ebd084]" />
        <span className="text-[13px] font-bold text-[#ebd084] uppercase">
          Modelo 3D PSX · Arraste 360°
        </span>
      </div>

      {!loaded ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0c131f]/80">
          <span className="rpg-label text-[14px]">Carregando {weaponName}...</span>
        </div>
      ) : null}

      {/* Compact Single-Row Finish / Color Tint Swatches */}
      <div className="absolute bottom-1.5 left-1.5 right-1.5 z-10 flex items-center justify-between gap-1.5 bg-[#0a1019]/92 border border-[#6e8191] px-2 py-1">
        <span className="text-[12px] font-bold text-[#ebd084] uppercase shrink-0">
          Cor:
        </span>
        <div className="flex items-center gap-1 flex-nowrap overflow-x-auto">
          {PSX_WEAPON_FINISHES.map((fin) => {
            const active = finishId === fin.id;
            const shortLabel =
              fin.id === 'oxidado'
                ? 'Original'
                : fin.id === 'aco_gotico'
                  ? 'Aço'
                  : fin.id === 'ouro_velho'
                    ? 'Ouro'
                    : 'Carmesim';
            return (
              <button
                key={fin.id}
                type="button"
                data-testid={`weapon-finish-${fin.id}`}
                title={fin.label}
                onClick={() => onSelectFinish(fin.id)}
                className={`px-2 py-0.5 border text-[12px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#254473] border-[#ebd084] text-white'
                    : 'bg-[#121a28] border-[#526577] text-[#c7d4e2] hover:border-[#ebd084]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 inline-block border border-white/50 shrink-0"
                  style={{ backgroundColor: fin.swatchHex }}
                />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

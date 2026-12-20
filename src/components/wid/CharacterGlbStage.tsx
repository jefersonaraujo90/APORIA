import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Activity,
  Box,
  Image as ImageIcon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  APOSE_ARM_OFFSETS,
  classifyHumanoidBoneRole,
  COMBAT_STANCE_OFFSETS,
  computeDownwardArmAxis,
  computeModelFraming,
  evaluateSubtleLifeFrame,
  isEyeBlinkMorphName,
  NATURAL_POSE_ARM_OFFSETS,
  selectDefaultShowcaseClipIndex,
  type HumanoidRigRole,
  type ShowcasePoseMode,
} from '../../game/characterGlbRig';

export interface CharacterGlbStageProps {
  glbUrl: string;
  characterName: string;
  fileName?: string;
  onSwitchTo2D: () => void;
  onRequestUploadGlb: () => void;
}

interface MappedBoneEntry {
  bone: THREE.Object3D;
  restQuat: THREE.Quaternion;
  /** Precomputed local-space downward relaxation quaternion (guaranteed to move arms toward -Y) */
  naturalPoseQuat?: THREE.Quaternion;
  /** Precomputed local-space symmetric 45-degree A-Pose quaternion */
  aposeQuat?: THREE.Quaternion;
  /** Precomputed local-space combat guard arm quaternion */
  combatPoseQuat?: THREE.Quaternion;
}

interface BlinkTargetEntry {
  mesh: THREE.Mesh;
  index: number;
  baseWeight: number;
}

interface ClipOption {
  index: number;
  name: string;
}

const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _deltaQuat = new THREE.Quaternion();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _axisVec = new THREE.Vector3();
const _invWorldQuat = new THREE.Quaternion();

function detectSoftwareWebGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
    grad.addColorStop(0.55, 'rgba(5, 10, 18, 0.34)');
    grad.addColorStop(1, 'rgba(5, 10, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObject3DResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of materials) {
      if (!mat) continue;
      for (const value of Object.values(mat)) {
        if (value && typeof value === 'object' && 'isTexture' in value) {
          (value as THREE.Texture).dispose();
        }
      }
      mat.dispose();
    }
  });
}

function precomputeDownwardArmPoseQuats(
  mapped: Partial<Record<HumanoidRigRole, MappedBoneEntry>>,
): void {
  const armSpecs: Array<{
    upper: HumanoidRigRole;
    lower: HumanoidRigRole;
    shoulder: HumanoidRigRole;
  }> = [
    { upper: 'leftUpperArm', lower: 'leftForeArm', shoulder: 'leftShoulder' },
    { upper: 'rightUpperArm', lower: 'rightForeArm', shoulder: 'rightShoulder' },
  ];

  for (const spec of armSpecs) {
    const upperEntry = mapped[spec.upper];
    const lowerEntry = mapped[spec.lower];
    if (!upperEntry || !lowerEntry) continue;

    upperEntry.bone.getWorldPosition(_vecA);
    lowerEntry.bone.getWorldPosition(_vecB);
    const dist = _vecA.distanceTo(_vecB);
    if (dist < 0.001) continue;

    const dy = _vecB.y - _vecA.y;
    // Only relax arms that are pointing roughly sideways (T-Pose); skip already-relaxed A-pose/down arms
    if (Math.abs(dy) >= dist * 0.38) continue;

    const worldAxis = computeDownwardArmAxis({
      x: _vecB.x - _vecA.x,
      y: dy,
      z: _vecB.z - _vecA.z,
    });
    if (!worldAxis) continue;

    // Convert world downward axis into the upper arm's parent local coordinate space
    const parent = upperEntry.bone.parent;
    if (parent) {
      parent.getWorldQuaternion(_invWorldQuat).invert();
    } else {
      _invWorldQuat.identity();
    }
    _axisVec.set(worldAxis.x, worldAxis.y, worldAxis.z).applyQuaternion(_invWorldQuat).normalize();
    const downQ = new THREE.Quaternion().setFromAxisAngle(
      _axisVec,
      NATURAL_POSE_ARM_OFFSETS.upperArmDownRad,
    );
    upperEntry.naturalPoseQuat = downQ.multiply(upperEntry.restQuat.clone());

    const aposeQ = new THREE.Quaternion().setFromAxisAngle(
      _axisVec,
      APOSE_ARM_OFFSETS.upperArmDownRad,
    );
    upperEntry.aposeQuat = aposeQ.multiply(upperEntry.restQuat.clone());

    const combatQ = new THREE.Quaternion().setFromAxisAngle(
      _axisVec,
      COMBAT_STANCE_OFFSETS.upperArmDownRad,
    );
    upperEntry.combatPoseQuat = combatQ.multiply(upperEntry.restQuat.clone());

    const shoulderEntry = mapped[spec.shoulder];
    if (shoulderEntry) {
      const shParent = shoulderEntry.bone.parent;
      if (shParent) {
        shParent.getWorldQuaternion(_invWorldQuat).invert();
      } else {
        _invWorldQuat.identity();
      }
      _axisVec
        .set(worldAxis.x, worldAxis.y, worldAxis.z)
        .applyQuaternion(_invWorldQuat)
        .normalize();
      const shDownQ = new THREE.Quaternion().setFromAxisAngle(
        _axisVec,
        NATURAL_POSE_ARM_OFFSETS.shoulderDownRad,
      );
      shoulderEntry.naturalPoseQuat = shDownQ.multiply(shoulderEntry.restQuat.clone());

      const shAposeQ = new THREE.Quaternion().setFromAxisAngle(
        _axisVec,
        APOSE_ARM_OFFSETS.shoulderDownRad,
      );
      shoulderEntry.aposeQuat = shAposeQ.multiply(shoulderEntry.restQuat.clone());

      const shCombatQ = new THREE.Quaternion().setFromAxisAngle(
        _axisVec,
        COMBAT_STANCE_OFFSETS.shoulderDownRad,
      );
      shoulderEntry.combatPoseQuat = shCombatQ.multiply(shoulderEntry.restQuat.clone());
    }
  }
}

export const CharacterGlbStage: React.FC<CharacterGlbStageProps> = ({
  glbUrl,
  characterName,
  fileName,
  onSwitchTo2D,
  onRequestUploadGlb,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [poseMode, setPoseMode] = useState<ShowcasePoseMode>('natural');
  const [clipOptions, setClipOptions] = useState<ClipOption[]>([]);
  const [activeClipIndex, setActiveClipIndex] = useState<number>(-1);
  const [subtleLifeEnabled, setSubtleLifeEnabled] = useState<boolean>(true);
  const [autoRotateEnabled, setAutoRotateEnabled] = useState<boolean>(false);
  const [rigSummary, setRigSummary] = useState<{ bones: number; blinkMorphs: number }>({
    bones: 0,
    blinkMorphs: 0,
  });

  // Mutable refs so React UI toggles never tear down the WebGLRenderer
  const poseModeRef = useRef<ShowcasePoseMode>(poseMode);
  const activeClipIndexRef = useRef<number>(activeClipIndex);
  const subtleLifeRef = useRef<boolean>(subtleLifeEnabled);
  const autoRotateRef = useRef<boolean>(autoRotateEnabled);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const syncClipFnRef = useRef<((mode: ShowcasePoseMode, clipIdx: number) => void) | null>(null);
  const requestRenderFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    poseModeRef.current = poseMode;
    activeClipIndexRef.current = activeClipIndex;
    syncClipFnRef.current?.(poseMode, activeClipIndex);
    requestRenderFnRef.current?.();
  }, [poseMode, activeClipIndex]);

  useEffect(() => {
    subtleLifeRef.current = subtleLifeEnabled;
    requestRenderFnRef.current?.();
  }, [subtleLifeEnabled]);

  useEffect(() => {
    autoRotateRef.current = autoRotateEnabled;
    requestRenderFnRef.current?.();
  }, [autoRotateEnabled]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    setStatus('loading');
    setErrorText(null);
    setClipOptions([]);
    setActiveClipIndex(-1);
    setRigSummary({ bones: 0, blinkMorphs: 0 });

    const isSoftwareGl = detectSoftwareWebGl();
    const width = Math.max(240, container.clientWidth || 480);
    const height = Math.max(320, container.clientHeight || 640);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setStatus('error');
      setErrorText('WebGL indisponível neste navegador para exibir o modelo 3D.');
      return;
    }

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural Studio Environment Map for authentic PBR metallic/armor reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.08, 45);
    camera.position.set(0, 1.15, 3.15);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.65;
    controls.minPolarAngle = 0.22;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.target.set(0, 1.05, 0);
    controls.update();

    // 3-Point Dark Fantasy Studio Rig (identical intensities across GPU & software WebGL)
    const hemiLight = new THREE.HemisphereLight(0xaad2f5, 0x1a1f2b, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffedd4, 1.9);
    keyLight.position.set(2.4, 3.8, 3.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -0.4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x68c4ff, 1.18);
    rimLight.position.set(-2.6, 2.5, -2.8);
    scene.add(rimLight);

    const warmFill = new THREE.DirectionalLight(0xe59a38, 0.44);
    warmFill.position.set(-1.8, 0.8, 2.2);
    scene.add(warmFill);

    // Soft radial contact shadow disc under the character's feet
    const contactShadowTex = createRadialContactShadowTexture();
    const contactShadowGeo = new THREE.CircleGeometry(0.72, 36);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.004;
    scene.add(contactShadow);

    // Shadow catcher ground plane on GPU for subtle cast shadows
    const shadowCatcherGeo = new THREE.PlaneGeometry(4.5, 4.5);
    const shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.28 });
    const shadowCatcher = new THREE.Mesh(shadowCatcherGeo, shadowCatcherMat);
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = 0.002;
    shadowCatcher.receiveShadow = !isSoftwareGl;
    scene.add(shadowCatcher);

    // Loaded model state
    let modelGroup: THREE.Group | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let loadedClips: THREE.AnimationClip[] = [];
    let currentAction: THREE.AnimationAction | null = null;
    let mappedBones: Partial<Record<HumanoidRigRole, MappedBoneEntry>> = {};
    let blinkTargets: BlinkTargetEntry[] = [];
    let hasMappedSpine = false;
    let baseModelScale = 1;

    // Default camera anchor for smooth reset
    const defaultCamPos = new THREE.Vector3(0, 1.15, 4.35);
    const defaultTarget = new THREE.Vector3(0, 0.96, 0);
    let resettingCamera = false;

    const resetBonesToRest = () => {
      for (const entry of Object.values(mappedBones)) {
        if (!entry) continue;
        entry.bone.quaternion.copy(entry.restQuat);
      }
      if (modelGroup) {
        modelGroup.scale.setScalar(baseModelScale);
      }
    };

    const syncClipPlayback = (mode: ShowcasePoseMode, clipIdx: number) => {
      if (!mixer) return;
      if (mode === 'clip' && clipIdx >= 0 && clipIdx < loadedClips.length) {
        const nextClip = loadedClips[clipIdx];
        const nextAction = mixer.clipAction(nextClip);
        if (currentAction !== nextAction) {
          nextAction.reset();
          nextAction.setLoop(THREE.LoopRepeat, Infinity);
          nextAction.play();
          if (currentAction) {
            currentAction.crossFadeTo(nextAction, 0.3, false);
          }
          currentAction = nextAction;
        }
        currentAction.paused = !subtleLifeRef.current;
      } else {
        if (currentAction) {
          currentAction.stop();
          currentAction = null;
        }
        mixer.stopAllAction();
        resetBonesToRest();
      }
    };
    syncClipFnRef.current = syncClipPlayback;

    const applyBoneOffset = (
      role: HumanoidRigRole,
      rx: number,
      ry: number,
      rz: number,
      additive = false,
    ) => {
      const entry = mappedBones[role];
      if (!entry) return;
      _euler.set(rx, ry, rz, 'XYZ');
      _deltaQuat.setFromEuler(_euler);
      if (additive) {
        entry.bone.quaternion.multiply(_deltaQuat);
      } else {
        entry.bone.quaternion.copy(entry.restQuat).multiply(_deltaQuat);
      }
    };

    const applySubtleLifeToRig = (elapsedSec: number) => {
      const mode = poseModeRef.current;
      const lifeOn = subtleLifeRef.current;
      const frame = evaluateSubtleLifeFrame(elapsedSec);
      const isClipDriving = mode === 'clip' && currentAction !== null;

      if (!isClipDriving) {
        resetBonesToRest();

        // 1. Pose preset selection: Idle (natural), A-Pose (apose), Combate (combat), Original
        if (mode === 'natural') {
          for (const role of [
            'leftShoulder',
            'rightShoulder',
            'leftUpperArm',
            'rightUpperArm',
          ] as const) {
            const entry = mappedBones[role];
            if (entry?.naturalPoseQuat) {
              entry.bone.quaternion.copy(entry.naturalPoseQuat);
            }
          }
          // Subtle dignified 3/4 chest turn + gaze aligned to camera
          applyBoneOffset('chest', 0, NATURAL_POSE_ARM_OFFSETS.chestY, 0);
          applyBoneOffset('head', 0, NATURAL_POSE_ARM_OFFSETS.headY, 0);
        } else if (mode === 'apose') {
          for (const role of [
            'leftShoulder',
            'rightShoulder',
            'leftUpperArm',
            'rightUpperArm',
          ] as const) {
            const entry = mappedBones[role];
            if (entry?.aposeQuat) {
              entry.bone.quaternion.copy(entry.aposeQuat);
            }
          }
        } else if (mode === 'combat') {
          for (const role of [
            'leftShoulder',
            'rightShoulder',
            'leftUpperArm',
            'rightUpperArm',
          ] as const) {
            const entry = mappedBones[role];
            if (entry?.combatPoseQuat) {
              entry.bone.quaternion.copy(entry.combatPoseQuat);
            }
          }
          applyBoneOffset('spine', COMBAT_STANCE_OFFSETS.spinePitchRad, 0, 0);
          applyBoneOffset('chest', 0.04, COMBAT_STANCE_OFFSETS.chestY, 0);
          applyBoneOffset('head', -0.04, COMBAT_STANCE_OFFSETS.headY, 0);
          applyBoneOffset('leftForeArm', COMBAT_STANCE_OFFSETS.leftForeArmBendX, 0.16, 0, true);
          applyBoneOffset('rightForeArm', COMBAT_STANCE_OFFSETS.rightForeArmBendX, -0.18, 0, true);
        }

        // 2. Subtle living breathing & micro head presence
        if (lifeOn && mode !== 'original') {
          const breathBoost = mode === 'combat' ? 1.45 : mode === 'apose' ? 0.45 : 1.0;
          if (hasMappedSpine) {
            applyBoneOffset('spine', frame.spinePitchRad * breathBoost, 0, 0, true);
            applyBoneOffset('chest', frame.chestPitchRad * breathBoost, 0, 0, true);
            if (mode !== 'apose') {
              applyBoneOffset(
                'neck',
                frame.headPitchRad * 0.45,
                frame.headYawRad * 0.45,
                frame.headRollRad * 0.4,
                true,
              );
              applyBoneOffset(
                'head',
                frame.headPitchRad * 0.65,
                frame.headYawRad * 0.65,
                frame.headRollRad * 0.6,
                true,
              );
            }
          } else if (modelGroup) {
            // Fallback subtle breathing when .glb has no named humanoid spine bones
            modelGroup.scale.set(
              baseModelScale,
              baseModelScale * frame.rootBreathScaleY,
              baseModelScale,
            );
          }
        }
      }

      // 3. Natural eye blinking via morph targets (works in both pose modes and idle clips)
      for (const bt of blinkTargets) {
        const influences = bt.mesh.morphTargetInfluences;
        if (!influences || bt.index >= influences.length) continue;
        if (lifeOn) {
          influences[bt.index] = Math.min(1, Math.max(bt.baseWeight, frame.blinkWeight));
        } else if (!isClipDriving) {
          influences[bt.index] = bt.baseWeight;
        }
      }
    };

    // Frame scheduling (GPU rAF + Software-WebGL fenceSync afterDraw pacing)
    let rafId = 0;
    let timeoutId = 0;
    let loopRunning = false;
    let lastTimestamp = performance.now();
    let elapsedLifeSec = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(cb, 100);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 85);
        }
      };
      timeoutId = window.setTimeout(poll, 6);
    };

    const needsContinuousLoop = () =>
      !disposed && (subtleLifeRef.current || resettingCamera || autoRotateRef.current);

    const renderFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.08, Math.max(0, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      if (subtleLifeRef.current) {
        elapsedLifeSec += dt;
      }

      if (mixer && currentAction) {
        currentAction.paused = !subtleLifeRef.current;
        if (subtleLifeRef.current) {
          mixer.update(dt);
        }
      }

      if (modelGroup) {
        applySubtleLifeToRig(elapsedLifeSec);
      }

      if (resettingCamera) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, defaultCamPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, defaultCamPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, defaultCamPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, defaultTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, defaultTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, defaultTarget.z, lambda, dt);
        if (
          camera.position.distanceTo(defaultCamPos) < 0.015 &&
          controls.target.distanceTo(defaultTarget) < 0.015
        ) {
          camera.position.copy(defaultCamPos);
          controls.target.copy(defaultTarget);
          resettingCamera = false;
        }
      }

      controls.autoRotate = autoRotateRef.current && !resettingCamera;
      controls.update();
      renderer.render(scene, camera);

      if (needsContinuousLoop()) {
        if (isSoftwareGl) {
          afterDraw(() => {
            if (!disposed) renderFrame(performance.now());
          });
        } else {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      } else {
        loopRunning = false;
      }
    };

    const scheduleRender = () => {
      if (disposed || loopRunning) return;
      loopRunning = true;
      lastTimestamp = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };
    requestRenderFnRef.current = scheduleRender;

    resetCameraFnRef.current = () => {
      resettingCamera = true;
      scheduleRender();
    };

    const onControlsStart = () => {
      resettingCamera = false;
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onControlsEnd = () => {
      renderer.domElement.style.cursor = 'grab';
    };
    const onControlsChange = () => {
      if (!loopRunning) {
        scheduleRender();
      }
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);
    controls.addEventListener('change', onControlsChange);

    // ResizeObserver keeps aspect ratio razor-sharp across window sizes
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width < 10 || rect.height < 10) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
      scheduleRender();
    });
    resizeObserver.observe(container);

    // Load the user's .glb model
    const loader = new GLTFLoader();
    loader.load(
      glbUrl,
      (gltf) => {
        if (disposed) {
          disposeObject3DResources(gltf.scene);
          return;
        }

        const root = gltf.scene;
        root.updateMatrixWorld(true);

        const nextBones: Partial<Record<HumanoidRigRole, MappedBoneEntry>> = {};
        const fallbackJoints: Partial<Record<HumanoidRigRole, MappedBoneEntry>> = {};
        const nextBlinks: BlinkTargetEntry[] = [];

        root.traverse((obj) => {
          const maybeBone = obj as THREE.Bone;
          const mesh = obj as THREE.Mesh;

          if (maybeBone.isBone && maybeBone.name) {
            const role = classifyHumanoidBoneRole(maybeBone.name);
            if (role && !nextBones[role]) {
              nextBones[role] = {
                bone: maybeBone,
                restQuat: maybeBone.quaternion.clone(),
              };
            }
          } else if (!mesh.isMesh && obj.name) {
            const role = classifyHumanoidBoneRole(obj.name);
            if (role && !fallbackJoints[role]) {
              fallbackJoints[role] = {
                bone: obj,
                restQuat: obj.quaternion.clone(),
              };
            }
          }

          if (mesh.isMesh) {
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = !isSoftwareGl;
            mesh.frustumCulled = false;

            const dict = mesh.morphTargetDictionary;
            const influences = mesh.morphTargetInfluences;
            if (dict && influences) {
              for (const [morphName, idx] of Object.entries(dict)) {
                if (isEyeBlinkMorphName(morphName)) {
                  nextBlinks.push({
                    mesh,
                    index: idx,
                    baseWeight: influences[idx] ?? 0,
                  });
                }
              }
            }
          }
        });

        for (const [role, entry] of Object.entries(fallbackJoints) as Array<
          [HumanoidRigRole, MappedBoneEntry]
        >) {
          if (!nextBones[role]) {
            nextBones[role] = entry;
          }
        }

        // Compute normalized bounding box & ground feet flush at y = 0
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const framing = computeModelFraming(size, center, box.min.y, 2.05);

        const group = new THREE.Group();
        group.name = 'aenara_character_showcase_root';
        root.position.set(framing.offsetX, framing.offsetY, framing.offsetZ);
        root.scale.setScalar(framing.scale);
        group.add(root);
        group.updateMatrixWorld(true);
        scene.add(group);

        modelGroup = group;
        baseModelScale = 1;
        mappedBones = nextBones;
        blinkTargets = nextBlinks;
        hasMappedSpine = Boolean(
          nextBones.chest || nextBones.spine || nextBones.head || nextBones.neck,
        );
        precomputeDownwardArmPoseQuats(nextBones);

        // Position contact shadow proportionally to character footprint
        const shadowRadius = Math.max(0.45, Math.min(1.05, (size.x * framing.scale) * 0.62));
        contactShadow.scale.setScalar(shadowRadius / 0.72);

        // Frame camera with slight dignified three-quarter hero angle (compensating narrow portrait aspect)
        const aspectFactor = camera.aspect < 0.72 ? 0.72 / Math.max(0.45, camera.aspect) : 1;
        const framedDist = framing.cameraDistance * aspectFactor;
        defaultTarget.set(0, framing.targetY, 0);
        defaultCamPos.set(
          framedDist * 0.14,
          framing.targetY + 0.14,
          framedDist,
        );
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.minDistance = framing.minDistance;
        controls.maxDistance = Math.max(framing.maxDistance, framedDist * 1.9);
        controls.update();

        // Setup animations (prioritizing calm idle/pose clips, never running in place by default)
        loadedClips = gltf.animations ?? [];
        const options: ClipOption[] = loadedClips.map((c, idx) => ({
          index: idx,
          name: c.name?.trim() || `Animação ${idx + 1}`,
        }));
        setClipOptions(options);

        const defaultClipIdx = selectDefaultShowcaseClipIndex(options.map((o) => o.name));
        if (loadedClips.length > 0) {
          mixer = new THREE.AnimationMixer(root);
        }

        if (defaultClipIdx >= 0) {
          poseModeRef.current = 'clip';
          activeClipIndexRef.current = defaultClipIdx;
          setPoseMode('clip');
          setActiveClipIndex(defaultClipIdx);
          syncClipPlayback('clip', defaultClipIdx);
        } else {
          const initialPose: ShowcasePoseMode =
            Object.keys(nextBones).length > 0 ? 'natural' : 'original';
          poseModeRef.current = initialPose;
          activeClipIndexRef.current = -1;
          setPoseMode(initialPose);
          setActiveClipIndex(-1);
        }

        // Paint the first frame immediately so there is zero blank flash when ready
        applySubtleLifeToRig(0);
        controls.update();
        renderer.render(scene, camera);

        setRigSummary({
          bones: Object.keys(nextBones).length,
          blinkMorphs: nextBlinks.length,
        });
        setStatus('ready');
        scheduleRender();
      },
      undefined,
      () => {
        if (disposed) return;
        setStatus('error');
        setErrorText(
          'Não foi possível ler este arquivo .glb. Verifique se é um glTF binário (.glb) válido e sem compressão externa ausente.',
        );
      },
    );

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      if (mixer) {
        mixer.stopAllAction();
      }
      if (modelGroup) {
        scene.remove(modelGroup);
        disposeObject3DResources(modelGroup);
      }
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
      shadowCatcherGeo.dispose();
      shadowCatcherMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      resetCameraFnRef.current = null;
      syncClipFnRef.current = null;
      requestRenderFnRef.current = null;
    };
  }, [glbUrl]);

  const handlePoseSelectChange = useCallback((value: string) => {
    if (value === 'natural' || value === 'apose' || value === 'combat' || value === 'original') {
      setPoseMode(value);
      setActiveClipIndex(-1);
    } else if (value.startsWith('clip:')) {
      const idx = Number(value.slice(5));
      if (Number.isInteger(idx) && idx >= 0) {
        setPoseMode('clip');
        setActiveClipIndex(idx);
      }
    }
  }, []);

  const selectValue =
    poseMode === 'clip' && activeClipIndex >= 0 ? `clip:${activeClipIndex}` : poseMode;

  return (
    <div
      data-testid="char-glb-viewer"
      data-state={status}
      data-bones-mapped={rigSummary.bones}
      data-blink-morphs={rigSummary.blinkMorphs}
      data-clips-count={clipOptions.length}
      data-pose-mode={poseMode}
      data-subtle-life={String(subtleLifeEnabled)}
      className="relative w-full h-full pointer-events-auto select-none"
      aria-label={`Visualizador 3D do modelo de ${characterName}`}
    >
      {/* Container WebGL isolado (100% transparente sobre o astrolábio) */}
      <div
        ref={mountRef}
        className="w-full h-full"
        title="Arraste para girar 360° · Role o mouse para dar zoom"
      />

      {/* Estado de Carregamento Discreto */}
      {status === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="px-4 py-2 bg-[#0b131f]/90 border border-[#38bdf8]/70 text-[#e0f2fe] font-mono text-[11px] flex items-center gap-2 shadow-[0_8px_20px_rgba(0,0,0,0.75)]">
            <Box className="w-4 h-4 text-[#38bdf8]" />
            <span>Carregando modelo 3D (.glb)...</span>
          </div>
        </div>
      ) : null}

      {/* Estado de Erro Recuperável */}
      {status === 'error' ? (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="max-w-xs bg-[#111927]/95 border border-[#e59a38]/75 p-4 space-y-2.5 text-center shadow-[0_12px_28px_rgba(0,0,0,0.85)]">
            <div className="font-gothic text-xs font-bold text-[#fde68a]">
              Erro ao Carregar Modelo .GLB
            </div>
            <p className="font-mono text-[10px] text-[#cbd5e1] leading-relaxed">{errorText}</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onRequestUploadGlb}
                className="wid-tab-sculpted active-warm px-3 py-1 text-[10px] font-gothic cursor-pointer"
              >
                Trocar .GLB
              </button>
              <button
                type="button"
                onClick={onSwitchTo2D}
                className="wid-tab-sculpted px-3 py-1 text-[10px] font-gothic cursor-pointer"
              >
                Voltar p/ 2D
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Dock Compacto Estilo Janela RPG Clássica (Sem backdrop-filter sobre WebGL) */}
      <div
        data-testid="char-glb-dock"
        className="rpg-window absolute bottom-2 left-2.5 right-2.5 z-30 flex flex-wrap items-center justify-between gap-2 px-2.5 py-2"
      >
        <div className="flex items-center gap-1.5 flex-1 min-w-[140px]">
          <Sparkles className="w-4 h-4 text-[#ebd084] shrink-0" />
          <select
            data-testid="char-glb-pose-select"
            aria-label="Pose ou animação do esqueleto 3D"
            value={selectValue}
            onChange={(e) => handlePoseSelectChange(e.target.value)}
            className="w-full bg-[#0e141f] border-2 border-[#8c9fae] text-[#ffffff] font-bold text-[14px] px-2 py-1 focus:outline-none focus:border-[#ebd084] truncate cursor-pointer"
          >
            <option value="natural">Idle (Respiração)</option>
            <option value="apose">A-Pose (Esqueleto)</option>
            <option value="combat">Combate (Guarda)</option>
            <option value="original">Original (.GLB)</option>
            {clipOptions.length > 0 ? (
              <optgroup label="Animações do .GLB">
                {clipOptions.map((c) => (
                  <option key={c.index} value={`clip:${c.index}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="char-glb-life-toggle"
            aria-pressed={subtleLifeEnabled}
            onClick={() => setSubtleLifeEnabled((v) => !v)}
            title={
              subtleLifeEnabled
                ? 'Pausar respiração sutil e piscar'
                : 'Ativar respiração sutil e piscar'
            }
            className={`rpg-btn px-2 py-1 flex items-center gap-1 ${
              subtleLifeEnabled ? 'active' : ''
            }`}
          >
            {subtleLifeEnabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <Activity className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="char-glb-autorotate-toggle"
            aria-pressed={autoRotateEnabled}
            onClick={() => setAutoRotateEnabled((v) => !v)}
            title={autoRotateEnabled ? 'Pausar rotação suave 360°' : 'Ativar rotação suave 360°'}
            aria-label="Alternar rotação suave 360 graus"
            className={`rpg-btn p-1.5 ${autoRotateEnabled ? 'active' : ''}`}
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="char-glb-replace-btn"
            onClick={onRequestUploadGlb}
            title="Carregar / substituir arquivo .glb do Tripo3D Studio"
            aria-label="Carregar arquivo GLB"
            className="rpg-btn p-1.5"
          >
            <Upload className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="char-glb-reset-camera"
            onClick={() => resetCameraFnRef.current?.()}
            title="Resetar enquadramento da câmera 3D"
            aria-label="Resetar enquadramento da câmera 3D"
            className="rpg-btn p-1.5"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

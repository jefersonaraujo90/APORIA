import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  FolderGit2,
  Layers,
  Palette,
  Play,
  Pause,
  Plus,
  RotateCcw,
  Ruler,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { ROSTER_DB } from '../../data/widDatabase';
import { APORIA_CHARACTER_BASE_PRESETS } from '../../data/aporiaGithubPack';
import {
  CHARACTER_EYE_SWATCHES,
  CHARACTER_HAIR_SWATCHES,
  CHARACTER_OUTFIT_SWATCHES,
  CHARACTER_SKIN_SWATCHES,
  CHARACTER_SOCKET_LABELS,
  ENGINE_PLACEABLE_PROPS,
  classifyCharacterMaterialSlot,
  classifyExtendedSocketBone,
  createDefaultCharacterRecipe,
  heightMetersToWorldUnits,
  makeEngineEntityId,
  type Character3DRecipe,
  type CharacterSocketId,
} from '../../game/aporiaEngine3d';
import {
  applyCharacterRecipeMaterialsAndMorphs,
  buildPlacedPropObject,
  loadCustomCharacterRecipeMesh,
  type SharedLoaderCaches,
} from '../../game/enginePropMeshBuilder';
import {
  deleteCustomMedia,
  getEngineCharacterModelVaultKey,
  saveCustomMedia,
} from '../../game/mediaVault';
import { getCharacterPngPath } from './WidUiChrome';

export interface CharacterCreator3DStudioProps {
  recipes: Record<string, Character3DRecipe>;
  activeCharId: string;
  onSelectChar: (charId: string) => void;
  onUpdateRecipe: (charId: string, next: Character3DRecipe) => void;
  onJumpToExplorationThirdPerson: () => void;
}

type InspectorTabId = 'corpo' | 'aparencia' | 'encaixes' | 'animacoes';

interface ModelInspectionStats {
  bonesDetected: number;
  socketNames: string[];
  materialSlots: string[];
  morphNames: string[];
  clipNames: string[];
}

const EMPTY_INSPECTION: ModelInspectionStats = {
  bonesDetected: 0,
  socketNames: [],
  materialSlots: [],
  morphNames: [],
  clipNames: [],
};

const ATTACHABLE_PROPS = ENGINE_PLACEABLE_PROPS.filter(
  (p) => p.category === 'armas' || p.category === 'reliquia',
);

export const CharacterCreator3DStudio: React.FC<CharacterCreator3DStudioProps> = ({
  recipes,
  activeCharId,
  onSelectChar,
  onUpdateRecipe,
  onJumpToExplorationThirdPerson,
}) => {
  const [selectedCharId, setSelectedCharId] = useState<string>(activeCharId || 'samira');
  const [inspectorTab, setInspectorTab] = useState<InspectorTabId>('corpo');
  const [githubPathInput, setGithubPathInput] = useState<string>(
    '/assets/aporia3d/characters/simple-character-psx.glb',
  );
  const [newSocket, setNewSocket] = useState<CharacterSocketId>('rightHand');
  const [newAttachAssetId, setNewAttachAssetId] = useState<string>('prop_weapon_sword');
  const [animPlaying, setAnimPlaying] = useState<boolean>(true);
  const [animSpeed, setAnimSpeed] = useState<number>(1.0);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ModelInspectionStats>(EMPTY_INSPECTION);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const rosterIds = useMemo(() => {
    const base = ['samira', 'ari', 'perola', 'alcyone', 'alyssa', 'jonas'];
    const extras = Object.keys(recipes).filter((k) => !base.includes(k));
    return [...base, ...extras];
  }, [recipes]);

  const recipe: Character3DRecipe = useMemo(() => {
    const existing = recipes[selectedCharId];
    if (existing) return existing;
    const dbChar = ROSTER_DB[selectedCharId];
    return createDefaultCharacterRecipe(
      selectedCharId,
      dbChar?.name ?? selectedCharId,
      1.91,
    );
  }, [recipes, selectedCharId]);

  const recipeRef = useRef<Character3DRecipe>(recipe);
  const animPlayingRef = useRef<boolean>(animPlaying);
  const animSpeedRef = useRef<number>(animSpeed);

  useEffect(() => {
    recipeRef.current = recipe;
  }, [recipe]);

  useEffect(() => {
    animPlayingRef.current = animPlaying;
    animSpeedRef.current = animSpeed;
  }, [animPlaying, animSpeed]);

  const patchRecipe = (patch: Partial<Character3DRecipe>) => {
    onUpdateRecipe(selectedCharId, { ...recipe, ...patch });
  };

  // Interactive 360° Three.js Character Viewport (active whenever a .glb/.fbx is linked from GitHub or Local Vault)
  const viewerApiRef = useRef<{
    reloadModel: (nextRecipe: Character3DRecipe) => void;
    refreshMaterialsAndScale: (nextRecipe: Character3DRecipe) => void;
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    if (recipe.modelSource === 'none') {
      setInspection(EMPTY_INSPECTION);
      return;
    }

    let disposed = false;
    let rafId = 0;
    let loadToken = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const initW = Math.max(280, mount.clientWidth);
    const initH = Math.max(240, mount.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b111b);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 80);
    let orbitYaw = 0.25;
    let orbitPitch = 0.14;
    let orbitDist = 7.4;

    // 3-point dark fantasy portrait studio lighting
    scene.add(new THREE.HemisphereLight(0x8da6c2, 0x1a1512, 0.9));
    const keyLight = new THREE.DirectionalLight(0xffe9c7, 1.85);
    keyLight.position.set(4.5, 7.5, 5.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x4ce0f5, 0.95);
    rimLight.position.set(-5.0, 4.5, -4.5);
    scene.add(rimLight);

    // Subtle gothic turntable stone pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.28, 28),
      new THREE.MeshStandardMaterial({ color: 0x1f2a37, roughness: 0.72, metalness: 0.28 }),
    );
    pedestal.position.y = -0.14;
    scene.add(pedestal);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.62, 1.74, 32),
      new THREE.MeshBasicMaterial({ color: 0xcea17a, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const caches: SharedLoaderCaches = {
      texLoader: new THREE.TextureLoader(),
      textureCache: new Map(),
      fbxCache: new Map(),
      glbCache: new Map(),
    };

    const charAnchor = new THREE.Group();
    scene.add(charAnchor);

    let activeModelRoot: THREE.Group | null = null;
    let activeMixer: THREE.AnimationMixer | null = null;
    let activeClips: THREE.AnimationClip[] = [];
    let activeCleanup: (() => void) | null = null;
    let attachedObjects: THREE.Object3D[] = [];
    let socketBoneMap = new Map<CharacterSocketId, THREE.Object3D>();
    let baseLoadedHeightM = 1.91;
    let baseLoadedShoulder = 1;
    let baseLoadedTorso = 1;

    const updateCamera = () => {
      const targetY = heightMetersToWorldUnits(recipeRef.current.heightMeters) * 0.5;
      const cx = Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      const cy = targetY + Math.sin(orbitPitch) * orbitDist;
      const cz = Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      camera.position.set(cx, Math.max(0.5, cy), cz);
      camera.lookAt(0, targetY, 0);
    };

    const rebuildAttachments = async (rec: Character3DRecipe) => {
      for (const obj of attachedObjects) {
        obj.parent?.remove(obj);
      }
      attachedObjects = [];
      if (!activeModelRoot) return;

      for (const att of rec.attachments) {
        const built = await buildPlacedPropObject(
          {
            id: att.id,
            zoneId: 'floresta_yavanna',
            assetId: att.assetId,
            label: att.label,
            x: 0,
            y: 0,
            z: 0,
            rotY: 0,
            scale: att.scale,
            tintHex: att.tintHex,
            hasCollision: false,
          },
          caches,
        );
        if (disposed || !activeModelRoot) return;
        const bone = socketBoneMap.get(att.socket);
        if (bone) {
          built.position.set(att.offset[0], att.offset[1], att.offset[2]);
          built.rotation.set(att.rotation[0], att.rotation[1], att.rotation[2]);
          bone.add(built);
        } else {
          // Grounded proportional fallback offset if bone name wasn't matched
          const h = heightMetersToWorldUnits(rec.heightMeters);
          const fallbackY =
            att.socket === 'head' || att.socket === 'hair'
              ? h * 0.88
              : att.socket === 'legs'
                ? h * 0.25
                : h * 0.56;
          const fallbackX =
            att.socket === 'rightHand' ? 0.72 : att.socket === 'leftHand' ? -0.72 : 0;
          const fallbackZ = att.socket === 'back' ? -0.38 : 0.2;
          built.position.set(
            fallbackX + att.offset[0],
            fallbackY + att.offset[1],
            fallbackZ + att.offset[2],
          );
          built.rotation.set(att.rotation[0], att.rotation[1], att.rotation[2]);
          activeModelRoot.add(built);
        }
        attachedObjects.push(built);
      }
    };

    const reloadModel = async (rec: Character3DRecipe) => {
      const token = ++loadToken;
      setLoadError(null);
      if (activeModelRoot) {
        charAnchor.remove(activeModelRoot);
        activeModelRoot = null;
      }
      if (activeMixer) {
        activeMixer.stopAllAction();
        activeMixer = null;
      }
      activeCleanup?.();
      activeCleanup = null;
      socketBoneMap.clear();
      attachedObjects = [];

      try {
        const loaded = await loadCustomCharacterRecipeMesh(rec);
        if (disposed || token !== loadToken) {
          loaded?.cleanupBlobUrls();
          return;
        }
        if (!loaded) {
          setLoadError('Modelo não encontrado no caminho informado. Verifique o arquivo ou carregue localmente.');
          return;
        }
        activeModelRoot = loaded.root;
        activeClips = loaded.clips;
        activeCleanup = loaded.cleanupBlobUrls;
        baseLoadedHeightM = Math.max(0.5, rec.heightMeters || 1.91);
        baseLoadedShoulder = Math.max(0.5, rec.shoulderScale || 1);
        baseLoadedTorso = Math.max(0.5, rec.torsoScale || 1);
        charAnchor.scale.set(1, 1, 1);
        charAnchor.add(loaded.root);

        let boneCount = 0;
        const foundSlots = new Set<string>();
        const foundMorphs = new Set<string>();

        loaded.root.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) {
            boneCount += 1;
            const role = classifyExtendedSocketBone(obj.name);
            if (role && role !== 'hips' && !socketBoneMap.has(role)) {
              socketBoneMap.set(role, obj);
            }
          }
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            if (mesh.morphTargetDictionary) {
              for (const k of Object.keys(mesh.morphTargetDictionary)) {
                foundMorphs.add(k);
              }
            }
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (!m) continue;
              foundSlots.add(classifyCharacterMaterialSlot(`${mesh.name}_${m.name}`));
            }
          }
        });

        setInspection({
          bonesDetected: boneCount,
          socketNames: [...socketBoneMap.keys()],
          materialSlots: [...foundSlots],
          morphNames: [...foundMorphs].slice(0, 12),
          clipNames: activeClips.map((c) => c.name || 'Animacao_01'),
        });

        if (activeClips.length > 0) {
          activeMixer = new THREE.AnimationMixer(loaded.root);
          const clip =
            activeClips.find((c) => c.name === rec.activeClipName) ?? activeClips[0];
          activeMixer.clipAction(clip).play();
        }

        await rebuildAttachments(rec);
        updateCamera();
        renderer.render(scene, camera);
      } catch (err) {
        if (!disposed && token === loadToken) {
          setLoadError(
            err instanceof Error
              ? `Não foi possível ler o modelo 3D: ${err.message}`
              : 'Erro ao carregar o modelo 3D (.glb / .fbx).',
          );
        }
      }
    };

    const refreshMaterialsAndScale = (rec: Character3DRecipe) => {
      if (!activeModelRoot) return;
      charAnchor.scale.set(
        (rec.shoulderScale || 1) / baseLoadedShoulder,
        (rec.heightMeters || 1.91) / baseLoadedHeightM,
        (rec.torsoScale || 1) / baseLoadedTorso,
      );
      applyCharacterRecipeMaterialsAndMorphs(activeModelRoot, rec);
      if (activeMixer && activeClips.length > 0 && rec.activeClipName) {
        const clip = activeClips.find((c) => c.name === rec.activeClipName);
        if (clip) {
          activeMixer.stopAllAction();
          activeMixer.clipAction(clip).play();
        }
      }
      void rebuildAttachments(rec);
      updateCamera();
      renderer.render(scene, camera);
    };

    viewerApiRef.current = { reloadModel, refreshMaterialsAndScale };

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      orbitYaw -= (e.clientX - lastX) * 0.01;
      orbitPitch = Math.max(-0.35, Math.min(0.85, orbitPitch + (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
      updateCamera();
    };
    const onUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitDist = Math.max(3.4, Math.min(13.5, orbitDist + e.deltaY * 0.005));
      updateCamera();
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObs = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(260, mount.clientWidth);
      const h = Math.max(220, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObs.observe(mount);

    void reloadModel(recipeRef.current);

    let lastT = performance.now();
    const animate = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (activeMixer && animPlayingRef.current) {
        activeMixer.update(dt * animSpeedRef.current);
      }
      if (!dragging) {
        orbitYaw += dt * 0.14;
      }
      updateCamera();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      viewerApiRef.current = null;
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      activeCleanup?.();
      pedestal.geometry.dispose();
      ring.geometry.dispose();
      envTex.dispose();
      caches.textureCache.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [recipe.modelSource, recipe.modelUrlOrKey, selectedCharId]);

  useEffect(() => {
    if (recipe.modelSource !== 'none') {
      viewerApiRef.current?.refreshMaterialsAndScale(recipe);
    }
  }, [
    recipe.skinHex,
    recipe.eyeHex,
    recipe.hairHex,
    recipe.outfitPrimaryHex,
    recipe.outfitAccentHex,
    recipe.heightMeters,
    recipe.shoulderScale,
    recipe.torsoScale,
    recipe.headScale,
    recipe.morphWeights,
    recipe.attachments,
    recipe.activeClipName,
    recipe.modelSource,
  ]);

  const handleLocalModelUpload = async (file: File) => {
    if (!/\.(glb|gltf|fbx)$/i.test(file.name)) {
      setStatusNote('Envie um modelo 3D válido em formato .GLB, .GLTF ou .FBX.');
      return;
    }
    try {
      const key = getEngineCharacterModelVaultKey(selectedCharId);
      await saveCustomMedia(key, file);
      patchRecipe({
        modelSource: 'local_vault',
        modelUrlOrKey: key,
        fileName: file.name,
      });
      setStatusNote(`Modelo "${file.name}" carregado localmente para ${recipe.displayName}.`);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Erro ao salvar modelo 3D no cofre local.');
    }
  };

  const handleRegisterGithubModel = () => {
    const cleaned = githubPathInput.trim();
    if (!cleaned || !/\.(glb|gltf|fbx)$/i.test(cleaned)) {
      setStatusNote('Informe um caminho válido terminando em .glb, .gltf ou .fbx.');
      return;
    }
    patchRecipe({
      modelSource: 'github',
      modelUrlOrKey: cleaned,
      fileName: cleaned.split('/').pop() ?? cleaned,
    });
    setStatusNote(`Modelo do GitHub vinculado: ${cleaned}`);
  };

  const handleUnlinkModel = async () => {
    if (recipe.modelSource === 'local_vault' && recipe.modelUrlOrKey) {
      await deleteCustomMedia(recipe.modelUrlOrKey).catch(() => {});
    }
    patchRecipe({
      modelSource: 'none',
      modelUrlOrKey: '',
      fileName: '',
    });
    setStatusNote('Modelo desvinculado. Aguardando modelo-base do GitHub.');
  };

  const handleAddAttachment = () => {
    const def = ATTACHABLE_PROPS.find((p) => p.id === newAttachAssetId) ?? ATTACHABLE_PROPS[0];
    if (!def) return;
    const nextAtt = {
      id: makeEngineEntityId('att'),
      socket: newSocket,
      assetId: def.id,
      label: def.label,
      offset: [0, 0, 0] as [number, number, number],
      rotation: [0, 0, 0] as [number, number, number],
      scale: 0.55,
      tintHex: '#ffffff',
    };
    patchRecipe({ attachments: [...recipe.attachments, nextAtt] });
  };

  const worldHeightU = heightMetersToWorldUnits(recipe.heightMeters);

  return (
    <div
      data-testid="character-creator-3d-studio"
      className="w-full h-full grid grid-cols-1 lg:grid-cols-[24fr_43fr_33fr] gap-2.5 min-h-0 overflow-hidden"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf,.fbx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLocalModelUpload(f);
          e.target.value = '';
        }}
      />

      {/* COLUNA 1: ELENCO DE PERSONAGENS & RECEITAS 3D */}
      <div className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
        <div className="pb-2 border-b border-white/15 shrink-0">
          <h3 className="rpg-label text-[16px] inline-flex items-center gap-1.5">
            <UserRound className="w-4 h-4 text-[#ebd084]" />
            <span>ELENCO &amp; RECEITAS 3D</span>
          </h3>
          <p className="text-[12px] text-[#b8c7d6] mt-0.5">
            Cada personagem salva sua própria altura, cores, encaixes e modelo-base (.GLB/.FBX).
          </p>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
          {rosterIds.map((id) => {
            const dbChar = ROSTER_DB[id];
            const rec = recipes[id];
            const selected = id === selectedCharId;
            const hasModel = rec && rec.modelSource !== 'none';
            return (
              <button
                key={id}
                type="button"
                data-testid={`char-creator-select-${id}`}
                onClick={() => {
                  setSelectedCharId(id);
                  onSelectChar(id);
                  setStatusNote(null);
                }}
                className={`w-full p-2 border-2 flex items-center gap-2.5 text-left cursor-pointer ${
                  selected
                    ? 'bg-[#254473] border-[#ebd084] text-white'
                    : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                }`}
              >
                <div className="w-10 h-10 bg-[#0b111b] border border-[#6e8191] overflow-hidden shrink-0">
                  {dbChar ? (
                    <img
                      src={getCharacterPngPath(id)}
                      alt={dbChar.name}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#ebd084]">
                      <UserRound className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-bold truncate">
                    {rec?.displayName ?? dbChar?.name ?? id}
                  </div>
                  <div className="text-[11px] text-[#b8c7d6] flex items-center justify-between gap-1">
                    <span>
                      {(rec?.heightMeters ?? 1.91).toFixed(2)}m ·{' '}
                      {heightMetersToWorldUnits(rec?.heightMeters ?? 1.91)}u
                    </span>
                    <span className={hasModel ? 'text-[#4ce0f5] font-bold' : 'text-[#ebd084]'}>
                      {hasModel ? '3D Ativo' : 'Aguard. Base'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="shrink-0 pt-2 border-t border-white/15 space-y-1.5">
          <button
            type="button"
            data-testid="char-creator-test-3rd-person-btn"
            onClick={onJumpToExplorationThirdPerson}
            className="w-full rpg-nav-btn active py-2 px-3 text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#ebd084]" />
            <span>Testar em 3ª Pessoa no Mapa</span>
          </button>
        </div>
      </div>

      {/* COLUNA 2: PALCO 360° DO CRIADOR (PRONTO PARA O MODELO-BASE DO GITHUB) */}
      <div className="rpg-window p-3 flex flex-col gap-2 min-h-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/15 shrink-0">
          <div className="min-w-0">
            <span className="rpg-label text-[16px] block truncate">{recipe.displayName}</span>
            <span className="text-[12px] text-[#9eb4c7]">
              Escala Lei 4: {recipe.heightMeters.toFixed(2)}m = {worldHeightU} Unidades
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {APORIA_CHARACTER_BASE_PRESETS.map((preset) => {
              const activeBase =
                recipe.modelSource === 'github' && recipe.modelUrlOrKey === preset.modelUrl;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`char-base-preset-${preset.id}`}
                  onClick={() => {
                    patchRecipe({
                      modelSource: 'github',
                      modelUrlOrKey: preset.modelUrl,
                      fileName: preset.fileName,
                      activeClipName: preset.defaultClip,
                    });
                    setStatusNote(`Base 3D "${preset.label}" aplicada a ${recipe.displayName}.`);
                  }}
                  title={preset.subtitle}
                  className={`px-2 py-1 border text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    activeBase
                      ? 'bg-[#254473] border-[#ebd084] text-white'
                      : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                  }`}
                >
                  {preset.id === 'knight_psx' ? 'Cavaleiro 3D' : 'Base PSX'}
                </button>
              );
            })}
            {recipe.modelSource !== 'none' ? (
              <button
                type="button"
                onClick={() => void handleUnlinkModel()}
                className="rpg-btn px-2 py-1 text-[11px] text-[#fda4af] inline-flex items-center gap-1 cursor-pointer"
                title="Enviar outro .GLB/.FBX do computador ou GitHub"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Outro</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="relative flex-1 min-h-[260px] bg-[#0b111b] border-2 border-[#6e8191] overflow-hidden flex flex-col">
          {recipe.modelSource === 'none' ? (
            /* ESTADO LIMPO: AGUARDANDO MODELO-BASE NO GITHUB + TESTE LOCAL IMEDIATO */
            <div
              data-testid="char-creator-awaiting-github"
              className="w-full h-full p-5 flex flex-col items-center justify-center text-center gap-4 overflow-y-auto"
            >
              <div className="w-14 h-14 border-2 border-[#ebd084] bg-[#131d2b] flex items-center justify-center">
                <FolderGit2 className="w-7 h-7 text-[#ebd084]" />
              </div>

              <div className="space-y-1.5 max-w-md">
                <h4 className="rpg-label text-[17px]">
                  AGUARDANDO MODELO-BASE 3D NO GITHUB
                </h4>
                <p className="rpg-text text-[13px] text-[#cbd7e6] leading-relaxed">
                  Suba seu humanoide articulado (<strong className="text-[#ebd084]">.GLB</strong> ou{' '}
                  <strong className="text-[#ebd084]">.FBX</strong>) no repositório GitHub (ex.:{' '}
                  <code className="text-[#4ce0f5]">/public/assets/psx/personagens/</code>). Assim que
                  você enviar, o Criador detecta ossos, materiais (pele, olhos, cabelo, vestes),
                  morphs faciais e animações automaticamente.
                </p>
              </div>

              <div className="w-full max-w-md bg-[#0f1724] border border-white/15 p-3 space-y-2.5 text-left">
                <div className="text-[12px] font-bold text-[#ebd084] uppercase">
                  Vincular Caminho do GitHub ou Testar Arquivo Local Agora
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {APORIA_CHARACTER_BASE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        patchRecipe({
                          modelSource: 'github',
                          modelUrlOrKey: preset.modelUrl,
                          fileName: preset.fileName,
                          activeClipName: preset.defaultClip,
                        });
                        setStatusNote(`Base 3D "${preset.label}" aplicada.`);
                      }}
                      className="rpg-btn px-2.5 py-1.5 text-[12px] text-[#ebd084] cursor-pointer"
                    >
                      Usar {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    aria-label="Caminho do modelo base no GitHub"
                    data-testid="char-creator-github-path-input"
                    value={githubPathInput}
                    onChange={(e) => setGithubPathInput(e.target.value)}
                    placeholder="/assets/aporia3d/characters/simple-character-psx.glb"
                    className="flex-1 min-w-0 bg-[#090e16] border border-[#6e8191] px-2.5 py-1.5 text-[12px] text-white"
                  />
                  <button
                    type="button"
                    data-testid="char-creator-bind-github-btn"
                    onClick={handleRegisterGithubModel}
                    className="rpg-nav-btn px-3 py-1.5 text-[12px] whitespace-nowrap cursor-pointer"
                  >
                    Vincular GitHub
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="char-creator-upload-local-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rpg-nav-btn active py-2 px-3 text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#ebd084]" />
                  <span>Testar Modelo Local (.GLB / .FBX do itch.io)</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div ref={mountRef} className="w-full h-full" />
              <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
                <span className="px-2 py-0.5 bg-[#090e16]/90 border border-[#6e8191] text-[11px] text-[#dce6f0]">
                  {recipe.fileName} · {inspection.bonesDetected} ossos ·{' '}
                  {inspection.socketNames.length} encaixes
                </span>
                <span className="px-2 py-0.5 bg-[#090e16]/90 border border-[#6e8191] text-[11px] text-[#ebd084]">
                  Arraste p/ girar 360° · Scroll p/ zoom
                </span>
              </div>
            </>
          )}
        </div>

        {loadError ? (
          <div className="px-2.5 py-1.5 bg-[#2b0d14] border border-[#fb7185] text-[12px] text-[#ffe4e6]">
            {loadError}
          </div>
        ) : statusNote ? (
          <div className="px-2.5 py-1.5 bg-[#0f1a29] border border-[#ebd084]/70 text-[12px] text-[#f8ecd0]">
            {statusNote}
          </div>
        ) : null}
      </div>

      {/* COLUNA 3: INSPETOR COMPLETO DE CUSTOMIZAÇÃO (SALVO EM LOCALSTORAGE + JSON) */}
      <div className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
        <div className="grid grid-cols-4 gap-1 shrink-0 pb-2 border-b border-white/15">
          {(
            [
              { id: 'corpo', label: 'Corpo', Icon: Ruler },
              { id: 'aparencia', label: 'Pele/Cor', Icon: Palette },
              { id: 'encaixes', label: 'Vestes', Icon: Layers },
              { id: 'animacoes', label: 'Animação', Icon: Play },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              data-testid={`char-inspector-tab-${id}`}
              onClick={() => setInspectorTab(id)}
              className={`py-1.5 px-1 border text-[12px] font-bold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer ${
                inspectorTab === id
                  ? 'bg-[#254473] border-[#ebd084] text-white'
                  : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-0.5">
          {inspectorTab === 'corpo' ? (
            <div className="space-y-3">
              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-2">
                <div className="flex justify-between text-[13px] font-bold">
                  <span className="text-[#ebd084]">Altura Real (Lei 4)</span>
                  <span className="text-white tabular-nums">
                    {recipe.heightMeters.toFixed(2)} m ({worldHeightU}u)
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Altura em metros"
                  data-testid="char-height-slider"
                  min={1.45}
                  max={2.35}
                  step={0.01}
                  value={recipe.heightMeters}
                  onChange={(e) => patchRecipe({ heightMeters: Number(e.target.value) })}
                  className="w-full accent-[#ebd084]"
                />
              </div>

              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-2">
                <div className="flex justify-between text-[13px] font-bold">
                  <span className="text-[#c7d6e6]">Largura de Ombros</span>
                  <span className="text-white tabular-nums">
                    {Math.round(recipe.shoulderScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Largura de ombros"
                  min={0.8}
                  max={1.3}
                  step={0.02}
                  value={recipe.shoulderScale}
                  onChange={(e) => patchRecipe({ shoulderScale: Number(e.target.value) })}
                  className="w-full accent-[#ebd084]"
                />
              </div>

              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-2">
                <div className="flex justify-between text-[13px] font-bold">
                  <span className="text-[#c7d6e6]">Profundidade do Torso</span>
                  <span className="text-white tabular-nums">
                    {Math.round(recipe.torsoScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Profundidade do torso"
                  min={0.8}
                  max={1.3}
                  step={0.02}
                  value={recipe.torsoScale}
                  onChange={(e) => patchRecipe({ torsoScale: Number(e.target.value) })}
                  className="w-full accent-[#ebd084]"
                />
              </div>

              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-2">
                <div className="flex justify-between text-[13px] font-bold">
                  <span className="text-[#c7d6e6]">Proporção da Cabeça</span>
                  <span className="text-white tabular-nums">
                    {Math.round(recipe.headScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Proporção da cabeça"
                  min={0.85}
                  max={1.2}
                  step={0.02}
                  value={recipe.headScale}
                  onChange={(e) => patchRecipe({ headScale: Number(e.target.value) })}
                  className="w-full accent-[#ebd084]"
                />
              </div>
            </div>
          ) : inspectorTab === 'aparencia' ? (
            <div className="space-y-3">
              {(
                [
                  {
                    label: 'Tom de Pele',
                    field: 'skinHex' as const,
                    swatches: CHARACTER_SKIN_SWATCHES,
                  },
                  {
                    label: 'Cor dos Olhos',
                    field: 'eyeHex' as const,
                    swatches: CHARACTER_EYE_SWATCHES,
                  },
                  {
                    label: 'Cor do Cabelo',
                    field: 'hairHex' as const,
                    swatches: CHARACTER_HAIR_SWATCHES,
                  },
                  {
                    label: 'Veste Primária',
                    field: 'outfitPrimaryHex' as const,
                    swatches: CHARACTER_OUTFIT_SWATCHES,
                  },
                  {
                    label: 'Metais & Detalhes',
                    field: 'outfitAccentHex' as const,
                    swatches: CHARACTER_OUTFIT_SWATCHES,
                  },
                ] as const
              ).map((group) => (
                <div
                  key={group.field}
                  className="p-2 bg-[#0e1522] border border-white/15 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#ebd084]">{group.label}</span>
                    <input
                      type="color"
                      aria-label={group.label}
                      value={recipe[group.field]}
                      onChange={(e) => patchRecipe({ [group.field]: e.target.value })}
                      className="w-7 h-5 bg-transparent border border-white/30 cursor-pointer"
                    />
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {group.swatches.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        title={sw.label}
                        onClick={() => patchRecipe({ [group.field]: sw.hex })}
                        className={`h-6 border-2 cursor-pointer ${
                          recipe[group.field].toLowerCase() === sw.hex.toLowerCase()
                            ? 'border-[#ebd084]'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
              ))}

              {inspection.morphNames.length > 0 ? (
                <div className="p-2.5 bg-[#0e1522] border border-[#4ce0f5]/40 space-y-2">
                  <div className="text-[12px] font-bold text-[#4ce0f5] uppercase">
                    Morph Targets Faciais Detectados ({inspection.morphNames.length})
                  </div>
                  {inspection.morphNames.map((mName) => (
                    <div key={mName} className="space-y-1">
                      <div className="flex justify-between text-[11px] text-[#dce6f0]">
                        <span className="truncate">{mName}</span>
                        <span>{Math.round((recipe.morphWeights[mName] ?? 0) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={recipe.morphWeights[mName] ?? 0}
                        onChange={(e) =>
                          patchRecipe({
                            morphWeights: {
                              ...recipe.morphWeights,
                              [mName]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full accent-[#4ce0f5]"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : inspectorTab === 'encaixes' ? (
            <div className="space-y-2.5">
              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-2">
                <div className="text-[12px] font-bold text-[#ebd084] uppercase">
                  Acoplar Peça 3D em Encaixe (Socket)
                </div>
                <select
                  aria-label="Selecionar Encaixe"
                  value={newSocket}
                  onChange={(e) => setNewSocket(e.target.value as CharacterSocketId)}
                  className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-[12px] text-white"
                >
                  {(Object.keys(CHARACTER_SOCKET_LABELS) as CharacterSocketId[]).map((sock) => (
                    <option key={sock} value={sock}>
                      {CHARACTER_SOCKET_LABELS[sock]}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Selecionar Peça 3D"
                  value={newAttachAssetId}
                  onChange={(e) => setNewAttachAssetId(e.target.value)}
                  className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-[12px] text-white"
                >
                  {ATTACHABLE_PROPS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="char-add-attachment-btn"
                  onClick={handleAddAttachment}
                  className="w-full rpg-nav-btn active py-1.5 text-[12px] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Acoplar no Personagem</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {recipe.attachments.length === 0 ? (
                  <p className="text-[12px] text-[#9eb4c7] p-2 border border-white/10 bg-[#0d1420]">
                    Nenhum equipamento acoplado aos ossos ainda.
                  </p>
                ) : (
                  recipe.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="p-2 bg-[#0e1522] border border-[#6e8191] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-white truncate">
                            {att.label}
                          </div>
                          <div className="text-[11px] text-[#ebd084]">
                            {CHARACTER_SOCKET_LABELS[att.socket]}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remover ${att.label}`}
                          onClick={() =>
                            patchRecipe({
                              attachments: recipe.attachments.filter((x) => x.id !== att.id),
                            })
                          }
                          className="rpg-btn p-1 text-[#fda4af] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[#b8c7d6]">
                        <span>Escala</span>
                        <input
                          type="range"
                          min={0.2}
                          max={1.8}
                          step={0.05}
                          value={att.scale}
                          onChange={(e) =>
                            patchRecipe({
                              attachments: recipe.attachments.map((x) =>
                                x.id === att.id ? { ...x, scale: Number(e.target.value) } : x,
                              ),
                            })
                          }
                          className="flex-1 accent-[#ebd084]"
                        />
                        <span className="tabular-nums">{att.scale.toFixed(2)}x</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#ebd084] uppercase">
                    Reprodutor de Animações (AnimationMixer)
                  </span>
                  <button
                    type="button"
                    onClick={() => setAnimPlaying((v) => !v)}
                    className="rpg-btn px-2 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {animPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{animPlaying ? 'Pausar' : 'Reproduzir'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[12px] text-[#c7d6e6]">
                  <span>Velocidade</span>
                  <input
                    type="range"
                    min={0.25}
                    max={2.0}
                    step={0.05}
                    value={animSpeed}
                    onChange={(e) => setAnimSpeed(Number(e.target.value))}
                    className="flex-1 accent-[#ebd084]"
                  />
                  <span className="tabular-nums">{animSpeed.toFixed(2)}x</span>
                </div>

                {inspection.clipNames.length > 0 ? (
                  <div className="space-y-1 pt-1">
                    {inspection.clipNames.map((clipName) => (
                      <button
                        key={clipName}
                        type="button"
                        onClick={() => patchRecipe({ activeClipName: clipName })}
                        className={`w-full px-2 py-1.5 border text-left text-[12px] font-bold cursor-pointer ${
                          recipe.activeClipName === clipName
                            ? 'bg-[#254473] border-[#ebd084] text-white'
                            : 'bg-[#090e16] border-[#526577] text-[#c7d6e6]'
                        }`}
                      >
                        {clipName}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[12px] text-[#9eb4c7]">
                    Nenhum clipe de animação carregado ainda. Assim que você subir um .GLB/.FBX
                    animado (Idle, Walk, Run, Attack), os clipes aparecerão aqui.
                  </p>
                )}
              </div>

              <div className="p-2.5 bg-[#0e1522] border border-white/15 space-y-1 text-[12px]">
                <div className="font-bold text-[#4ce0f5]">Diagnóstico do Esqueleto &amp; Materiais</div>
                <div className="text-[#c7d6e6]">Ossos detectados: {inspection.bonesDetected}</div>
                <div className="text-[#c7d6e6]">
                  Encaixes mapeados:{' '}
                  {inspection.socketNames.length > 0 ? inspection.socketNames.join(', ') : 'Aguardando modelo'}
                </div>
                <div className="text-[#c7d6e6]">
                  Canais de cor:{' '}
                  {inspection.materialSlots.length > 0
                    ? inspection.materialSlots.join(', ')
                    : 'Pele, Olhos, Cabelo, Veste, Metal'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

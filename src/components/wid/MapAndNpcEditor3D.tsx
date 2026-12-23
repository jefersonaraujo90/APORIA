import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Box,
  Compass,
  Copy,
  DoorOpen,
  Flame,
  Grid3X3,
  Plus,
  Skull,
  Sparkles,
  Trash2,
  UserRound,
} from 'lucide-react';
import {
  PSX_ASSET_PATHS,
  PSX_EXPLORATION_ZONES,
  PSX_ZONES_MAP,
  type PsxZoneId,
  psxTerrainHeightAt,
} from '../../data/psxAssets';
import {
  APORIA_MONSTER_PRESETS,
  APORIA_MONSTER_PRESETS_MAP,
  type AporiaMonsterPresetId,
} from '../../data/aporiaGithubPack';
import {
  ENGINE_PLACEABLE_PROPS,
  makeEngineEntityId,
  type AporiaEngineProjectV1,
  type PlacedMapLight,
  type PlacedMapPortal,
  type PlacedMapProp,
  type WorldActorModelPresetId,
  type WorldActorSpawn,
} from '../../game/aporiaEngine3d';
import {
  buildPlacedPropObject,
  buildWorldActorMesh,
  loadPsxTextureCached,
  type SharedLoaderCaches,
} from '../../game/enginePropMeshBuilder';

export interface MapAndNpcEditor3DProps {
  mode: 'maps' | 'actors';
  zoneId: PsxZoneId;
  onChangeZone: (z: PsxZoneId) => void;
  project: AporiaEngineProjectV1;
  onUpdateProject: (updater: (prev: AporiaEngineProjectV1) => AporiaEngineProjectV1) => void;
  onTestInExploration: () => void;
}

type MapToolKind = 'prop' | 'light' | 'portal';
type ActorToolKind = 'enemy' | 'npc';

export const MapAndNpcEditor3D: React.FC<MapAndNpcEditor3DProps> = ({
  mode,
  zoneId,
  onChangeZone,
  project,
  onUpdateProject,
  onTestInExploration,
}) => {
  const [mapTool, setMapTool] = useState<MapToolKind>('prop');
  const [propCategoryFilter, setPropCategoryFilter] = useState<string>('todos');
  const [selectedAssetId, setSelectedAssetId] = useState<string>(ENGINE_PLACEABLE_PROPS[0].id);
  const [actorTool, setActorTool] = useState<ActorToolKind>('enemy');
  const [selectedMonsterPreset, setSelectedMonsterPreset] =
    useState<AporiaMonsterPresetId>('skeleton_warrior_grave');
  const [gridSnap, setGridSnap] = useState<boolean>(true);
  const [selectedEntity, setSelectedEntity] = useState<{
    kind: 'prop' | 'light' | 'portal' | 'actor';
    id: string;
  } | null>(null);
  const [editorHint, setEditorHint] = useState<string>(
    mode === 'maps'
      ? 'Clique no chão 3D para posicionar objetos/luzes ou arraste para girar a câmera.'
      : 'Clique no chão 3D para colocar um Inimigo ou NPC na zona atual.',
  );

  const filteredProps = useMemo(
    () =>
      propCategoryFilter === 'todos'
        ? ENGINE_PLACEABLE_PROPS
        : ENGINE_PLACEABLE_PROPS.filter((p) => p.category === propCategoryFilter),
    [propCategoryFilter],
  );

  const mountRef = useRef<HTMLDivElement | null>(null);

  const zoneProps = useMemo(
    () => project.customProps.filter((p) => p.zoneId === zoneId),
    [project.customProps, zoneId],
  );
  const zoneLights = useMemo(
    () => project.customLights.filter((l) => l.zoneId === zoneId),
    [project.customLights, zoneId],
  );
  const zonePortals = useMemo(
    () => project.customPortals.filter((p) => p.zoneId === zoneId),
    [project.customPortals, zoneId],
  );
  const zoneActors = useMemo(
    () => project.worldActors.filter((a) => a.zoneId === zoneId),
    [project.worldActors, zoneId],
  );

  const zoneIdRef = useRef(zoneId);
  const modeRef = useRef(mode);
  const mapToolRef = useRef(mapTool);
  const selectedAssetIdRef = useRef(selectedAssetId);
  const actorToolRef = useRef(actorTool);
  const selectedMonsterPresetRef = useRef(selectedMonsterPreset);
  const gridSnapRef = useRef(gridSnap);
  const onUpdateRef = useRef(onUpdateProject);

  useEffect(() => {
    zoneIdRef.current = zoneId;
    modeRef.current = mode;
    mapToolRef.current = mapTool;
    selectedAssetIdRef.current = selectedAssetId;
    actorToolRef.current = actorTool;
    selectedMonsterPresetRef.current = selectedMonsterPreset;
    gridSnapRef.current = gridSnap;
    onUpdateRef.current = onUpdateProject;
  }, [zoneId, mode, mapTool, selectedAssetId, actorTool, selectedMonsterPreset, gridSnap, onUpdateProject]);

  const spawnAtCoords = (rawX: number, rawZ: number) => {
    const snap = gridSnapRef.current;
    const x = snap ? Math.round(rawX / 2) * 2 : Number(rawX.toFixed(1));
    const z = snap ? Math.round(rawZ / 2) * 2 : Number(rawZ.toFixed(1));
    const zId = zoneIdRef.current;

    if (modeRef.current === 'maps') {
      if (mapToolRef.current === 'prop') {
        const def =
          ENGINE_PLACEABLE_PROPS.find((p) => p.id === selectedAssetIdRef.current) ??
          ENGINE_PLACEABLE_PROPS[0];
        const nextProp: PlacedMapProp = {
          id: makeEngineEntityId('prop'),
          zoneId: zId,
          assetId: def.id,
          label: def.label,
          x,
          y: 0,
          z,
          rotY: 0,
          scale: def.defaultScale,
          tintHex: '#ffffff',
          hasCollision: def.defaultCollision,
        };
        onUpdateRef.current((prev) => ({
          ...prev,
          customProps: [...prev.customProps, nextProp],
        }));
        setSelectedEntity({ kind: 'prop', id: nextProp.id });
        setEditorHint(`Objeto "${def.label}" adicionado em (${x}, ${z}).`);
      } else if (mapToolRef.current === 'light') {
        const nextLight: PlacedMapLight = {
          id: makeEngineEntityId('light'),
          zoneId: zId,
          label: 'Tocha / Luz Pontual',
          x,
          y: 3.4,
          z,
          colorHex: '#ffb84d',
          intensity: 4.2,
          distance: 24,
          flicker: true,
        };
        onUpdateRef.current((prev) => ({
          ...prev,
          customLights: [...prev.customLights, nextLight],
        }));
        setSelectedEntity({ kind: 'light', id: nextLight.id });
        setEditorHint(`Luz dinâmica adicionada em (${x}, ${z}).`);
      } else {
        const otherZone =
          PSX_EXPLORATION_ZONES.find((zz) => zz.id !== zId)?.id ?? 'cidadela_sunavesta';
        const nextPortal: PlacedMapPortal = {
          id: makeEngineEntityId('portal'),
          zoneId: zId,
          label: `Portal → ${PSX_ZONES_MAP[otherZone].name.split(' ')[0]}`,
          x,
          z,
          targetZoneId: otherZone,
        };
        onUpdateRef.current((prev) => ({
          ...prev,
          customPortals: [...prev.customPortals, nextPortal],
        }));
        setSelectedEntity({ kind: 'portal', id: nextPortal.id });
        setEditorHint(`Portal de viagem adicionado em (${x}, ${z}).`);
      }
    } else {
      const isEnemy = actorToolRef.current === 'enemy';
      const monsterSpec = isEnemy
        ? APORIA_MONSTER_PRESETS_MAP[selectedMonsterPresetRef.current]
        : APORIA_MONSTER_PRESETS_MAP.knight_guard;
      const nextActor: WorldActorSpawn = {
        id: makeEngineEntityId(isEnemy ? 'enemy' : 'npc'),
        zoneId: zId,
        kind: isEnemy ? 'enemy' : 'npc',
        name: isEnemy
          ? monsterSpec.label.replace(/\s*\(3D\)$/, '')
          : 'Sentinela da Guarda',
        roleTitle: isEnemy ? monsterSpec.roleTitle : 'Guarda Aliado · Aenara',
        modelPresetId: isEnemy ? monsterSpec.id : 'knight_guard',
        x,
        z,
        rotY: 0,
        patrolRadius: isEnemy ? 6 : 0,
        visionRangeBlocks: 9,
        noiseThresholdBlocks: 10,
        maxHp: isEnemy ? monsterSpec.defaultHp : 420,
        ad: isEnemy ? monsterSpec.defaultAd : 0,
        ap: isEnemy ? monsterSpec.defaultAp : 0,
        ar: isEnemy ? monsterSpec.defaultAr : 40,
        mr: isEnemy ? monsterSpec.defaultMr : 40,
        attackRangeBlocks: 3.5,
        goldReward: isEnemy ? monsterSpec.defaultGold : 0,
        dialogueText: isEnemy
          ? ''
          : '"— Mantenha sua arma pronta. As criaturas das catacumbas rondam esta região."',
      };
      onUpdateRef.current((prev) => ({
        ...prev,
        worldActors: [...prev.worldActors, nextActor],
      }));
      setSelectedEntity({ kind: 'actor', id: nextActor.id });
      setEditorHint(`${nextActor.name} posicionado em (${x}, ${z}).`);
    }
  };

  // Interactive Three.js 3D Editor Viewport
  const sceneSyncRef = useRef<(() => void) | null>(null);
  const projectRef = useRef(project);
  const selectedEntityRef = useRef(selectedEntity);

  useEffect(() => {
    projectRef.current = project;
    selectedEntityRef.current = selectedEntity;
    sceneSyncRef.current?.();
  }, [project, zoneId, selectedEntity]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let disposed = false;
    let rafId = 0;
    let syncToken = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const initW = Math.max(300, mount.clientWidth);
    const initH = Math.max(240, mount.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'crosshair';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1724);
    scene.fog = new THREE.FogExp2(0x0f1724, 0.0085);

    const camera = new THREE.PerspectiveCamera(50, initW / initH, 0.2, 260);
    let orbitYaw = 0.52;
    let orbitPitch = 0.62;
    let orbitDist = 54;
    let targetX = 0;
    let targetZ = 6;

    scene.add(new THREE.HemisphereLight(0xa3bfd9, 0x201d1c, 1.05));
    const dirLight = new THREE.DirectionalLight(0xfff1d6, 1.5);
    dirLight.position.set(28, 48, 22);
    scene.add(dirLight);

    const caches: SharedLoaderCaches = {
      texLoader: new THREE.TextureLoader(),
      textureCache: new Map(),
      fbxCache: new Map(),
      glbCache: new Map(),
    };

    const gridHelper = new THREE.GridHelper(110, 55, 0xcea17a, 0x2a394a);
    gridHelper.position.y = 0.06;
    scene.add(gridHelper);

    let groundMesh: THREE.Mesh | null = null;
    let entitiesGroup = new THREE.Group();
    scene.add(entitiesGroup);
    let actorMixers: THREE.AnimationMixer[] = [];

    const updateCamera = () => {
      const cx = targetX + Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      const cy = Math.max(3, Math.sin(orbitPitch) * orbitDist);
      const cz = targetZ + Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(targetX, 0, targetZ);
    };

    const rebuildGround = (zId: PsxZoneId) => {
      if (groundMesh) {
        scene.remove(groundMesh);
        groundMesh.geometry.dispose();
        (groundMesh.material as THREE.Material).dispose();
        groundMesh = null;
      }
      const geo = new THREE.PlaneGeometry(116, 116, 36, 36);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, psxTerrainHeightAt(zId, pos.getX(i), pos.getZ(i)));
      }
      geo.computeVertexNormals();
      const texUrl =
        zId === 'floresta_yavanna'
          ? PSX_ASSET_PATHS.forestGroundTex.wildGrass
          : zId === 'cidadela_sunavesta'
            ? `${PSX_ASSET_PATHS.medievalTexBase}Paving-Cobble.png`
            : zId === 'palacio_drakta'
              ? `${PSX_ASSET_PATHS.medievalTexBase}Paving-Square.png`
              : `${PSX_ASSET_PATHS.industrialTexBase}Concrete.png`;
      const mat = new THREE.MeshStandardMaterial({
        map: loadPsxTextureCached(caches, texUrl, 22, 22),
        roughness: 0.9,
      });
      groundMesh = new THREE.Mesh(geo, mat);
      scene.add(groundMesh);
    };

    const syncEntities = async () => {
      const token = ++syncToken;
      const zId = zoneIdRef.current;
      rebuildGround(zId);

      actorMixers.forEach((m) => m.stopAllAction());
      actorMixers = [];
      scene.remove(entitiesGroup);
      entitiesGroup = new THREE.Group();
      scene.add(entitiesGroup);

      // Show player spawn beacon
      const sp = PSX_ZONES_MAP[zId].spawn;
      const spBeacon = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 2.6, 6),
        new THREE.MeshBasicMaterial({ color: 0x34d399 }),
      );
      spBeacon.position.set(sp.x, psxTerrainHeightAt(zId, sp.x, sp.z) + 1.3, sp.z);
      entitiesGroup.add(spBeacon);

      const proj = projectRef.current;
      const sel = selectedEntityRef.current;

      // Render placed lights
      for (const l of proj.customLights.filter((item) => item.zoneId === zId)) {
        const gY = psxTerrainHeightAt(zId, l.x, l.z);
        const col = new THREE.Color(l.colorHex || '#ffb84d');
        const pt = new THREE.PointLight(col, l.intensity, l.distance, 1.6);
        pt.position.set(l.x, gY + l.y, l.z);
        entitiesGroup.add(pt);

        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(sel?.id === l.id ? 0.72 : 0.48, 0),
          new THREE.MeshBasicMaterial({ color: col }),
        );
        orb.position.set(l.x, gY + l.y, l.z);
        entitiesGroup.add(orb);
      }

      // Render placed portals
      for (const p of proj.customPortals.filter((item) => item.zoneId === zId)) {
        const gY = psxTerrainHeightAt(zId, p.x, p.z);
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(1.6, 0.18, 8, 20),
          new THREE.MeshBasicMaterial({
            color: sel?.id === p.id ? 0xfef08a : 0x60a5fa,
          }),
        );
        torus.position.set(p.x, gY + 2.1, p.z);
        entitiesGroup.add(torus);
      }

      // Render placed props
      for (const prop of proj.customProps.filter((item) => item.zoneId === zId)) {
        const gY = psxTerrainHeightAt(zId, prop.x, prop.z);
        const obj = await buildPlacedPropObject({ ...prop, y: gY + prop.y }, caches);
        if (disposed || token !== syncToken) return;
        if (sel?.id === prop.id) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.8, 2.2, 24),
            new THREE.MeshBasicMaterial({ color: 0xebd084, side: THREE.DoubleSide }),
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.12;
          obj.add(ring);
        }
        entitiesGroup.add(obj);
      }

      // Render placed NPCs & Enemies with visual patrol rings
      for (const actor of proj.worldActors.filter((item) => item.zoneId === zId)) {
        const gY = psxTerrainHeightAt(zId, actor.x, actor.z);
        const built = await buildWorldActorMesh(actor, caches);
        if (disposed || token !== syncToken) return;
        built.root.position.set(actor.x, gY, actor.z);
        built.root.rotation.y = actor.rotY;

        const isSel = sel?.id === actor.id;
        const markerColor = isSel
          ? 0xfef08a
          : actor.kind === 'enemy'
            ? 0xf43f5e
            : 0x38bdf8;
        const baseRing = new THREE.Mesh(
          new THREE.RingGeometry(1.0, 1.35, 20),
          new THREE.MeshBasicMaterial({ color: markerColor, side: THREE.DoubleSide }),
        );
        baseRing.rotation.x = -Math.PI / 2;
        baseRing.position.y = 0.12;
        built.root.add(baseRing);

        if (actor.patrolRadius > 0.5) {
          const patrolRing = new THREE.Mesh(
            new THREE.RingGeometry(actor.patrolRadius - 0.14, actor.patrolRadius, 32),
            new THREE.MeshBasicMaterial({
              color: markerColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.45,
            }),
          );
          patrolRing.rotation.x = -Math.PI / 2;
          patrolRing.position.y = 0.1;
          built.root.add(patrolRing);
        }
        if (built.mixer) {
          actorMixers.push(built.mixer);
        }
        entitiesGroup.add(built.root);
      }

      renderer.render(scene, camera);
    };

    sceneSyncRef.current = () => {
      void syncEntities();
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragging = false;
    let dragDist = 0;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      dragDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      dragDist += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;
      if (e.shiftKey || e.buttons === 2) {
        const panScale = orbitDist * 0.002;
        targetX -= Math.cos(orbitYaw) * dx * panScale;
        targetZ += Math.sin(orbitYaw) * dx * panScale;
      } else {
        orbitYaw -= dx * 0.008;
        orbitPitch = Math.max(0.2, Math.min(1.38, orbitPitch + dy * 0.007));
      }
      updateCamera();
      renderer.render(scene, camera);
    };
    const onUp = (e: PointerEvent) => {
      const wasClick = dragging && dragDist < 6 && e.button === 0;
      dragging = false;
      if (!wasClick || !groundMesh) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(groundMesh, false);
      if (hits.length > 0) {
        spawnAtCoords(hits[0].point.x, hits[0].point.z);
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      orbitDist = Math.max(16, Math.min(115, orbitDist + e.deltaY * 0.04));
      updateCamera();
      renderer.render(scene, camera);
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObs = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(280, mount.clientWidth);
      const h = Math.max(220, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    });
    resizeObs.observe(mount);

    updateCamera();
    void syncEntities();

    let lastLoopT = performance.now();
    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastLoopT) / 1000);
      lastLoopT = now;
      for (const m of actorMixers) {
        m.update(dt);
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      sceneSyncRef.current = null;
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      if (groundMesh) {
        groundMesh.geometry.dispose();
        (groundMesh.material as THREE.Material).dispose();
      }
      caches.textureCache.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const selectedProp =
    selectedEntity?.kind === 'prop'
      ? project.customProps.find((p) => p.id === selectedEntity.id) ?? null
      : null;
  const selectedLight =
    selectedEntity?.kind === 'light'
      ? project.customLights.find((l) => l.id === selectedEntity.id) ?? null
      : null;
  const selectedPortal =
    selectedEntity?.kind === 'portal'
      ? project.customPortals.find((p) => p.id === selectedEntity.id) ?? null
      : null;
  const selectedActor =
    selectedEntity?.kind === 'actor'
      ? project.worldActors.find((a) => a.id === selectedEntity.id) ?? null
      : null;

  return (
    <div
      data-testid={mode === 'maps' ? 'map-builder-3d-studio' : 'npc-enemy-editor-3d-studio'}
      className="w-full h-full grid grid-cols-1 lg:grid-cols-[26fr_45fr_29fr] gap-2.5 min-h-0 overflow-hidden"
    >
      {/* COLUNA 1: PALETA DE FERRAMENTAS & ZONA ATIVA */}
      <div className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-hidden">
        <div className="pb-2 border-b border-white/15 shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="rpg-label text-[16px] inline-flex items-center gap-1.5">
              {mode === 'maps' ? (
                <Box className="w-4 h-4 text-[#ebd084]" />
              ) : (
                <Skull className="w-4 h-4 text-[#fb7185]" />
              )}
              <span>{mode === 'maps' ? 'MONTADOR DE MAPAS 3D' : 'EDITOR DE NPCS & INIMIGOS'}</span>
            </h3>
          </div>

          <select
            aria-label="Selecionar Zona para Edição"
            data-testid="editor-zone-select"
            value={zoneId}
            onChange={(e) => {
              setSelectedEntity(null);
              onChangeZone(e.target.value as PsxZoneId);
            }}
            className="w-full bg-[#0d1420] border-2 border-[#6e8191] text-white font-bold text-[13px] px-2 py-1 cursor-pointer"
          >
            {PSX_EXPLORATION_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </div>

        {mode === 'maps' ? (
          <>
            <div className="grid grid-cols-3 gap-1 shrink-0">
              {(
                [
                  { id: 'prop', label: 'Objetos', Icon: Box },
                  { id: 'light', label: 'Luzes', Icon: Flame },
                  { id: 'portal', label: 'Portais', Icon: DoorOpen },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`map-tool-${id}`}
                  onClick={() => setMapTool(id)}
                  className={`py-1.5 px-1 border text-[12px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    mapTool === id
                      ? 'bg-[#254473] border-[#ebd084] text-white'
                      : 'bg-[#101824] border-[#526577] text-[#c7d6e6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {mapTool === 'prop' ? (
              <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
                <div className="flex flex-wrap gap-1 shrink-0">
                  {(
                    [
                      { id: 'todos', label: 'Todos' },
                      { id: 'masmorra', label: 'Masmorra' },
                      { id: 'arquitetura', label: 'Arquit.' },
                      { id: 'natureza', label: 'Natur.' },
                      { id: 'industrial', label: 'Industr.' },
                      { id: 'reliquia', label: 'Relíq.' },
                      { id: 'armas', label: 'Armas' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      data-testid={`map-prop-cat-${cat.id}`}
                      onClick={() => setPropCategoryFilter(cat.id)}
                      className={`px-1.5 py-0.5 border text-[10px] font-bold uppercase cursor-pointer ${
                        propCategoryFilter === cat.id
                          ? 'bg-[#254473] border-[#ebd084] text-white'
                          : 'bg-[#0e1522] border-[#526577] text-[#b8c7d6] hover:border-[#ebd084]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
                  {filteredProps.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`map-asset-pick-${p.id}`}
                      onClick={() => setSelectedAssetId(p.id)}
                      className={`w-full px-2.5 py-1.5 border text-left flex items-center justify-between gap-2 cursor-pointer ${
                        selectedAssetId === p.id
                          ? 'bg-[#254473] border-[#ebd084] text-white'
                          : 'bg-[#101824] border-[#526577] text-[#c7d6e6] hover:border-[#ebd084]'
                      }`}
                    >
                      <span className="text-[12px] font-bold truncate">{p.label}</span>
                      <span className="text-[10px] uppercase text-[#ebd084] shrink-0">
                        {p.category}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 p-3 bg-[#0e1522] border border-white/15 text-[12px] text-[#c7d6e6] space-y-2">
                <div className="font-bold text-[#ebd084]">
                  {mapTool === 'light'
                    ? 'Ferramenta de Luz Dinâmica'
                    : 'Ferramenta de Portal entre Zonas'}
                </div>
                <p className="leading-relaxed">
                  {mapTool === 'light'
                    ? 'Clique em qualquer ponto do terreno 3D para adicionar uma tocha/lanterna com luz real, alcance configurável e tremulação.'
                    : 'Clique no terreno para posicionar um portal luminoso que permite viajar instantaneamente para outra zona na Exploração 3D.'}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="actor-tool-enemy"
                onClick={() => setActorTool('enemy')}
                className={`py-2 px-2 border text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  actorTool === 'enemy'
                    ? 'bg-[#5d020a] border-[#ebd084] text-white'
                    : 'bg-[#101824] border-[#526577] text-[#c7d6e6]'
                }`}
              >
                <Skull className="w-4 h-4 text-[#fb7185]" />
                <span>Inimigo</span>
              </button>
              <button
                type="button"
                data-testid="actor-tool-npc"
                onClick={() => setActorTool('npc')}
                className={`py-2 px-2 border text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  actorTool === 'npc'
                    ? 'bg-[#1c3d59] border-[#ebd084] text-white'
                    : 'bg-[#101824] border-[#526577] text-[#c7d6e6]'
                }`}
              >
                <UserRound className="w-4 h-4 text-[#4ce0f5]" />
                <span>NPC Aliado</span>
              </button>
            </div>

            {actorTool === 'enemy' ? (
              <label className="block space-y-1 shrink-0">
                <span className="text-[11px] font-bold uppercase text-[#ebd084]">
                  Monstro 3D Animado p/ Posicionar
                </span>
                <select
                  aria-label="Selecionar Monstro 3D para Posicionar"
                  data-testid="actor-monster-preset-select"
                  value={selectedMonsterPreset}
                  onChange={(e) => setSelectedMonsterPreset(e.target.value as AporiaMonsterPresetId)}
                  className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-[12px] text-white cursor-pointer"
                >
                  {APORIA_MONSTER_PRESETS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} — HP {m.defaultHp}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
              <div className="text-[11px] font-bold uppercase text-[#ebd084]">
                Entidades na Zona ({zoneActors.length})
              </div>
              {zoneActors.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  data-testid={`editor-actor-row-${a.id}`}
                  onClick={() => setSelectedEntity({ kind: 'actor', id: a.id })}
                  className={`w-full px-2.5 py-2 border text-left cursor-pointer ${
                    selectedEntity?.id === a.id
                      ? 'bg-[#254473] border-[#ebd084] text-white'
                      : 'bg-[#101824] border-[#526577] text-[#c7d6e6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[13px] font-bold truncate">{a.name}</span>
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        a.kind === 'enemy' ? 'text-[#fb7185]' : 'text-[#4ce0f5]'
                      }`}
                    >
                      {a.kind === 'enemy' ? `HP ${a.maxHp}` : 'NPC'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9eb4c7]">
                    ({a.x}, {a.z}) · Patrulha {a.patrolRadius}u · Visão {a.visionRangeBlocks} Bl
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="shrink-0 pt-2 border-t border-white/15 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="editor-quick-spawn-btn"
            onClick={() => spawnAtCoords(0, 12)}
            className="rpg-nav-btn py-1.5 px-2 text-[12px] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#ebd084]" />
            <span>Colocar na Trilha</span>
          </button>
          <button
            type="button"
            data-testid="editor-test-in-game-btn"
            onClick={onTestInExploration}
            className="rpg-nav-btn active py-1.5 px-2 text-[12px] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 text-[#ebd084]" />
            <span>Testar no Mapa</span>
          </button>
        </div>
      </div>

      {/* COLUNA 2: PALCO 3D INTERATIVO DO EDITOR (RAYCAST PLACEMENT + ORBIT) */}
      <div className="rpg-window p-2.5 flex flex-col gap-2 min-h-0 overflow-hidden">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <span className="text-[12px] font-bold text-[#f8ecd0] truncate">{editorHint}</span>
          <button
            type="button"
            onClick={() => setGridSnap((v) => !v)}
            className={`px-2 py-0.5 border text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
              gridSnap
                ? 'bg-[#254473] border-[#ebd084] text-white'
                : 'bg-[#101824] border-[#526577] text-[#9eb4c7]'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Grade 2u {gridSnap ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div
          data-testid="engine-3d-editor-viewport"
          className="relative flex-1 min-h-[260px] bg-[#0b111b] border-2 border-[#6e8191] overflow-hidden"
        >
          <div ref={mountRef} className="w-full h-full" />
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[11px] pointer-events-none">
            <span className="px-2 py-0.5 bg-[#090e16]/90 border border-[#6e8191] text-[#dce6f0]">
              Objetos: {zoneProps.length} · Luzes: {zoneLights.length} · Portais:{' '}
              {zonePortals.length} · Atores: {zoneActors.length}
            </span>
            <span className="px-2 py-0.5 bg-[#090e16]/90 border border-[#6e8191] text-[#ebd084]">
              Clique: Colocar · Arraste: Orbitar · Scroll: Zoom
            </span>
          </div>
        </div>
      </div>

      {/* COLUNA 3: INSPETOR DE PROPRIEDADES & LISTA DE ITENS NA ZONA */}
      <div className="rpg-window p-3 flex flex-col gap-2.5 min-h-0 overflow-y-auto">
        <div className="pb-2 border-b border-white/15 shrink-0 flex items-center justify-between">
          <span className="rpg-label text-[15px] inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#ebd084]" />
            <span>INSPETOR DA ENTIDADE</span>
          </span>
        </div>

        {selectedProp ? (
          <div className="space-y-2.5 text-[12px]">
            <div className="font-bold text-[14px] text-white">{selectedProp.label}</div>
            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-0.5">
                <span className="text-[#9eb4c7]">Pos X</span>
                <input
                  type="number"
                  value={selectedProp.x}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      customProps: prev.customProps.map((p) =>
                        p.id === selectedProp.id ? { ...p, x: Number(e.target.value) } : p,
                      ),
                    }))
                  }
                  className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-white"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[#9eb4c7]">Pos Z</span>
                <input
                  type="number"
                  value={selectedProp.z}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      customProps: prev.customProps.map((p) =>
                        p.id === selectedProp.id ? { ...p, z: Number(e.target.value) } : p,
                      ),
                    }))
                  }
                  className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-white"
                />
              </label>
            </div>
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Rotação ({Math.round((selectedProp.rotY * 180) / Math.PI)}°)</span>
              <input
                type="range"
                min={0}
                max={6.28}
                step={0.15}
                value={selectedProp.rotY}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customProps: prev.customProps.map((p) =>
                      p.id === selectedProp.id ? { ...p, rotY: Number(e.target.value) } : p,
                    ),
                  }))
                }
                className="w-full accent-[#ebd084]"
              />
            </label>
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Escala ({selectedProp.scale.toFixed(2)}x)</span>
              <input
                type="range"
                min={0.3}
                max={3.0}
                step={0.05}
                value={selectedProp.scale}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customProps: prev.customProps.map((p) =>
                      p.id === selectedProp.id ? { ...p, scale: Number(e.target.value) } : p,
                    ),
                  }))
                }
                className="w-full accent-[#ebd084]"
              />
            </label>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-1.5 text-[#dce6f0]">
                <input
                  type="checkbox"
                  checked={selectedProp.hasCollision}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      customProps: prev.customProps.map((p) =>
                        p.id === selectedProp.id ? { ...p, hasCollision: e.target.checked } : p,
                      ),
                    }))
                  }
                />
                <span>Colisão Sólida</span>
              </label>
              <input
                type="color"
                aria-label="Cor de tingimento do objeto"
                value={selectedProp.tintHex}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customProps: prev.customProps.map((p) =>
                      p.id === selectedProp.id ? { ...p, tintHex: e.target.value } : p,
                    ),
                  }))
                }
                className="w-8 h-6 bg-transparent border border-white/30 cursor-pointer"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const copy: PlacedMapProp = {
                    ...selectedProp,
                    id: makeEngineEntityId('prop'),
                    x: selectedProp.x + 4,
                  };
                  onUpdateProject((prev) => ({
                    ...prev,
                    customProps: [...prev.customProps, copy],
                  }));
                  setSelectedEntity({ kind: 'prop', id: copy.id });
                }}
                className="rpg-btn py-1 px-2 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateProject((prev) => ({
                    ...prev,
                    customProps: prev.customProps.filter((p) => p.id !== selectedProp.id),
                  }));
                  setSelectedEntity(null);
                }}
                className="rpg-btn py-1 px-2 text-[#fda4af] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remover</span>
              </button>
            </div>
          </div>
        ) : selectedLight ? (
          <div className="space-y-2.5 text-[12px]">
            <div className="font-bold text-[14px] text-[#ebd084]">{selectedLight.label}</div>
            <div className="flex items-center justify-between">
              <span className="text-[#c7d6e6]">Cor da Luz</span>
              <input
                type="color"
                value={selectedLight.colorHex}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customLights: prev.customLights.map((l) =>
                      l.id === selectedLight.id ? { ...l, colorHex: e.target.value } : l,
                    ),
                  }))
                }
                className="w-10 h-6 bg-transparent border border-white/30 cursor-pointer"
              />
            </div>
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Intensidade ({selectedLight.intensity.toFixed(1)})</span>
              <input
                type="range"
                min={0.5}
                max={12}
                step={0.5}
                value={selectedLight.intensity}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customLights: prev.customLights.map((l) =>
                      l.id === selectedLight.id ? { ...l, intensity: Number(e.target.value) } : l,
                    ),
                  }))
                }
                className="w-full accent-[#ebd084]"
              />
            </label>
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Alcance ({selectedLight.distance}u)</span>
              <input
                type="range"
                min={8}
                max={60}
                step={2}
                value={selectedLight.distance}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customLights: prev.customLights.map((l) =>
                      l.id === selectedLight.id ? { ...l, distance: Number(e.target.value) } : l,
                    ),
                  }))
                }
                className="w-full accent-[#ebd084]"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-[#dce6f0]">
              <input
                type="checkbox"
                checked={selectedLight.flicker}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customLights: prev.customLights.map((l) =>
                      l.id === selectedLight.id ? { ...l, flicker: e.target.checked } : l,
                    ),
                  }))
                }
              />
              <span>Tremulação de Tocha</span>
            </label>
            <button
              type="button"
              onClick={() => {
                onUpdateProject((prev) => ({
                  ...prev,
                  customLights: prev.customLights.filter((l) => l.id !== selectedLight.id),
                }));
                setSelectedEntity(null);
              }}
              className="w-full rpg-btn py-1.5 text-[#fda4af] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remover Luz</span>
            </button>
          </div>
        ) : selectedPortal ? (
          <div className="space-y-2.5 text-[12px]">
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Nome do Portal</span>
              <input
                type="text"
                value={selectedPortal.label}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customPortals: prev.customPortals.map((pt) =>
                      pt.id === selectedPortal.id ? { ...pt, label: e.target.value } : pt,
                    ),
                  }))
                }
                className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-white"
              />
            </label>
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Zona de Destino</span>
              <select
                value={selectedPortal.targetZoneId}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customPortals: prev.customPortals.map((pt) =>
                      pt.id === selectedPortal.id
                        ? { ...pt, targetZoneId: e.target.value as PsxZoneId }
                        : pt,
                    ),
                  }))
                }
                className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-white"
              >
                {PSX_EXPLORATION_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                onUpdateProject((prev) => ({
                  ...prev,
                  customPortals: prev.customPortals.filter((pt) => pt.id !== selectedPortal.id),
                }));
                setSelectedEntity(null);
              }}
              className="w-full rpg-btn py-1.5 text-[#fda4af] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remover Portal</span>
            </button>
          </div>
        ) : selectedActor ? (
          <div className="space-y-2 text-[12px]">
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Nome</span>
              <input
                type="text"
                value={selectedActor.name}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    worldActors: prev.worldActors.map((a) =>
                      a.id === selectedActor.id ? { ...a, name: e.target.value } : a,
                    ),
                  }))
                }
                className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-white"
              />
            </label>
            <label className="block space-y-0.5">
              <span className="text-[#9eb4c7]">Modelo 3D</span>
              <select
                value={selectedActor.modelPresetId}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    worldActors: prev.worldActors.map((a) =>
                      a.id === selectedActor.id
                        ? { ...a, modelPresetId: e.target.value as WorldActorModelPresetId }
                        : a,
                    ),
                  }))
                }
                className="w-full bg-[#090e16] border border-[#6e8191] px-2 py-1 text-white"
              >
                {APORIA_MONSTER_PRESETS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} ({m.heightU}u)
                  </option>
                ))}
                <option value="psx_skeleton">Esqueleto Clássico PSX (4.3u)</option>
                <option value="psx_skull_totem">Totem do Crânio (Pedestal)</option>
                <option value="character_recipe">Receita Customizada (.GLB/.FBX)</option>
              </select>
            </label>

            {selectedActor.kind === 'enemy' ? (
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { k: 'maxHp', label: 'HP' },
                    { k: 'ad', label: 'AD' },
                    { k: 'ap', label: 'AP' },
                    { k: 'ar', label: 'AR' },
                    { k: 'mr', label: 'MR' },
                    { k: 'goldReward', label: 'Ouro' },
                    { k: 'patrolRadius', label: 'Patrulha' },
                    { k: 'visionRangeBlocks', label: 'Visão Bl' },
                    { k: 'noiseThresholdBlocks', label: 'Ruído Bl' },
                  ] as const
                ).map(({ k, label }) => (
                  <label key={k} className="space-y-0.5">
                    <span className="text-[11px] text-[#ebd084]">{label}</span>
                    <input
                      type="number"
                      value={selectedActor[k]}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          worldActors: prev.worldActors.map((a) =>
                            a.id === selectedActor.id ? { ...a, [k]: Number(e.target.value) } : a,
                          ),
                        }))
                      }
                      className="w-full bg-[#090e16] border border-[#6e8191] px-1.5 py-0.5 text-white tabular-nums"
                    />
                  </label>
                ))}
              </div>
            ) : (
              <label className="block space-y-0.5">
                <span className="text-[#9eb4c7]">Diálogo ao Apertar [E]</span>
                <textarea
                  rows={4}
                  value={selectedActor.dialogueText}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      worldActors: prev.worldActors.map((a) =>
                        a.id === selectedActor.id ? { ...a, dialogueText: e.target.value } : a,
                      ),
                    }))
                  }
                  className="w-full bg-[#090e16] border border-[#6e8191] p-2 text-white resize-none"
                />
              </label>
            )}

            <button
              type="button"
              onClick={() => {
                onUpdateProject((prev) => ({
                  ...prev,
                  worldActors: prev.worldActors.filter((a) => a.id !== selectedActor.id),
                }));
                setSelectedEntity(null);
              }}
              className="w-full rpg-btn py-1.5 text-[#fda4af] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remover Entidade</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2 text-[12px] text-[#b8c7d6]">
            <p>
              Selecione um item colocado abaixo ou clique no palco 3D para adicionar um novo
              elemento à zona <strong className="text-white">{PSX_ZONES_MAP[zoneId].name}</strong>.
            </p>
            {mode === 'maps' && (zoneProps.length > 0 || zoneLights.length > 0 || zonePortals.length > 0) ? (
              <div className="space-y-1 pt-1">
                {zoneProps.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedEntity({ kind: 'prop', id: p.id })}
                    className="w-full px-2 py-1.5 bg-[#0e1522] border border-[#526577] hover:border-[#ebd084] text-left flex justify-between cursor-pointer"
                  >
                    <span className="truncate text-white font-bold">{p.label}</span>
                    <span className="text-[#9eb4c7]">
                      ({p.x}, {p.z})
                    </span>
                  </button>
                ))}
                {zoneLights.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedEntity({ kind: 'light', id: l.id })}
                    className="w-full px-2 py-1.5 bg-[#0e1522] border border-[#526577] hover:border-[#ebd084] text-left flex justify-between cursor-pointer"
                  >
                    <span className="truncate text-[#ebd084] font-bold">{l.label}</span>
                    <span className="text-[#9eb4c7]">
                      ({l.x}, {l.z})
                    </span>
                  </button>
                ))}
                {zonePortals.map((pt) => (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => setSelectedEntity({ kind: 'portal', id: pt.id })}
                    className="w-full px-2 py-1.5 bg-[#0e1522] border border-[#526577] hover:border-[#ebd084] text-left flex justify-between cursor-pointer"
                  >
                    <span className="truncate text-[#60a5fa] font-bold">{pt.label}</span>
                    <span className="text-[#9eb4c7]">
                      ({pt.x}, {pt.z})
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

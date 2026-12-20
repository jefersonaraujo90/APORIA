import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Flame,
  ImagePlus,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Target,
  Zap,
} from 'lucide-react';
import type { AmmoKey, RosterCharacter, SpiralQuality } from '../../data/widDatabase';
import { WEAPONS_V4 } from '../../data/widDatabase';
import type { EnePhysiologyState } from '../../game/enePhysiology';
import {
  ANATOMICAL_HITBOXES,
  clampDistanceBlocks,
  COMBAT_ENEMIES,
  COMBAT_ENEMY_LIST,
  computeCombat25DStats,
  computeEnemyPerspective,
  DANCE_FINALES,
  DANCE_POSES,
  DANCE_STEPS,
  ENE_FOCUS_OPTIONS,
  getAmmoCombatRangeBlocks,
  getEnemyForgeDrop,
  resolveBladeClash25D,
  resolveCombat25DStrike,
  resolveEnemyTurnBleedTick,
  resolveHeroReactionState,
  type BladeClashState,
  type CombatAnatomicalZone,
  type CombatEneFocus,
  type DanceFinaleId,
  type DancePoseId,
  type DanceStepId,
  type HeroReactionState,
} from '../../game/combat25d';
import { getRoomById } from '../../game/exploration2d';
import { AMMO_BALLISTICS, type ClassXpState, type ForgeMaterials } from '../../game/mechanicsV52';
import type { UiSfxKind } from '../../game/uiAudio';
import {
  deleteCustomMedia,
  loadScopedCustomMedia,
  revokeMediaEntries,
  saveCustomMedia,
  type ResolvedMediaEntry,
} from '../../game/mediaVault';
import {
  getCharacterPngPath,
  PsonePadBadge,
  RpgProgressBar,
  RpgSlotIcon,
  StatIcon,
} from './WidUiChrome';

interface Combat25DViewProps {
  visible: boolean;
  roomId: string;
  activeCharacter: RosterCharacter;
  weaponId: string;
  spiralQuality: SpiralQuality;
  enePhysiology: EnePhysiologyState;
  equippedShopItems: readonly string[];
  activeAmmo: AmmoKey;
  activeAmmoStock: number;
  onConsumeAmmo: (key: AmmoKey) => void;
  onGoldReward: (amount: number) => void;
  onForgeMaterialDrop?: (drop: Partial<ForgeMaterials>) => void;
  onPlaySfx?: (kind: UiSfxKind) => void;
  onClassXpGain: (delta: Partial<ClassXpState>) => void;
  onExitCombat: () => void;
}

interface FloatingFeedback {
  id: number;
  text: string;
  subtext?: string;
  tone: 'ad' | 'crit' | 'miss' | 'heal' | 'enemy';
}

interface CutInBanner {
  id: number;
  title: string;
  subtitle: string;
  accent: 'gold' | 'crimson' | 'violet';
}

const HERO_REACTION_SLOTS: readonly {
  state: HeroReactionState;
  slotLabel: string;
  shortLabel: string;
}[] = [
  { state: 'normal', slotLabel: '1. Normal / Guarda', shortLabel: 'Normal' },
  { state: 'ene', slotLabel: '2. ENE Ativa (Olhos/Tatuagens)', shortLabel: 'ENE Ativa' },
  { state: 'attack', slotLabel: '3. Atacando / Ponto Final', shortLabel: 'Ataque' },
  { state: 'wounded', slotLabel: '4. Ferido / Sangrando (<40% HP)', shortLabel: 'Ferido' },
];

export const Combat25DView: React.FC<Combat25DViewProps> = ({
  visible,
  roomId,
  activeCharacter,
  weaponId,
  spiralQuality,
  enePhysiology,
  equippedShopItems,
  activeAmmo,
  activeAmmoStock,
  onConsumeAmmo,
  onGoldReward,
  onForgeMaterialDrop,
  onPlaySfx,
  onClassXpGain,
  onExitCombat,
}) => {
  const room = useMemo(() => getRoomById(roomId), [roomId]);
  const [enemyId, setEnemyId] = useState<string>('ganki_errante');
  const enemy = COMBAT_ENEMIES[enemyId] ?? COMBAT_ENEMIES.ganki_errante;

  // Core 2.5D Tactical Combat state
  const [eneFocus, setEneFocus] = useState<CombatEneFocus>('bracos');
  const [eneActive, setEneActive] = useState<boolean>(true);
  const [dancePose, setDancePose] = useState<DancePoseId>('atlantico');
  const [danceStep, setDanceStep] = useState<DanceStepId>('passo_cruzado');
  const [danceFinale, setDanceFinale] = useState<DanceFinaleId>('estocada_vetorial');
  const [clashStacks, setClashStacks] = useState<number>(0);

  const playerStats = useMemo(
    () =>
      computeCombat25DStats({
        characterId: activeCharacter.id,
        weaponId,
        equippedShopItems,
        eneFocus,
        dancePose,
        clashStacks,
        enePhysiology,
        spiralQuality,
      }),
    [
      activeCharacter.id,
      weaponId,
      equippedShopItems,
      eneFocus,
      dancePose,
      clashStacks,
      enePhysiology,
      spiralQuality,
    ],
  );

  const [playerHp, setPlayerHp] = useState<number>(playerStats.maxHp);
  const [playerEne, setPlayerEne] = useState<number>(playerStats.maxEne);
  const [playerEst, setPlayerEst] = useState<number>(100);
  const [enemyHp, setEnemyHp] = useState<number>(enemy.maxHp);
  const [distanceBlocks, setDistanceBlocks] = useState<number>(enemy.defaultStartDistBlocks);
  const [selectedZone, setSelectedZone] = useState<CombatAnatomicalZone>('torso');
  const [aaCount, setAaCount] = useState<number>(0);
  const [flankActive, setFlankActive] = useState<boolean>(false);
  const [enemyGuardOpen, setEnemyGuardOpen] = useState<boolean>(false);
  const [enemyStunTurns, setEnemyStunTurns] = useState<number>(0);
  const [enemyArmDebuffTurns, setEnemyArmDebuffTurns] = useState<number>(0);
  const [enemyLegDebuffTurns, setEnemyLegDebuffTurns] = useState<number>(0);
  const [enemyBleedTurns, setEnemyBleedTurns] = useState<number>(0);
  const [victoryClaimed, setVictoryClaimed] = useState<boolean>(false);

  // Visual juices: 2.5D Parallax, Shake, Cut-Ins, Floating Damage, Blade Clash
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [enemyShakeKey, setEnemyShakeKey] = useState<number>(0);
  const [stageShakeKey, setStageShakeKey] = useState<number>(0);
  const [attackPulseActive, setAttackPulseActive] = useState<boolean>(false);
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);
  const [cutIn, setCutIn] = useState<CutInBanner | null>(null);
  const [bladeClash, setBladeClash] = useState<BladeClashState | null>(null);
  const [lastFormulaNote, setLastFormulaNote] = useState<string>(
    'Selecione a zona anatômica sobre o inimigo, ajuste a distância em Blocos e ataque.',
  );
  const [lastMitigationNote, setLastMitigationNote] = useState<string>(
    `Inimigo: AR ${enemy.ar} (${Math.round((enemy.ar / (enemy.ar + 50)) * 100)}%) • MR ${enemy.mr} (${Math.round((enemy.mr / (enemy.mr + 50)) * 100)}%)`,
  );

  // Scoped IndexedDB custom media (revoked automatically on enemy/hero/room change & unmount!)
  const [scopedMedia, setScopedMedia] = useState<Record<string, ResolvedMediaEntry>>({});
  const scopedMediaRef = useRef<Record<string, ResolvedMediaEntry>>({});
  const [heroMediaManagerOpen, setHeroMediaManagerOpen] = useState<boolean>(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const enemyUploadRef = useRef<HTMLInputElement | null>(null);
  const heroUploadRef = useRef<HTMLInputElement | null>(null);
  const pendingHeroSlotRef = useRef<HeroReactionState>('normal');
  const nextPopupIdRef = useRef<number>(1);

  const activeMediaKeys = useMemo(
    () => [
      `room:${room.id}`,
      `combat_enemy:${enemy.id}`,
      `combat_hero:${activeCharacter.id}:normal`,
      `combat_hero:${activeCharacter.id}:ene`,
      `combat_hero:${activeCharacter.id}:attack`,
      `combat_hero:${activeCharacter.id}:wounded`,
    ],
    [room.id, enemy.id, activeCharacter.id],
  );

  useEffect(() => {
    let cancelled = false;
    void loadScopedCustomMedia(activeMediaKeys)
      .then((loaded) => {
        if (cancelled) {
          revokeMediaEntries(loaded);
          return;
        }
        revokeMediaEntries(scopedMediaRef.current);
        scopedMediaRef.current = loaded;
        setScopedMedia(loaded);
      })
      .catch(() => {
        // IndexedDB unavailable
      });

    return () => {
      cancelled = true;
      revokeMediaEntries(scopedMediaRef.current);
      scopedMediaRef.current = {};
    };
  }, [activeMediaKeys]);

  // Keep player vitals clamped if stats/character change
  useEffect(() => {
    setPlayerHp((prev) => Math.min(prev, playerStats.maxHp));
    setPlayerEne((prev) => Math.min(prev, playerStats.maxEne));
  }, [playerStats.maxHp, playerStats.maxEne]);

  const resetDuel = useCallback(
    (targetEnemyId: string) => {
      const nextEnemy = COMBAT_ENEMIES[targetEnemyId] ?? COMBAT_ENEMIES.ganki_errante;
      setEnemyId(nextEnemy.id);
      setEnemyHp(nextEnemy.maxHp);
      setPlayerHp(playerStats.maxHp);
      setPlayerEne(playerStats.maxEne);
      setPlayerEst(100);
      setDistanceBlocks(nextEnemy.defaultStartDistBlocks);
      setSelectedZone('torso');
      setAaCount(0);
      setFlankActive(false);
      setEnemyGuardOpen(false);
      setEnemyStunTurns(0);
      setEnemyArmDebuffTurns(0);
      setEnemyLegDebuffTurns(0);
      setEnemyBleedTurns(0);
      setBladeClash(null);
      setVictoryClaimed(false);
      setLastFormulaNote(
        `Duelo iniciado contra ${nextEnemy.name} a ${nextEnemy.defaultStartDistBlocks.toFixed(1)} Blocos.`,
      );
      setLastMitigationNote(
        `AR ${nextEnemy.ar} (${Math.round((nextEnemy.ar / (nextEnemy.ar + 50)) * 100)}%) • MR ${nextEnemy.mr} (${Math.round((nextEnemy.mr / (nextEnemy.mr + 50)) * 100)}%)`,
      );
    },
    [playerStats.maxHp, playerStats.maxEne],
  );

  const pushFeedback = useCallback(
    (text: string, tone: FloatingFeedback['tone'], subtext?: string) => {
      const id = nextPopupIdRef.current++;
      setFeedbacks((prev) => [...prev.slice(-4), { id, text, subtext, tone }]);
      window.setTimeout(() => {
        setFeedbacks((prev) => prev.filter((item) => item.id !== id));
      }, 1350);
    },
    [],
  );

  const triggerCutIn = useCallback(
    (title: string, subtitle: string, accent: CutInBanner['accent']) => {
      const id = nextPopupIdRef.current++;
      setCutIn({ id, title, subtitle, accent });
      window.setTimeout(() => {
        setCutIn((curr) => (curr?.id === id ? null : curr));
      }, 1200);
    },
    [],
  );

  const triggerAttackPulse = useCallback(() => {
    setAttackPulseActive(true);
    window.setTimeout(() => setAttackPulseActive(false), 620);
  }, []);

  const showMediaNotice = useCallback((msg: string) => {
    setMediaNotice(msg);
    window.setTimeout(() => {
      setMediaNotice((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const handleUploadScopedMedia = async (key: string, file: File, label: string) => {
    try {
      const saved = await saveCustomMedia(key, file);
      setScopedMedia((prev) => {
        const old = prev[key];
        if (old?.url?.startsWith('blob:')) URL.revokeObjectURL(old.url);
        const next = { ...prev, [key]: saved };
        scopedMediaRef.current = next;
        return next;
      });
      showMediaNotice(`Mídia salva (${label}): ${file.name}`);
    } catch (err) {
      showMediaNotice(err instanceof Error ? err.message : 'Erro ao salvar mídia.');
    }
  };

  const handleResetScopedMedia = async (key: string, label: string) => {
    try {
      await deleteCustomMedia(key);
      setScopedMedia((prev) => {
        const next = { ...prev };
        if (next[key]?.url?.startsWith('blob:')) URL.revokeObjectURL(next[key].url);
        delete next[key];
        scopedMediaRef.current = next;
        return next;
      });
      showMediaNotice(`Arte padrão restaurada (${label}).`);
    } catch {
      // ignore
    }
  };

  const enemyEffectiveAs = useMemo(
    () => Number((enemy.as * (enemyArmDebuffTurns > 0 ? 0.75 : 1)).toFixed(2)),
    [enemy.as, enemyArmDebuffTurns],
  );
  const enemyEffectiveMs = useMemo(
    () => Math.round(enemy.msPct * (enemyLegDebuffTurns > 0 ? 0.7 : 1)),
    [enemy.msPct, enemyLegDebuffTurns],
  );

  const openBladeClashWindow = useCallback(
    (forcedDirection?: 'left' | 'right') => {
      const dir = forcedDirection ?? (aaCount % 2 === 0 ? 'left' : 'right');
      setBladeClash({
        direction: dir,
        enemyReachBlocks: enemy.reachBlocks,
        counterWindowSec: enemy.counterWindowSec,
        enemyEffectiveAs,
      });
    },
    [aaCount, enemy.reachBlocks, enemy.counterWindowSec, enemyEffectiveAs],
  );

  const applyPlayerVictoryCheck = useCallback(
    (nextEnemyHp: number) => {
      if (nextEnemyHp <= 0 && !victoryClaimed) {
        setVictoryClaimed(true);
        const drop = getEnemyForgeDrop(enemy.id);
        onGoldReward(enemy.goldReward);
        onForgeMaterialDrop?.(drop);
        onPlaySfx?.('stack');
        triggerCutIn(
          `${enemy.name.toUpperCase()} DERROTADO`,
          `+${enemy.goldReward} Ouro • Forja: +${drop.lascaFerro} Ferro, +${drop.chumbo} Chumbo, +${drop.polvora} Pólvora`,
          'gold',
        );
      }
    },
    [
      victoryClaimed,
      onGoldReward,
      onForgeMaterialDrop,
      onPlaySfx,
      enemy.id,
      enemy.goldReward,
      enemy.name,
      triggerCutIn,
    ],
  );

  // Enemy tactical retaliation after player actions (with Bug 5 Bleed-kill victory fix)
  const runEnemyResponse = useCallback(
    (currentDist: number, currentEnemyHp: number) => {
      if (currentEnemyHp <= 0) return;

      // Apply Bleed tick if active — if Bleed finishes enemy, trigger victory & skip retaliation!
      const bleed = resolveEnemyTurnBleedTick(currentEnemyHp, enemy.maxHp, enemyBleedTurns);
      if (bleed.bleedDmg > 0) {
        setEnemyBleedTurns(bleed.nextBleedTurns);
        setEnemyHp(bleed.nextEnemyHp);
        pushFeedback(`-${bleed.bleedDmg} SANGRAMENTO`, 'ad');
        if (bleed.killedByBleed) {
          applyPlayerVictoryCheck(0);
          return;
        }
      }

      if (enemyStunTurns > 0) {
        setEnemyStunTurns((t) => Math.max(0, t - 1));
        setLastFormulaNote((prev) => `${prev} | Inimigo ATORDOADO perdeu a reação!`);
        return;
      }

      if (enemyArmDebuffTurns > 0) setEnemyArmDebuffTurns((t) => Math.max(0, t - 1));
      if (enemyLegDebuffTurns > 0) setEnemyLegDebuffTurns((t) => Math.max(0, t - 1));

      // If within enemy blade reach, trigger Blade Clash / Micro-Spacing window!
      if (currentDist <= enemy.reachBlocks + 0.5) {
        onPlaySfx?.('alert');
        openBladeClashWindow();
        return;
      }

      // Otherwise enemy advances proportionally to its effective MS
      const advanceBlocks = Number((3.8 * (enemyEffectiveMs / 100)).toFixed(1));
      const nextDist = clampDistanceBlocks(currentDist - advanceBlocks);
      setDistanceBlocks(nextDist);
      if (nextDist <= enemy.reachBlocks + 0.4) {
        pushFeedback(`${enemy.name} AVANÇOU (-${advanceBlocks.toFixed(1)}B)`, 'enemy');
      }
    },
    [
      enemy.maxHp,
      enemy.name,
      enemy.reachBlocks,
      enemyBleedTurns,
      enemyStunTurns,
      enemyArmDebuffTurns,
      enemyLegDebuffTurns,
      enemyEffectiveMs,
      openBladeClashWindow,
      pushFeedback,
      applyPlayerVictoryCheck,
      onPlaySfx,
    ],
  );

  const handleMoveBlocks = useCallback(
    (rawDelta: number) => {
      if (bladeClash || enemyHp <= 0 || playerHp <= 0) return;
      onPlaySfx?.('slide');
      const msScale = Math.max(0.55, playerStats.msPct / 100);
      const scaledDelta = Number((rawDelta * msScale).toFixed(1));
      const nextDist = clampDistanceBlocks(distanceBlocks + scaledDelta);
      setDistanceBlocks(nextDist);
      setPlayerEst((est) => Math.max(0, Math.min(100, est - 6 + 4)));
      setPlayerHp((hp) => Math.min(playerStats.maxHp, hp + Math.round(playerStats.hpRegen * 0.25)));
      setLastFormulaNote(
        `Reposicionamento (${scaledDelta > 0 ? '+' : ''}${scaledDelta.toFixed(1)}B com MS ${playerStats.msPct}%): distância atual ${nextDist.toFixed(1)} Blocos.`,
      );
    },
    [
      bladeClash,
      enemyHp,
      playerHp,
      onPlaySfx,
      playerStats.msPct,
      playerStats.maxHp,
      playerStats.hpRegen,
      distanceBlocks,
    ],
  );

  const handleBasicAttack = useCallback(() => {
    if (bladeClash || enemyHp <= 0 || playerHp <= 0) return;
    triggerAttackPulse();
    const nextAa = aaCount + 1;
    const result = resolveCombat25DStrike({
      stats: playerStats,
      enemy: { ar: enemy.ar, mr: enemy.mr, guardOpen: enemyGuardOpen },
      distanceBlocks,
      effectiveRangeBlocks: playerStats.weaponRangeBlocks,
      zone: selectedZone,
      flankActive,
      attackKind: 'aa',
      aaCounterNext: nextAa,
    });

    setAaCount(nextAa);
    setPlayerEst((est) => Math.max(0, est - 8));
    setPlayerEne((e) => Math.min(playerStats.maxEne, e + 24));
    setLastFormulaNote(result.note);
    setLastMitigationNote(result.mitigationSummary);

    if (!result.hit) {
      pushFeedback(result.cutAir ? 'CORTOU O AR (0 DANO)' : 'COSTAS BLOQUEADAS', 'miss', result.mitigationSummary);
      runEnemyResponse(distanceBlocks, enemyHp);
      return;
    }

    const nextHp = Math.max(0, enemyHp - result.finalDamage);
    setEnemyHp(nextHp);
    setEnemyShakeKey((k) => k + 1);
    setEnemyGuardOpen(false);
    if (selectedZone === 'back') {
      setFlankActive(false);
      triggerCutIn('EMBOSCADA NAS COSTAS', `${result.finalDamage} Dano Crítico de Flanco!`, 'crimson');
    }
    if (result.isStun) setEnemyStunTurns(1);
    if (result.appliedArmDebuff) setEnemyArmDebuffTurns(2);
    if (result.appliedLegDebuff) setEnemyLegDebuffTurns(2);
    if (result.vampHeal > 0) {
      setPlayerHp((hp) => Math.min(playerStats.maxHp, hp + result.vampHeal));
    }

    onClassXpGain({
      meleeXp: 14,
      anatomyXp: selectedZone === 'head' || selectedZone === 'back' ? 12 : 6,
    });

    onPlaySfx?.(result.isCrit ? 'crit' : 'hit');
    pushFeedback(
      `-${result.finalDamage}${result.isCrit ? ' CRÍTICO!' : ''}`,
      result.isCrit ? 'crit' : 'ad',
      `${selectedZone.toUpperCase()}${result.vampHeal > 0 ? ` • +${result.vampHeal} HP` : ''}`,
    );

    applyPlayerVictoryCheck(nextHp);
    if (nextHp > 0) runEnemyResponse(distanceBlocks, nextHp);
  }, [
    bladeClash,
    enemyHp,
    playerHp,
    triggerAttackPulse,
    aaCount,
    playerStats,
    enemy.ar,
    enemy.mr,
    enemyGuardOpen,
    distanceBlocks,
    selectedZone,
    flankActive,
    pushFeedback,
    runEnemyResponse,
    triggerCutIn,
    onClassXpGain,
    applyPlayerVictoryCheck,
  ]);

  const handleExecuteDance = useCallback(() => {
    if (bladeClash || enemyHp <= 0 || playerHp <= 0) return;
    const pose = DANCE_POSES.find((p) => p.id === dancePose) ?? DANCE_POSES[0];
    const step = DANCE_STEPS.find((s) => s.id === danceStep) ?? DANCE_STEPS[0];
    const finale = DANCE_FINALES.find((f) => f.id === danceFinale) ?? DANCE_FINALES[0];

    const eneCost = Math.max(
      15,
      Math.round((finale.eneCost + pose.eneCostMod) * playerStats.eneCostMult),
    );
    if (playerEne < eneCost) {
      pushFeedback(`ENE INSUFICIENTE (${eneCost})`, 'miss');
      return;
    }

    triggerAttackPulse();
    setPlayerEne((e) => Math.max(0, e - eneCost));
    setPlayerEst((est) => Math.max(0, est - 14));

    const movedDist = clampDistanceBlocks(distanceBlocks + step.deltaBlocks);
    setDistanceBlocks(movedDist);

    const nextFlank = flankActive || step.opensFlank;
    if (step.opensFlank) {
      setFlankActive(true);
    }

    const effectiveZone: CombatAnatomicalZone =
      step.opensFlank && selectedZone === 'torso' ? 'back' : selectedZone;
    if (effectiveZone === 'back' && nextFlank) {
      setSelectedZone('back');
    }

    const effectiveRange = playerStats.weaponRangeBlocks + finale.rangeBonusBlocks;
    const result = resolveCombat25DStrike({
      stats: playerStats,
      enemy: { ar: enemy.ar, mr: enemy.mr, guardOpen: enemyGuardOpen },
      distanceBlocks: movedDist,
      effectiveRangeBlocks: effectiveRange,
      zone: effectiveZone,
      flankActive: nextFlank,
      attackKind: 'dance',
      aaCounterNext: aaCount + 1,
      bonusAdFlat: finale.adBonus,
      bonusApFlat: finale.apBonus,
      trueDamageFlat: finale.trueDamage,
    });

    setLastFormulaNote(`[A DANÇA: ${pose.label} ➔ ${step.label} ➔ ${finale.label}] ${result.note}`);
    setLastMitigationNote(result.mitigationSummary);

    triggerCutIn(
      finale.label.toUpperCase(),
      `${pose.label} • ${step.label}${step.opensFlank ? ' • COSTAS ABERTAS' : ''}`,
      finale.trueDamage > 0 ? 'violet' : 'gold',
    );

    if (!result.hit) {
      pushFeedback('PONTO FINAL CORTOU O AR', 'miss', result.mitigationSummary);
      runEnemyResponse(movedDist, enemyHp);
      return;
    }

    const nextHp = Math.max(0, enemyHp - result.finalDamage);
    setEnemyHp(nextHp);
    setEnemyShakeKey((k) => k + 1);
    setEnemyGuardOpen(false);
    if (finale.inflictsBleed) setEnemyBleedTurns(3);
    if (result.isStun) setEnemyStunTurns(1);
    if (result.appliedArmDebuff) setEnemyArmDebuffTurns(2);
    if (result.appliedLegDebuff) setEnemyLegDebuffTurns(2);
    if (result.vampHeal > 0) {
      setPlayerHp((hp) => Math.min(playerStats.maxHp, hp + result.vampHeal));
    }

    onClassXpGain({
      meleeXp: 22,
      anatomyXp: 16,
    });

    pushFeedback(
      `-${result.finalDamage} DANÇA!`,
      'crit',
      result.trueDamage > 0 ? `Inclui ${result.trueDamage} Real` : result.mitigationSummary,
    );

    applyPlayerVictoryCheck(nextHp);
    if (nextHp > 0) runEnemyResponse(movedDist, nextHp);
  }, [
    bladeClash,
    enemyHp,
    playerHp,
    dancePose,
    danceStep,
    danceFinale,
    playerEne,
    triggerAttackPulse,
    distanceBlocks,
    flankActive,
    selectedZone,
    playerStats,
    enemy.ar,
    enemy.mr,
    enemyGuardOpen,
    aaCount,
    triggerCutIn,
    pushFeedback,
    runEnemyResponse,
    onClassXpGain,
    applyPlayerVictoryCheck,
  ]);

  const handleFireAmmo = useCallback(() => {
    if (bladeClash || enemyHp <= 0 || playerHp <= 0) return;
    if (activeAmmoStock <= 0) {
      pushFeedback('SEM MUNIÇÃO NA CARTUCHEIRA', 'miss', 'Forje na aba MUNIÇÃO');
      return;
    }

    const ammoSpec = AMMO_BALLISTICS[activeAmmo];
    const ammoRange = getAmmoCombatRangeBlocks(activeAmmo);
    onConsumeAmmo(activeAmmo);
    triggerAttackPulse();

    const result = resolveCombat25DStrike({
      stats: playerStats,
      enemy: { ar: enemy.ar, mr: enemy.mr, guardOpen: enemyGuardOpen },
      distanceBlocks,
      effectiveRangeBlocks: ammoRange,
      zone: selectedZone,
      flankActive,
      attackKind: 'ammo',
      aaCounterNext: aaCount + 1,
      bonusAdFlat: ammoSpec.baseAd,
      bonusApFlat: ammoSpec.baseAp,
      trueDamageFlat: ammoSpec.key === 'negra' ? 28 : 0,
    });

    setLastFormulaNote(`[DISPARO: ${ammoSpec.label} • Alcance ${ammoRange}B] ${result.note}`);
    setLastMitigationNote(result.mitigationSummary);

    if (!result.hit) {
      pushFeedback('DISPARO FORA DO ALCANCE', 'miss', result.mitigationSummary);
      runEnemyResponse(distanceBlocks, enemyHp);
      return;
    }

    const nextHp = Math.max(0, enemyHp - result.finalDamage);
    setEnemyHp(nextHp);
    setEnemyShakeKey((k) => k + 1);
    setEnemyGuardOpen(false);
    if (ammoSpec.appliesBleed) setEnemyBleedTurns(3);
    if (ammoSpec.drainsEnemyAs || result.appliedArmDebuff) setEnemyArmDebuffTurns(2);
    if (result.isStun) setEnemyStunTurns(1);
    if (result.appliedLegDebuff) setEnemyLegDebuffTurns(2);
    if (result.vampHeal > 0) {
      setPlayerHp((hp) => Math.min(playerStats.maxHp, hp + result.vampHeal));
    }

    onClassXpGain({
      shooterXp: 24,
      projectilesHit: 1,
      anatomyXp: selectedZone === 'head' ? 14 : 6,
    });

    pushFeedback(
      `-${result.finalDamage} BALÍSTICO`,
      result.isCrit ? 'crit' : 'ad',
      ammoSpec.label,
    );

    applyPlayerVictoryCheck(nextHp);
    if (nextHp > 0) runEnemyResponse(distanceBlocks, nextHp);
  }, [
    bladeClash,
    enemyHp,
    playerHp,
    activeAmmoStock,
    activeAmmo,
    onConsumeAmmo,
    triggerAttackPulse,
    playerStats,
    enemy.ar,
    enemy.mr,
    enemyGuardOpen,
    distanceBlocks,
    selectedZone,
    flankActive,
    aaCount,
    pushFeedback,
    runEnemyResponse,
    onClassXpGain,
    applyPlayerVictoryCheck,
  ]);

  const handleResolveClash = useCallback(
    (choice: 'micro_step' | 'cut_time' | 'axis_parry') => {
      if (!bladeClash) return;
      const outcome = resolveBladeClash25D({
        choice,
        currentDistanceBlocks: distanceBlocks,
        clash: bladeClash,
        playerStats,
        enemyAd: enemy.ad,
      });

      setBladeClash(null);
      setDistanceBlocks(outcome.newDistanceBlocks);
      setLastFormulaNote(`[ATRITO DE LÂMINAS]: ${outcome.detail}`);

      if (outcome.stackGained) {
        setClashStacks((s) => s + 1);
        onClassXpGain({ tankXp: 15, anatomyXp: 10 });
      }
      if (outcome.guardOpened) {
        setEnemyGuardOpen(true);
      }
      if (outcome.playerDamageTaken > 0) {
        setPlayerHp((hp) => Math.max(0, hp - outcome.playerDamageTaken));
        setStageShakeKey((k) => k + 1);
        pushFeedback(`-${outcome.playerDamageTaken} HP`, 'enemy', outcome.headline);
      }
      if (outcome.enemyCounterDamage > 0) {
        const nextHp = Math.max(0, enemyHp - outcome.enemyCounterDamage);
        setEnemyHp(nextHp);
        setEnemyShakeKey((k) => k + 1);
        pushFeedback(`-${outcome.enemyCounterDamage} CORTE DE TEMPO`, 'crit', '+1 Stack');
        applyPlayerVictoryCheck(nextHp);
      }
      if (outcome.success) {
        triggerCutIn(outcome.headline, outcome.detail, choice === 'axis_parry' ? 'violet' : 'gold');
      }
    },
    [
      bladeClash,
      distanceBlocks,
      playerStats,
      enemy.ad,
      enemyHp,
      onClassXpGain,
      pushFeedback,
      applyPlayerVictoryCheck,
      triggerCutIn,
    ],
  );

  // Keyboard combat shortcuts: [J] Basic Attack, [E] Execute Dance, [X] Fire Ammo, [1/2/3] Blade Clash
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (bladeClash) {
        if (e.key === '1') {
          e.preventDefault();
          handleResolveClash('micro_step');
        } else if (e.key === '2') {
          e.preventDefault();
          handleResolveClash('cut_time');
        } else if (e.key === '3') {
          e.preventDefault();
          handleResolveClash('axis_parry');
        }
        return;
      }
      if (e.code === 'KeyJ' && !e.repeat) {
        e.preventDefault();
        handleBasicAttack();
      } else if (e.code === 'KeyE' && !e.repeat) {
        e.preventDefault();
        handleExecuteDance();
      } else if (e.code === 'KeyX' && !e.repeat) {
        e.preventDefault();
        handleFireAmmo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, bladeClash, handleResolveClash, handleBasicAttack, handleExecuteDance, handleFireAmmo]);

  if (!visible) return null;

  const perspective = computeEnemyPerspective(distanceBlocks);
  const inMeleeRange = distanceBlocks <= playerStats.weaponRangeBlocks + 0.01;
  const ammoRangeBlocks = getAmmoCombatRangeBlocks(activeAmmo);
  const inAmmoRange = distanceBlocks <= ammoRangeBlocks + 0.01;
  const enemyHpPct = Math.max(0, Math.min(100, (enemyHp / enemy.maxHp) * 100));
  const playerHpPct = Math.max(0, Math.min(100, (playerHp / playerStats.maxHp) * 100));
  const playerEnePct = Math.max(0, Math.min(100, (playerEne / playerStats.maxEne) * 100));
  const playerEstPct = Math.max(0, Math.min(100, playerEst));

  const heroReactionState = resolveHeroReactionState({
    attackPulseActive,
    currentHp: playerHp,
    maxHp: playerStats.maxHp,
    eneActive,
  });

  const roomBackdropMedia = scopedMedia[`room:${room.id}`];
  const enemyCustomMedia = scopedMedia[`combat_enemy:${enemy.id}`];
  const heroStateMedia =
    scopedMedia[`combat_hero:${activeCharacter.id}:${heroReactionState}`] ??
    scopedMedia[`combat_hero:${activeCharacter.id}:normal`];

  const heroFallbackFilter =
    heroReactionState === 'wounded'
      ? 'contrast(1.15) saturate(1.35) sepia(0.28) hue-rotate(-25deg)'
      : heroReactionState === 'attack'
        ? 'brightness(1.16) contrast(1.18)'
        : heroReactionState === 'ene'
          ? 'contrast(1.12) saturate(1.22) drop-shadow(0 0 8px rgba(168,85,247,0.55))'
          : 'none';

  const heroFrameBorderClass =
    heroReactionState === 'wounded'
      ? 'border-rose-500 shadow-[0_0_24px_rgba(220,38,38,0.45)]'
      : heroReactionState === 'attack'
        ? 'border-amber-300 shadow-[0_0_24px_rgba(232,198,158,0.5)]'
        : heroReactionState === 'ene'
          ? 'border-purple-400 shadow-[0_0_24px_rgba(168,85,247,0.45)]'
          : 'border-lux-gold/80';

  const activeWeaponName = WEAPONS_V4[weaponId]?.name ?? weaponId;
  const critHitsUntilNext = playerStats.critInterval - (aaCount % playerStats.critInterval);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx, y: ny });
  };

  return (
    <section
      id="view-COMBAT-25D"
      data-testid="combat-25d-view"
      className="w-full h-full flex flex-col gap-1.5 min-h-0 view-transition"
    >
      {/* TOP TACTICAL BAR — PS2/PSP Beveled Frame, Enemy Picker & HP Bar */}
      <div className="wid-bevel-shell-sm shrink-0">
      <div className="wid-panel-bevel-sm px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Exit to Exploration 2D + Arena Name + Enemy Selector */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-testid="exit-combat-25d-btn"
            onClick={onExitCombat}
            className="wid-tab-sculpted active-warm px-3 py-1.5 font-mono text-[10px] whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exploração 2D</span>
          </button>

          <div className="px-2.5 py-0.5 bg-[#0b1b23] border-2 border-[#355463] hidden lg:block">
            <span className="font-mono text-[8.5px] text-[#2dd4bf] uppercase font-bold block leading-none">
              Arena 2.5D Atual
            </span>
            <span className="font-gothic text-[10.5px] font-bold text-[#f5ecd7] whitespace-nowrap">
              {room.name}
            </span>
          </div>

          <select
            data-testid="combat-enemy-selector"
            aria-label="Selecionar Inimigo do Duelo"
            value={enemy.id}
            onChange={(e) => resetDuel(e.target.value)}
            className="rpgui-select text-[11px] font-gothic font-bold px-2 py-1"
          >
            {COMBAT_ENEMY_LIST.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.tier})
              </option>
            ))}
          </select>
        </div>

        {/* Center: Authentic RPGUI Enemy HP Bar & Live Combat Debuffs */}
        <div className="flex-1 min-w-[260px] max-w-[460px] px-2">
          <div className="flex items-center justify-between font-mono text-[9.5px] mb-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-gothic font-bold text-white text-[11px] truncate">
                {enemy.name}
              </span>
              <span className="text-lux-gold text-[9px] tabular-nums">
                AR {enemy.ar} • MR {enemy.mr} • AS {enemyEffectiveAs.toFixed(2)} • MS {enemyEffectiveMs}%
              </span>
            </div>
            <span
              data-testid="combat-enemy-hp-text"
              className="text-rose-200 font-bold tabular-nums whitespace-nowrap"
            >
              {enemyHp} / {enemy.maxHp} HP
            </span>
          </div>
          <RpgProgressBar pct={enemyHpPct} tone="red" heightClass="h-[18px]" />
          <div className="flex items-center gap-1 mt-0.5 min-h-[14px] font-mono text-[8.5px]">
            {enemyStunTurns > 0 ? (
              <span className="px-1 bg-amber-500 text-black font-bold">ATORDOADO</span>
            ) : null}
            {enemyGuardOpen ? (
              <span className="px-1 bg-purple-600 text-white font-bold">GUARDA ABERTA (+35%)</span>
            ) : null}
            {flankActive ? (
              <span
                data-testid="flank-active-badge"
                className="px-1 bg-lux-gold text-black font-bold"
              >
                FLANCO ATIVO (COSTAS ABERTAS)
              </span>
            ) : null}
            {enemyArmDebuffTurns > 0 ? (
              <span className="px-1 bg-sky-900 border border-sky-400 text-sky-100">AS -25%</span>
            ) : null}
            {enemyLegDebuffTurns > 0 ? (
              <span className="px-1 bg-sky-900 border border-sky-400 text-sky-100">MS -30%</span>
            ) : null}
            {enemyBleedTurns > 0 ? (
              <span className="px-1 bg-rose-900 border border-rose-400 text-rose-100">
                SANGRAMENTO ({enemyBleedTurns}t)
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: Enemy Custom Sprite Upload, Simulate Blade Clash, Reset */}
        <div className="flex items-center gap-1.5 font-mono text-[10px] shrink-0">
          <button
            type="button"
            data-testid="upload-enemy-media-btn"
            onClick={() => enemyUploadRef.current?.click()}
            className="px-2 py-1 bg-[#101b26] border border-lux-gold/60 hover:border-lux-goldBright text-lux-goldBright flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Sprite / Vídeo Inimigo</span>
          </button>

          {enemyCustomMedia ? (
            <button
              type="button"
              onClick={() => void handleResetScopedMedia(`combat_enemy:${enemy.id}`, enemy.name)}
              title="Restaurar sprite padrão do inimigo"
              className="px-1.5 py-1 bg-black/75 border border-lux-slate hover:border-rose-400 text-gray-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          ) : null}

          <button
            type="button"
            data-testid="trigger-blade-clash-25d-btn"
            onClick={() => openBladeClashWindow()}
            disabled={enemyHp <= 0 || playerHp <= 0}
            className="rpgui-btn-golden px-3 py-1.5 font-mono text-[10px] whitespace-nowrap cursor-pointer"
          >
            <RpgSlotIcon kind="sword" size="xs" />
            <span>Atrito de Lâminas</span>
          </button>

          <button
            type="button"
            data-testid="reset-combat-25d-btn"
            onClick={() => resetDuel(enemy.id)}
            className="psone-btn px-2.5 py-1 font-mono text-[10px] whitespace-nowrap"
          >
            Reiniciar
          </button>

          <input
            ref={enemyUploadRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadScopedMedia(`combat_enemy:${enemy.id}`, file, enemy.name);
              e.target.value = '';
            }}
          />
        </div>
      </div>
      </div>

      {/* CENTER 2.5D PARALLAX STAGE — Dynamic Room Backdrop, Distance Ruler & Enemy Anatomical Hitboxes */}
      <div
        ref={stageRef}
        key={stageShakeKey}
        data-testid="combat-25d-stage"
        onMouseMove={handleStageMouseMove}
        onMouseLeave={() => setParallax({ x: 0, y: 0 })}
        className={`relative flex-1 min-h-0 ornate-panel bg-[#04070b] overflow-hidden select-none ${
          stageShakeKey > 0 ? 'animate-combat-shake' : ''
        }`}
      >
        {/* Layer 1: 2.5D Parallax Arena Room Backdrop */}
        <div
          className="absolute inset-0 will-change-transform transition-transform duration-200 ease-out"
          style={{
            transform: `translate3d(${(-parallax.x * 26).toFixed(1)}px, ${(-parallax.y * 14).toFixed(1)}px, 0) scale(${(
              perspective.stageZoom + 0.06
            ).toFixed(3)})`,
          }}
        >
          {roomBackdropMedia?.kind === 'video' ? (
            <video
              src={roomBackdropMedia.url}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover opacity-85 pointer-events-none"
            />
          ) : (
            <img
              src={roomBackdropMedia?.url ?? room.defaultBackdropUrl}
              alt={room.name}
              style={
                room.backdropFilter && !roomBackdropMedia
                  ? { filter: room.backdropFilter }
                  : undefined
              }
              className="w-full h-full object-cover opacity-85 pointer-events-none"
            />
          )}
        </div>

        {/* Dramatic Gothic Depth Vignette + Distance Fog */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(5,8,12,0.12) 0%, rgba(4,7,11,0.72) 78%, rgba(3,5,9,0.92) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            backgroundColor: '#091118',
            opacity: perspective.fogOpacity,
          }}
        />

        {/* Top-Center Distance in Blocks Spatial Ruler & Movement Controls (RPGUI Golden Frame) */}
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-25 w-[min(680px,94%)] rpgui-frame-golden px-2.5 py-1">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
            <div className="flex items-center gap-2">
              <span
                data-testid="combat-distance-readout"
                className="font-black text-[#f8c471] tabular-nums"
              >
                DISTÂNCIA: {distanceBlocks.toFixed(1)} BLOCOS
              </span>
              <span className="text-[#2dd4bf]">•</span>
              <span className="text-[#e8dec8] font-bold">{perspective.rangeBandLabel}</span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span className={inMeleeRange ? 'text-emerald-300 font-bold' : 'text-rose-300'}>
                Arma: {playerStats.weaponRangeBlocks.toFixed(1)}B {inMeleeRange ? '(NO ALCANCE)' : '(LONGE)'}
              </span>
              <span className="text-gray-500">|</span>
              <span className={inAmmoRange ? 'text-sky-300' : 'text-gray-400'}>
                Munição: {ammoRangeBlocks.toFixed(0)}B
              </span>
            </div>
          </div>

          {/* 1B to 40B Visual Track */}
          <div className="relative h-2 bg-black border border-lux-slate my-1.5">
            {/* Weapon Range Highlight Zone */}
            <div
              className="absolute top-0 bottom-0 left-0 bg-emerald-500/35 border-r border-emerald-400"
              style={{
                width: `${Math.min(100, (playerStats.weaponRangeBlocks / 40) * 100)}%`,
              }}
            />
            {/* Enemy Position Diamond */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-lux-goldBright border border-black shadow"
              style={{ left: `${((distanceBlocks - 1) / 39) * 100}%` }}
            />
          </div>

          {/* Spatial Maneuver Controls (Scaled by Real MS!) */}
          <div className="flex items-center justify-between gap-1.5 font-mono text-[9.5px]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="move-advance-4-btn"
                onClick={() => handleMoveBlocks(-4.0)}
                className="px-2 py-0.5 bg-[#0f1d28] border border-lux-gold/65 hover:bg-lux-crimson text-lux-parchment cursor-pointer flex items-center gap-0.5"
              >
                <ChevronLeft className="w-3 h-3" />
                <span>Avançar -4B</span>
              </button>
              <button
                type="button"
                data-testid="move-advance-micro-btn"
                onClick={() => handleMoveBlocks(-1.5)}
                className="px-2 py-0.5 bg-[#0c1620] border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
              >
                Micro -1.5B
              </button>
              <button
                type="button"
                data-testid="move-retreat-4-btn"
                onClick={() => handleMoveBlocks(4.0)}
                className="px-2 py-0.5 bg-[#0c1620] border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer flex items-center gap-0.5"
              >
                <span>Recuar +4B</span>
                <ChevronRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                data-testid="move-retreat-8-btn"
                onClick={() => handleMoveBlocks(8.0)}
                className="px-2 py-0.5 bg-[#0c1620] border border-lux-slate hover:border-lux-gold text-gray-200 cursor-pointer"
              >
                Afastar +8B
              </button>
            </div>
            <span className="text-gray-400 hidden md:inline tabular-nums">
              Escala Inimigo: {(perspective.enemyScale * 100).toFixed(0)}% • MS {playerStats.msPct}%
            </span>
          </div>
        </div>

        {/* Layer 2: Centered Enemy Figure with Real Block Distance Scale + 5 Clickable Anatomical Hitboxes */}
        <div
          className="absolute inset-0 flex items-center justify-center pt-14 pb-4 pointer-events-none"
          style={{
            transform: `translate3d(${(parallax.x * 16).toFixed(1)}px, ${(parallax.y * 8).toFixed(1)}px, 0)`,
          }}
        >
          <div
            data-testid="combat-enemy-figure"
            data-enemy-scale={perspective.enemyScale}
            className="relative h-[86%] aspect-[3/4] max-h-[420px] transition-all duration-300 ease-out pointer-events-auto"
            style={{
              transform: `scale(${perspective.enemyScale})`,
              filter: perspective.blurPx > 0 ? `blur(${perspective.blurPx}px)` : undefined,
              opacity: enemyHp <= 0 ? 0.28 : 1,
            }}
          >
            {/* Inner Animated Enemy Sprite/Video Wrapper */}
            <div
              key={enemyShakeKey}
              className={`relative w-full h-full ${
                enemyShakeKey > 0 ? 'animate-combat-shake' : 'animate-idle-breathing'
              }`}
            >
              {/* Atmospheric Ground Shadow Under Enemy Feet */}
              <div
                className="absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] h-7 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0) 72%)',
                }}
              />

              {enemyCustomMedia?.kind === 'video' ? (
                <video
                  src={enemyCustomMedia.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-contain pointer-events-none drop-shadow-[0_18px_28px_rgba(0,0,0,0.92)]"
                />
              ) : enemyCustomMedia ? (
                <img
                  src={enemyCustomMedia.url}
                  alt={enemy.name}
                  className="w-full h-full object-contain pointer-events-none drop-shadow-[0_18px_28px_rgba(0,0,0,0.92)]"
                />
              ) : (
                <img
                  src={enemy.defaultSpriteUrl}
                  alt={enemy.name}
                  style={{
                    mixBlendMode: 'lighten',
                    WebkitMaskImage:
                      'radial-gradient(ellipse 56% 52% at 50% 48%, #000 58%, transparent 100%)',
                    maskImage:
                      'radial-gradient(ellipse 56% 52% at 50% 48%, #000 58%, transparent 100%)',
                  }}
                  className="w-full h-full object-contain pointer-events-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.95)]"
                />
              )}
            </div>

            {/* 5 Clickable Anatomical Hitbox Nodes Directly Over Enemy Body (Anchored to stable outer frame so clicking is effortless while sprite breathes) */}
            {ANATOMICAL_HITBOXES.map((hb) => {
              const isSelected = selectedZone === hb.id;
              const lockedBack = Boolean(hb.requiresFlank && !flankActive);
              return (
                <button
                  key={hb.id}
                  type="button"
                  data-testid={`hitbox-zone-${hb.id}`}
                  onClick={() => {
                    if (lockedBack) {
                      setLastFormulaNote(
                        'COSTAS inacessíveis pela frente! Use o passo "Avanço das Sombras" na Dança para flanquear.',
                      );
                      pushFeedback('REQUER FLANCO', 'miss');
                      return;
                    }
                    setSelectedZone(hb.id);
                  }}
                  title={`${hb.label}: ${hb.shortEffect}`}
                  style={{ left: `${hb.xPct}%`, top: `${hb.yPct}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-1.5 py-0.5 border font-mono text-[9px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.92)] ${
                    lockedBack
                      ? 'bg-black/75 border-gray-600 text-gray-400 opacity-75 hover:opacity-100'
                      : isSelected
                        ? 'bg-lux-crimson border-lux-goldBright text-white shadow-[0_0_16px_rgba(232,198,158,0.55)]'
                        : 'bg-[#091118]/90 border-lux-gold/75 text-lux-parchment hover:border-lux-goldBright hover:bg-[#192635]'
                  }`}
                >
                  <Target className="w-2.5 h-2.5 shrink-0 text-lux-goldBright" />
                  <span>{hb.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Floating Damage / Miss / Crit Feedback Stack */}
        <div className="absolute top-[26%] right-[16%] z-30 flex flex-col items-end gap-1.5 pointer-events-none">
          {feedbacks.map((fb) => (
            <div
              key={fb.id}
              data-testid="combat-floating-feedback"
              className={`px-3 py-1 border font-gothic font-bold shadow-[0_8px_20px_rgba(0,0,0,0.92)] ${
                fb.tone === 'crit'
                  ? 'bg-[#2a070d]/95 border-lux-goldBright text-lux-goldBright text-base'
                  : fb.tone === 'miss'
                    ? 'bg-black/90 border-gray-500 text-gray-300 text-xs'
                    : fb.tone === 'enemy'
                      ? 'bg-rose-950/95 border-rose-400 text-rose-100 text-sm'
                      : 'bg-[#091118]/95 border-lux-ad text-amber-200 text-sm'
              }`}
            >
              <div>{fb.text}</div>
              {fb.subtext ? (
                <div className="font-mono text-[9px] text-gray-200 font-normal">{fb.subtext}</div>
              ) : null}
            </div>
          ))}
        </div>

        {/* Active Anatomical Target Card (Warm Paper Accent) */}
        <div className="absolute top-2.5 left-2.5 z-20 max-w-[235px] paper-chip-card px-2.5 py-1.5 pointer-events-none">
          <div className="flex items-center gap-1 font-mono text-[9px] text-[#7c1d26] uppercase font-black">
            <Crosshair className="w-3 h-3" />
            <span>Mira Anatômica Ativa</span>
          </div>
          <div className="font-gothic text-xs font-black text-[#181a1d] mt-0.5">
            {ANATOMICAL_HITBOXES.find((h) => h.id === selectedZone)?.label}
          </div>
          <div className="font-mono text-[9px] text-[#3a3630] font-semibold leading-snug mt-0.5">
            {ANATOMICAL_HITBOXES.find((h) => h.id === selectedZone)?.shortEffect}
          </div>
        </div>

        {/* Cut-In Banner (Dança Ponto Final / Backstab / Blade Clash) */}
        {cutIn ? (
          <div
            key={cutIn.id}
            data-testid="combat-cutin-banner"
            className={`absolute top-1/2 -translate-y-1/2 inset-x-0 z-35 py-2.5 px-8 border-y-2 pointer-events-none animate-cut-in flex flex-col items-center justify-center ${
              cutIn.accent === 'crimson'
                ? 'bg-[#3f040b]/92 border-rose-300'
                : cutIn.accent === 'violet'
                  ? 'bg-[#1c0b2e]/92 border-purple-300'
                  : 'bg-[#1b1409]/92 border-lux-goldBright'
            }`}
          >
            <div className="dmc-title text-xl font-black text-white tracking-[0.16em]">
              {cutIn.title}
            </div>
            <div className="font-mono text-[11px] text-lux-goldBright mt-0.5">{cutIn.subtitle}</div>
          </div>
        ) : null}

        {/* Media Saved Toast */}
        {mediaNotice ? (
          <div className="absolute top-2.5 right-2.5 z-35 bg-[#0a1d15]/95 border border-emerald-400 px-3 py-1.5 font-mono text-[10px] text-emerald-100">
            {mediaNotice}
          </div>
        ) : null}

        {/* BLADE CLASH & MICRO-SPACING CUT-IN OVERLAY */}
        {bladeClash ? (
          <div
            data-testid="blade-clash-25d-overlay"
            className="absolute inset-0 z-40 bg-[#04060b]/86 flex items-center justify-center p-4"
          >
            <div className="rpgui-frame-golden2 w-full max-w-2xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-lux-slate pb-2">
                <div className="flex items-center gap-2">
                  <Swords className="w-5 h-5 text-lux-goldBright" />
                  <div>
                    <h3 className="dmc-title text-base font-bold text-lux-goldBright">
                      ATRITO DE LÂMINAS &amp; MICRO-ESPAÇAMENTO
                    </h3>
                    <div className="font-mono text-[10px] text-amber-200">
                      {bladeClash.direction === 'left'
                        ? '⟵ DESVIO DA LÂMINA INIMIGA PARA A ESQUERDA'
                        : 'DESVIO DA LÂMINA INIMIGA PARA A DIREITA ⟶'}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono text-[10px] tabular-nums">
                  <div className="text-rose-200 font-bold">
                    Alcance Dele: {bladeClash.enemyReachBlocks.toFixed(1)} Blocos | Tempo:{' '}
                    {bladeClash.counterWindowSec.toFixed(2)}s
                  </div>
                  <div className="text-gray-300">
                    Distância Atual: {distanceBlocks.toFixed(1)}B • Sua AS {playerStats.as.toFixed(2)} vs Dele{' '}
                    {bladeClash.enemyEffectiveAs.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[10.5px]">
                <button
                  type="button"
                  data-testid="clash-choice-micro-step"
                  onClick={() => handleResolveClash('micro_step')}
                  className="p-2.5 text-left bg-[#0c1a16] border border-emerald-400/80 hover:bg-[#132c24] text-emerald-100 cursor-pointer space-y-1"
                >
                  <div className="font-bold text-emerald-300">1. Micro-Passo p/ Trás (+2.5B)</div>
                  <div className="text-[9.5px] text-gray-300 leading-snug">
                    Recua para {(distanceBlocks + 2.5).toFixed(1)}B. Se superar {bladeClash.enemyReachBlocks.toFixed(1)}B, faz cortar o vento e ganha +1 Stack!
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="clash-choice-cut-time"
                  onClick={() => handleResolveClash('cut_time')}
                  className="p-2.5 text-left bg-[#1d120a] border border-amber-400/80 hover:bg-[#2d1c0f] text-amber-100 cursor-pointer space-y-1"
                >
                  <div className="font-bold text-amber-300">2. Cortar o Tempo (Exige AS)</div>
                  <div className="text-[9.5px] text-gray-300 leading-snug">
                    {playerStats.as > bladeClash.enemyEffectiveAs
                      ? `Vantagem AS (${playerStats.as.toFixed(2)} > ${bladeClash.enemyEffectiveAs.toFixed(2)}): contra-golpe garantido!`
                      : `Risco! Sua AS (${playerStats.as.toFixed(2)}) é menor que ${bladeClash.enemyEffectiveAs.toFixed(2)}.`}
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="clash-choice-axis-parry"
                  onClick={() => handleResolveClash('axis_parry')}
                  className="p-2.5 text-left bg-[#160e24] border border-purple-400/80 hover:bg-[#25163b] text-purple-100 cursor-pointer space-y-1"
                >
                  <div className="font-bold text-purple-300">3. Parry no Eixo</div>
                  <div className="text-[9.5px] text-gray-300 leading-snug">
                    Desvia a lâmina no eixo oposto, anula o dano e abre a guarda (+35% dano no próximo golpe +1 Stack).
                  </div>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Victory / Defeat Inline Banner */}
        {enemyHp <= 0 || playerHp <= 0 ? (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-35 bg-[#070d14]/96 border border-lux-goldBright px-5 py-2.5 flex items-center gap-4 shadow-[0_12px_32px_rgba(0,0,0,0.95)]">
            <div>
              <div className="dmc-title text-sm font-bold text-lux-goldBright">
                {enemyHp <= 0 ? `VITÓRIA SOBRE ${enemy.name.toUpperCase()}` : 'GUARDA QUEBRADA'}
              </div>
            <div className="font-mono text-[10px] text-gray-300">
                {enemyHp <= 0
                  ? `+${enemy.goldReward} Ouro + Materiais de Forja coletados. Escolha outro oponente ou reinicie.`
                  : 'Recomponha sua postura e ajuste o espaçamento em Blocos.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => resetDuel(enemy.id)}
              className="wid-tab-sculpted active-warm px-3 py-1.5 font-mono text-xs whitespace-nowrap"
            >
              Novo Duelo
            </button>
          </div>
        ) : null}
      </div>

      {/* BOTTOM TACTICAL COMBAT HUD — PS2/PSP Beveled Frame + Live Reaction Portrait */}
      <div className="wid-bevel-shell-sm shrink-0">
      <div className="wid-panel-bevel-sm p-2 flex flex-col gap-1.5">
        {/* Main 3-Column Tactical HUD Row */}
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr_310px] gap-2 items-stretch">
          {/* LEFT: QUADRO DE REAÇÃO VIVA DO JOGADOR + VITALS */}
          <div className="flex items-stretch gap-2 rpgui-frame-grey p-1.5 relative">
            {/* Live Reaction Frame (.png/.jpg/.gif/.mp4 across 4 automatic reactive states!) */}
            <div
              data-testid="hero-live-reaction-frame"
              data-reaction-state={heroReactionState}
              className={`relative w-[96px] h-[112px] shrink-0 overflow-hidden bg-[#071218] border-2 ${heroFrameBorderClass}`}
            >
              {heroStateMedia?.kind === 'video' ? (
                <video
                  src={heroStateMedia.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover animate-idle-breathing"
                />
              ) : (
                <img
                  src={heroStateMedia?.url ?? getCharacterPngPath(activeCharacter.id)}
                  alt={activeCharacter.name}
                  style={heroStateMedia ? undefined : { filter: heroFallbackFilter }}
                  className="w-full h-full object-contain object-top bg-gradient-to-b from-[#132934] to-[#071218] animate-idle-breathing"
                />
              )}

              {/* Automatic Reactive State Ribbon */}
              <div className="absolute bottom-0 inset-x-0 bg-black/85 border-t border-lux-gold/50 px-1 py-0.5 font-mono text-[8px] text-center font-bold uppercase tracking-wider text-lux-goldBright truncate">
                {HERO_REACTION_SLOTS.find((s) => s.state === heroReactionState)?.shortLabel}
              </div>

              {/* 1-Click Toggle for 4-State Custom Portrait Uploader */}
              <button
                type="button"
                data-testid="hero-media-slots-btn"
                onClick={() => setHeroMediaManagerOpen((v) => !v)}
                title="Trocar Arte / Vídeo (.png/.gif/.mp4) dos 4 estados de reação"
                className="absolute top-1 right-1 p-1 bg-black/85 border border-lux-gold/70 hover:bg-lux-crimson text-lux-goldBright hover:text-white cursor-pointer"
              >
                <ImagePlus className="w-3 h-3" />
              </button>
            </div>

            {/* 4-State Live Reaction Media Uploader Popover */}
            {heroMediaManagerOpen ? (
              <div
                data-testid="hero-media-slots-popover"
                className="absolute bottom-[118px] left-0 z-40 w-[300px] bg-[#080f17]/98 border border-lux-gold p-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.95)] space-y-1.5"
              >
                <div className="flex items-center justify-between border-b border-lux-slate pb-1">
                  <span className="font-gothic text-[10.5px] font-bold text-lux-goldBright uppercase">
                    Quadro de Reação Viva ({activeCharacter.name})
                  </span>
                  <button
                    type="button"
                    onClick={() => setHeroMediaManagerOpen(false)}
                    className="font-mono text-[9px] text-gray-400 hover:text-white cursor-pointer"
                  >
                    FECHAR
                  </button>
                </div>
                <div className="space-y-1 font-mono text-[9.5px]">
                  {HERO_REACTION_SLOTS.map((slot) => {
                    const slotKey = `combat_hero:${activeCharacter.id}:${slot.state}`;
                    const hasCustom = Boolean(scopedMedia[slotKey]);
                    return (
                      <div
                        key={slot.state}
                        className="flex items-center justify-between gap-1 bg-black/70 border border-lux-slate px-2 py-1"
                      >
                        <span className="text-lux-parchment truncate">{slot.slotLabel}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              pendingHeroSlotRef.current = slot.state;
                              heroUploadRef.current?.click();
                            }}
                            className="px-1.5 py-0.5 bg-[#12202d] border border-lux-gold/70 text-lux-goldBright hover:bg-lux-crimson hover:text-white cursor-pointer"
                          >
                            {hasCustom ? 'Trocar' : 'Enviar'}
                          </button>
                          {hasCustom ? (
                            <button
                              type="button"
                              onClick={() => void handleResetScopedMedia(slotKey, slot.slotLabel)}
                              className="px-1 py-0.5 border border-lux-slate text-gray-300 hover:border-rose-400 cursor-pointer"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <input
              ref={heroUploadRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                const slot = pendingHeroSlotRef.current;
                if (file) {
                  void handleUploadScopedMedia(
                    `combat_hero:${activeCharacter.id}:${slot}`,
                    file,
                    `${activeCharacter.name} (${slot})`,
                  );
                }
                e.target.value = '';
              }}
            />

            {/* Skewed Gothic Vitals & Crit / Stacks Telemetry */}
            <div className="flex-1 min-w-0 flex flex-col justify-between font-mono text-[9.5px]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-gothic font-bold text-xs text-white shrink-0">
                  {activeCharacter.name}
                </span>
                <span className="text-[8.5px] text-lux-gold truncate text-right">
                  {activeWeaponName}
                </span>
              </div>

              <div className="space-y-1">
                <div>
                  <div className="flex justify-between items-center text-[9px] tabular-nums">
                    <span className="text-rose-300 font-bold inline-flex items-center gap-1">
                      <StatIcon name="hp" size="xs" />
                      HP
                    </span>
                    <span>
                      {playerHp}/{playerStats.maxHp}
                    </span>
                  </div>
                  <RpgProgressBar pct={playerHpPct} tone="red" heightClass="h-[13px]" />
                </div>

                <div>
                  <div className="flex justify-between items-center text-[9px] tabular-nums">
                    <span className="text-sky-300 font-bold inline-flex items-center gap-1">
                      <StatIcon name="ene" size="xs" />
                      ENE
                    </span>
                    <span>
                      {playerEne}/{playerStats.maxEne}
                    </span>
                  </div>
                  <RpgProgressBar pct={playerEnePct} tone="blue" heightClass="h-[13px]" />
                </div>

                <div>
                  <div className="flex justify-between text-[9px] tabular-nums">
                    <span className="text-emerald-300 font-bold">EST</span>
                    <span>{playerEst}/100</span>
                  </div>
                  <RpgProgressBar pct={playerEstPct} tone="green" heightClass="h-[11px]" />
                </div>
              </div>

              <div className="flex items-center justify-between text-[9px] border-t border-lux-slate/70 pt-1 tabular-nums">
                <span className="text-amber-300">
                  Crít: <strong>{critHitsUntilNext === 1 ? 'PRÓXIMO AA!' : `${critHitsUntilNext} AA`}</strong>
                </span>
                <span
                  data-testid="combat-clash-stacks"
                  className="text-lux-goldBright font-bold"
                >
                  Stacks: +{clashStacks}
                </span>
              </div>
            </div>
          </div>

          {/* CENTER: FOCO CORPORAL DE ENE + CONSTRUTOR DE A DANÇA */}
          <div className="bg-[#0d2029] border-2 border-[#355463] p-2 flex flex-col justify-between gap-1.5 shadow-[4px_4px_0px_rgba(0,0,0,0.55)]">
            {/* Row 1: Foco Corporal de ENE */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                <span className="font-gothic text-[10px] font-bold text-lux-gold uppercase tracking-wider shrink-0">
                  Foco Corporal de ENE
                </span>
                <span className="font-mono text-[8.5px] text-sky-300 truncate">
                  • {playerStats.physiologyLabel} ({playerStats.eneTransferSpeedPct}%)
                </span>
              </div>
              <button
                type="button"
                data-testid="toggle-ene-active-btn"
                onClick={() => setEneActive((v) => !v)}
                className={`px-2 py-0.5 font-mono text-[9px] font-bold border cursor-pointer ${
                  eneActive
                    ? 'bg-purple-950/90 border-purple-400 text-purple-100'
                    : 'bg-black border-lux-slate text-gray-400'
                }`}
              >
                Olhos &amp; Tatuagens ENE: {eneActive ? 'ACESOS' : 'APAGADOS'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 font-mono text-[9.5px]">
              {ENE_FOCUS_OPTIONS.map((opt) => {
                const active = eneFocus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`ene-focus-${opt.id}`}
                    onClick={() => setEneFocus(opt.id)}
                    className={`px-1.5 py-1 border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-purple-950/70 border-lux-goldBright text-white'
                        : 'bg-[#091118] border-lux-slate text-gray-300 hover:border-lux-gold'
                    }`}
                  >
                    <div className="font-bold leading-none">{opt.label}</div>
                    <div className="text-[8.5px] text-lux-gold mt-0.5 truncate">{opt.bonusText}</div>
                  </button>
                );
              })}
            </div>

            {/* Row 2: Construtor de A Dança (1º Pose + 2º Passo + 3º Ponto Final Vetorial) */}
            <div className="border-t border-lux-slate/70 pt-1.5">
              <div className="flex items-center gap-1.5 mb-1">
                <Flame className="w-3.5 h-3.5 text-lux-goldBright shrink-0" />
                <span className="font-gothic text-[10px] font-bold text-lux-goldBright uppercase tracking-wider">
                  Construtor de A Dança (Pose ➔ Passo ➔ Ponto Final Vetorial)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 font-mono text-[9.5px]">
                <select
                  data-testid="dance-pose-select"
                  aria-label="1º Pose Inicial"
                  value={dancePose}
                  onChange={(e) => setDancePose(e.target.value as DancePoseId)}
                  className="rpgui-select px-1.5 py-1"
                >
                  {DANCE_POSES.map((p) => (
                    <option key={p.id} value={p.id}>
                      1º {p.label} ({p.summary})
                    </option>
                  ))}
                </select>

                <select
                  data-testid="dance-step-select"
                  aria-label="2º Passo da Dança"
                  value={danceStep}
                  onChange={(e) => setDanceStep(e.target.value as DanceStepId)}
                  className="rpgui-select px-1.5 py-1"
                >
                  {DANCE_STEPS.map((s) => (
                    <option key={s.id} value={s.id}>
                      2º {s.label} ({s.summary})
                    </option>
                  ))}
                </select>

                <select
                  data-testid="dance-finale-select"
                  aria-label="3º Ponto Final Vetorial"
                  value={danceFinale}
                  onChange={(e) => setDanceFinale(e.target.value as DanceFinaleId)}
                  className="rpgui-select px-1.5 py-1 text-[#fde68a]"
                >
                  {DANCE_FINALES.map((f) => (
                    <option key={f.id} value={f.id}>
                      3º {f.label} ({f.summary})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* RIGHT: AÇÕES DE COMBATE PSONE.CSS (X / TRIANGLE / SQUARE) & FÓRMULA EM TEMPO REAL */}
          <div className="psone-container-dark p-2 flex flex-col justify-between gap-1.5">
            <div className="grid grid-cols-1 gap-1.5 font-mono text-[10.5px]">
              <button
                type="button"
                data-testid="combat-action-aa"
                onClick={handleBasicAttack}
                disabled={Boolean(bladeClash) || enemyHp <= 0 || playerHp <= 0}
                className="psone-btn error py-1.5 px-2.5 w-full justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <PsonePadBadge kind="x" />
                  <Swords className="w-3.5 h-3.5 text-[#f8c471]" />
                  <span>Ataque Básico [J]</span>
                </span>
                <span className="text-[9px] text-[#fde68a] tabular-nums">
                  {playerStats.weaponRangeBlocks.toFixed(1)}B
                </span>
              </button>

              <button
                type="button"
                data-testid="combat-action-dance"
                onClick={handleExecuteDance}
                disabled={Boolean(bladeClash) || enemyHp <= 0 || playerHp <= 0}
                className="psone-btn warning py-1.5 px-2.5 w-full justify-between"
              >
                <span className="flex items-center gap-1.5">
                  <PsonePadBadge kind="triangle" />
                  <Zap className="w-3.5 h-3.5 text-[#fff6dc]" />
                  <span>Executar A Dança [E]</span>
                </span>
                <span className="text-[9px] text-[#fff6dc] font-black">Ponto Final</span>
              </button>

              <button
                type="button"
                data-testid="combat-action-ammo"
                onClick={handleFireAmmo}
                disabled={Boolean(bladeClash) || enemyHp <= 0 || playerHp <= 0}
                className="psone-btn primary py-1.5 px-2.5 w-full justify-between"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <PsonePadBadge kind="square" />
                  <Shield className="w-3.5 h-3.5 text-[#a5f3fc] shrink-0" />
                  <span className="truncate">
                    Disparar {AMMO_BALLISTICS[activeAmmo].label.split(' ')[0]} [X]
                  </span>
                </span>
                <span className="text-[9px] text-[#cffafe] tabular-nums shrink-0">
                  x{activeAmmoStock} • {ammoRangeBlocks}B
                </span>
              </button>
            </div>

            <div
              data-testid="combat-formula-log"
              className="bg-[#e8dec8] border-2 border-[#181a1d] px-2 py-1 font-mono text-[9px] leading-snug"
            >
              <div className="text-[#7c1d26] font-black truncate">{lastMitigationNote}</div>
              <div className="text-[#181a1d] font-semibold line-clamp-2">{lastFormulaNote}</div>
            </div>
          </div>
        </div>

        {/* LIVE 15 REAL ATTRIBUTES STRIP (Warm Paper High-Contrast Strip with Pixel-Art Stat Icons) */}
        <div
          data-testid="combat-15-attributes-strip"
          className="grid grid-cols-4 sm:grid-cols-8 xl:grid-cols-16 gap-1 font-mono text-[9px] tabular-nums bg-[#e8dec8] border-2 border-[#181a1d] px-1.5 py-1 shadow-[3px_3px_0px_rgba(0,0,0,0.55)]"
        >
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="hp" size="xs" />HP
            </span>
            <strong className="text-[#7c1d26] font-black">{playerStats.maxHp}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="ene" size="xs" />ENE
            </span>
            <strong className="text-[#0f5b52] font-black">{playerStats.maxEne}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="ad" size="xs" />AD
            </span>
            <strong className="text-[#8f2d24] font-black">{playerStats.ad}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="ap" size="xs" />AP
            </span>
            <strong className="text-[#0f5b52] font-black">{playerStats.ap}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="ms" size="xs" />MS
            </span>
            <strong className="text-[#166534] font-black">{playerStats.msPct}%</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="as" size="xs" />AS
            </span>
            <strong className="text-[#8f2d24] font-black">{playerStats.as.toFixed(2)}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="cd" size="xs" />CD
            </span>
            <strong className="text-[#0f5b52] font-black">-{playerStats.cdReductionPct}%</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="regen" size="xs" />HP+
            </span>
            <strong className="text-[#166534] font-black">+{playerStats.hpRegen}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="ar" size="xs" />AR
            </span>
            <strong className="text-[#181a1d] font-black">{playerStats.ar}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="mr" size="xs" />MR
            </span>
            <strong className="text-[#0f5b52] font-black">{playerStats.mr}</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="peso" size="xs" />PESO
            </span>
            <strong className="text-[#181a1d] font-black">
              {playerStats.physicalWeightKg.toFixed(1)}/{playerStats.maxPhysicalWeightKg}
            </strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="ene" size="xs" />ENE KG
            </span>
            <strong className={playerStats.eneOverloaded ? 'text-[#b91c1c] font-black' : 'text-[#0f5b52] font-black'}>
              {playerStats.eneWeightKg}/{playerStats.maxEneWeightKg}
            </strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="crit" size="xs" />CRIT X
            </span>
            <strong className="text-[#7c1d26] font-black">{playerStats.critDamageMult.toFixed(1)}x</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="intuicao" size="xs" />CRIT %
            </span>
            <strong className="text-[#8f2d24] font-black">{playerStats.critChancePct}%</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="alcance" size="xs" />RANGE
            </span>
            <strong className="text-[#166534] font-black">{playerStats.weaponRangeBlocks.toFixed(1)}B</strong>
          </div>
          <div className="text-center flex flex-col items-center">
            <span className="text-[#595248] font-bold inline-flex items-center gap-0.5 text-[7.5px]">
              <StatIcon name="vamp" size="xs" />VAMP
            </span>
            <strong className="text-[#7c1d26] font-black">{playerStats.vampirismPct}%</strong>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
};

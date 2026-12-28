import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertTriangle,
  Building2,
  Globe,
  Layers,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActiveEventOverlay, type ActiveEventState } from './components/ActiveEventOverlay';
import { BaseCanvas, type BaseCanvasHandle } from './components/BaseCanvas';
import { GeneratorsPanel } from './components/GeneratorsPanel';
import { GoldenComet, type CometState } from './components/GoldenComet';
import { OfflineModal } from './components/OfflineModal';
import { PrestigeModal } from './components/PrestigeModal';
import { SpaceCanvas, type SpaceCanvasHandle } from './components/SpaceCanvas';
import { TitleScreen } from './components/TitleScreen';
import { audio } from './game/audio';
import {
  BOOST_DURATION_MS,
  ERAS,
  GENERATORS,
  MILESTONES,
  OFFLINE_MIN_SEC,
  PRESTIGE_PERKS,
  SAVE_KEY,
  STORM_DURATION_MS,
  type PrestigePerkId,
} from './game/data';
import {
  affordableCount,
  autoDroneRate,
  calculateOfflineGain,
  comboMultiplierFromCount,
  comboWindowMs,
  createPrestigeReset,
  critChance,
  doublings,
  eraIndex,
  eventBonusAtmosphere,
  fmt,
  formatTemp,
  freshSave,
  marginalGain,
  nextCost,
  parseSave,
  pctFromTotal,
  perkLevel,
  prestigeMultiplier,
  productionPerSec,
  purchasePerk,
  recommendedIndex,
  tapValue,
  totalForPct,
  type OfflineGainResult,
  type SaveState,
} from './game/engine';

type GameMode = 'title' | 'playing';
type ViewMode = 'orbit' | 'base';

function loadInitialSave(): SaveState {
  const now = Date.now();
  try {
    return parseSave(window.localStorage.getItem(SAVE_KEY), now) ?? freshSave(now);
  } catch {
    return freshSave(now);
  }
}

export default function App() {
  const initialAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [mode, setMode] = useState<GameMode>(initialAutostart ? 'playing' : 'title');
  const [viewMode, setViewMode] = useState<ViewMode>('orbit');
  const [uiSave, setUiSave] = useState<SaveState>(() => loadInitialSave());
  const [buyQty, setBuyQty] = useState<1 | 10>(1);
  const [sheetOpenMobile, setSheetOpenMobile] = useState(false);
  const [prestigeOpen, setPrestigeOpen] = useState(false);
  const [offlineData, setOfflineData] = useState<OfflineGainResult | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [comet, setComet] = useState<CometState | null>(null);
  const [activeEvent, setActiveEvent] = useState<ActiveEventState | null>(null);
  const [stormRemainingSec, setStormRemainingSec] = useState(0);
  const [storageOk, setStorageOk] = useState(true);
  const [comboDisplay, setComboDisplay] = useState({ mult: 1, remain: 0, active: false });
  const [boostRemainingSec, setBoostRemainingSec] = useState(0);

  // Mutable simulation refs decoupled from React reconciliation
  const canvasRef = useRef<SpaceCanvasHandle | null>(null);
  const baseCanvasRef = useRef<BaseCanvasHandle | null>(null);
  const saveRef = useRef<SaveState>(uiSave);
  const modeRef = useRef<GameMode>(mode);
  const viewModeRef = useRef<ViewMode>(viewMode);
  const pctRef = useRef<number>(pctFromTotal(uiSave.totalRun));
  const countsRef = useRef<number[]>(uiSave.counts);
  const boostingRef = useRef<boolean>(false);
  const desktopOffsetRef = useRef<boolean>(mode === 'playing');

  const comboRef = useRef({ count: 0, mult: 1, lastTapAt: 0 });
  const boostUntilRef = useRef(0);
  const stormUntilRef = useRef(0);
  const lastEraRef = useRef(eraIndex(pctFromTotal(uiSave.totalRun)));
  const lastMilestoneRef = useRef(pctFromTotal(uiSave.totalRun));
  const toastTimerRef = useRef<number | null>(null);
  const cometPhysicsRef = useRef<{
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    fromLeft: boolean;
    until: number;
  } | null>(null);
  const nextCometAtRef = useRef(Date.now() + 24000 + Math.random() * 18000);
  const cometSeqRef = useRef(1);
  const activeEventRef = useRef<{
    id: number;
    kind: 'meteor' | 'pod' | 'repair';
    xPct: number;
    yPct: number;
    spawnAt: number;
    until: number;
  } | null>(null);
  const nextEventAtRef = useRef(Date.now() + 14000 + Math.random() * 10000);
  const eventSeqRef = useRef(1);
  const droneAccumRef = useRef(0);
  const sheetOpenRef = useRef(sheetOpenMobile);
  sheetOpenRef.current = sheetOpenMobile;
  const prestigeOpenRef = useRef(prestigeOpen);
  prestigeOpenRef.current = prestigeOpen;

  modeRef.current = mode;
  viewModeRef.current = viewMode;
  desktopOffsetRef.current = mode === 'playing';

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = mode;
  }, [mode]);

  // Sync audio enabled & ambience flags
  useEffect(() => {
    audio.setEnabled(uiSave.sound);
    audio.setAmbienceEnabled(uiSave.ambience);
  }, [uiSave.ambience, uiSave.sound]);

  // Keep adaptive space/Mars ambient soundscape synced with view, era, and storm state
  const currentEraIdx = eraIndex(pctFromTotal(uiSave.totalRun));
  useEffect(() => {
    audio.setAmbientContext(
      mode === 'title' ? 'title' : viewMode,
      currentEraIdx,
      stormRemainingSec > 0
    );
  }, [currentEraIdx, mode, stormRemainingSec, viewMode]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  const persistSave = useCallback((target: SaveState) => {
    target.updatedAt = Date.now();
    if (document.visibilityState === 'visible') {
      target.lastSeen = target.updatedAt;
    }
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(target));
    } catch {
      setStorageOk(false);
    }
  }, []);

  const syncUiFromRefs = useCallback(() => {
    const s = saveRef.current;
    pctRef.current = pctFromTotal(s.totalRun);
    countsRef.current = s.counts;
    const now = Date.now();
    const boosting = now < boostUntilRef.current;
    boostingRef.current = boosting;
    setBoostRemainingSec(boosting ? Math.ceil((boostUntilRef.current - now) / 1000) : 0);

    const stormActive = now < stormUntilRef.current;
    setStormRemainingSec(stormActive ? Math.ceil((stormUntilRef.current - now) / 1000) : 0);

    const c = comboRef.current;
    const winMs = comboWindowMs(s.perks);
    const comboActive = c.mult > 1.05 && now - c.lastTapAt < winMs;
    const remain = comboActive ? Math.max(0, 1 - (now - c.lastTapAt) / winMs) : 0;
    setComboDisplay({ mult: c.mult, remain, active: comboActive });

    setUiSave({ ...s, counts: [...s.counts], perks: { ...s.perks } });
  }, []);

  const checkMilestonesAndEra = useCallback(
    (s: SaveState) => {
      const p = pctFromTotal(s.totalRun);
      for (let i = 0; i < MILESTONES.length; i++) {
        const m = MILESTONES[i];
        if (p >= m.pct && lastMilestoneRef.current < m.pct && m.pct < 100) {
          lastMilestoneRef.current = m.pct;
          if (s.taps > 0) {
            showToast(`Hito alcanzado: ${m.name}`);
            baseCanvasRef.current?.cheerAllWorkers();
          }
        }
      }
      const ei = eraIndex(p);
      if (ei > lastEraRef.current) {
        lastEraRef.current = ei;
        showToast(`${ERAS[ei].name} — ${ERAS[ei].tag}`);
        audio.playEraUp();
        audio.vibrate([30, 55, 30]);
        canvasRef.current?.triggerEraFlash();
        baseCanvasRef.current?.cheerAllWorkers();
      }
      if (p >= 100 && !s.completedRun) {
        s.completedRun = true;
        if (s.bestTimeSec === null || s.activeSecRun < s.bestTimeSec) {
          s.bestTimeSec = s.activeSecRun;
        }
        persistSave(s);
        audio.playPrestigeFanfare();
        window.setTimeout(() => setPrestigeOpen(true), 600);
      }
    },
    [persistSave, showToast]
  );

  const addAtmosphere = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      const s = saveRef.current;
      s.atmosphere += amount;
      s.totalRun += amount;
      pctRef.current = pctFromTotal(s.totalRun);
      checkMilestonesAndEra(s);
    },
    [checkMilestonesAndEra]
  );

  const handleStart = useCallback(() => {
    audio.unlock();
    audio.setEnabled(saveRef.current.sound);
    audio.playWarpWhoosh(0.75);
    (document.activeElement as HTMLElement | null)?.blur();
    canvasRef.current?.triggerWarpBurst(1.15);
    document.body.dataset.state = 'playing';
    modeRef.current = 'playing';
    desktopOffsetRef.current = true;
    setMode('playing');

    // Check offline progress on start if away >= 90s
    const now = Date.now();
    const off = calculateOfflineGain(saveRef.current, now);
    if (off.gain >= 1 && off.absenceSec >= OFFLINE_MIN_SEC) {
      addAtmosphere(off.gain);
      saveRef.current.lastSeen = now;
      persistSave(saveRef.current);
      setOfflineData(off);
      syncUiFromRefs();
    } else if (saveRef.current.taps === 0 && saveRef.current.prestige === 0) {
      showToast('Toca Marte 10 veces para tu primer calentador');
    }
  }, [addAtmosphere, persistSave, showToast, syncUiFromRefs]);

  // If autostart=1, also run offline check once on mount
  useEffect(() => {
    if (!initialAutostart) return;
    const now = Date.now();
    const off = calculateOfflineGain(saveRef.current, now);
    if (off.gain >= 1 && off.absenceSec >= OFFLINE_MIN_SEC) {
      addAtmosphere(off.gain);
      saveRef.current.lastSeen = now;
      persistSave(saveRef.current);
      setOfflineData(off);
      syncUiFromRefs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const performTap = useCallback(
    (clientX: number | null, clientY: number | null) => {
      if (modeRef.current !== 'playing') return;
      audio.unlock();
      const now = Date.now();
      const s = saveRef.current;
      const winMs = comboWindowMs(s.perks);
      const c = comboRef.current;
      if (now - c.lastTapAt < winMs) {
        c.count = Math.min(80, c.count + 1);
      } else {
        c.count = 1;
      }
      c.lastTapAt = now;
      c.mult = comboMultiplierFromCount(c.count, s.perks);

      const boosting = now < boostUntilRef.current;
      const isCrit = Math.random() < critChance(s.perks);
      const value = tapValue(s.totalRun, s.counts, s.prestige, c.mult, boosting, s.perks, isCrit);
      s.taps += 1;
      addAtmosphere(value);

      if (viewModeRef.current === 'base') {
        if (clientX !== null && clientY !== null) {
          baseCanvasRef.current?.fireLaserAt(clientX, clientY, value, c.mult, boosting, isCrit);
        } else {
          baseCanvasRef.current?.fireCenterLaser(value, c.mult, boosting, isCrit);
        }
      } else {
        if (clientX !== null && clientY !== null) {
          canvasRef.current?.fireLaserAt(clientX, clientY, value, c.mult, boosting, isCrit);
        } else {
          canvasRef.current?.fireCenterLaser(value, c.mult, boosting, isCrit);
        }
      }

      const vw = typeof window !== 'undefined' ? window.innerWidth : 1000;
      if (isCrit) {
        audio.playCritLaser(c.mult, clientX, vw);
        audio.vibrate([14, 24, 14]);
      } else {
        audio.playLaserTap(c.mult, boosting, clientX, vw);
        audio.vibrate(9);
      }
      syncUiFromRefs();
    },
    [addAtmosphere, syncUiFromRefs]
  );

  const handleBuy = useCallback(
    (idx: number, qty: 1 | 10) => {
      const s = saveRef.current;
      const count = s.counts[idx] || 0;
      let cost = 0;
      for (let k = 0; k < qty; k++) {
        cost += nextCost(idx, count + k);
      }
      if (s.atmosphere < cost) {
        audio.playDenied();
        audio.vibrate(25);
        showToast(`Faltan ${fmt(cost - s.atmosphere)} de atmósfera`);
        return;
      }
      const beforeDbl = doublings(count);
      const wasZero = count === 0;
      s.atmosphere -= cost;
      s.counts[idx] = count + qty;
      countsRef.current = s.counts;
      audio.unlock();
      if (doublings(s.counts[idx]) > beforeDbl) {
        audio.playMilestone();
        showToast(`${GENERATORS[idx].name} ahora produce el doble`);
        canvasRef.current?.triggerWarpBurst(0.55);
        baseCanvasRef.current?.triggerWarpBurst(0.55);
      } else if (wasZero && idx > 0) {
        audio.playPurchase(true);
        showToast(`Nuevo generador: ${GENERATORS[idx].name}`);
      } else {
        audio.playPurchase(false);
      }
      audio.vibrate(16);
      persistSave(s);
      syncUiFromRefs();
    },
    [persistSave, showToast, syncUiFromRefs]
  );

  const handleCatchComet = useCallback(() => {
    if (!cometPhysicsRef.current) return;
    cometPhysicsRef.current = null;
    setComet(null);
    nextCometAtRef.current = Date.now() + 45000 + Math.random() * 45000;
    boostUntilRef.current = Date.now() + BOOST_DURATION_MS;
    boostingRef.current = true;
    saveRef.current.cometsCaught += 1;
    audio.playCometCatch();
    audio.vibrate([25, 45, 25]);
    canvasRef.current?.triggerWarpBurst(1.4);
    baseCanvasRef.current?.triggerWarpBurst(1.4);
    showToast('Cometa atrapado · Producción ×7 por 15 s');
    persistSave(saveRef.current);
    syncUiFromRefs();
  }, [persistSave, showToast, syncUiFromRefs]);

  const handleEventAction = useCallback(
    (ev: ActiveEventState, clientX: number, clientY: number) => {
      if (!activeEventRef.current || activeEventRef.current.id !== ev.id) return;
      activeEventRef.current = null;
      setActiveEvent(null);
      audio.unlock();

      const now = Date.now();
      const s = saveRef.current;
      const normalPerSec = productionPerSec(s.counts, s.prestige, false, s.perks, false);
      const bonus = eventBonusAtmosphere(ev.kind, normalPerSec, s.totalRun, s.perks);
      addAtmosphere(bonus);

      const vw = typeof window !== 'undefined' ? window.innerWidth : 1000;
      if (ev.kind === 'meteor') {
        s.meteorsIntercepted += 1;
        if (viewModeRef.current === 'base') {
          baseCanvasRef.current?.fireLaserAt(clientX, clientY, bonus, 3, false, true);
        } else {
          canvasRef.current?.fireLaserAt(clientX, clientY, bonus, 3, false, true);
        }
        audio.playMeteorIntercept(clientX, vw);
        audio.vibrate([18, 35, 18]);
        showToast(`Meteorito destruido · +${fmt(bonus)} atm`);
      } else if (ev.kind === 'pod') {
        s.podsClaimed += 1;
        baseCanvasRef.current?.cheerAllWorkers();
        audio.playPodDrop(clientX, vw);
        audio.vibrate([12, 22, 12]);
        showToast(`Cápsula asegurada · +${fmt(bonus)} atm`);
      } else {
        s.repairsDone += 1;
        baseCanvasRef.current?.cheerAllWorkers();
        audio.playRepair(clientX, vw);
        audio.vibrate([10, 20, 10]);
        showToast(`Base reparada · +${fmt(bonus)} atm`);
      }

      nextEventAtRef.current = now + 15000 + Math.random() * 11000;
      persistSave(s);
      syncUiFromRefs();
    },
    [addAtmosphere, persistSave, showToast, syncUiFromRefs]
  );

  const handleBuyPerk = useCallback(
    (perkId: PrestigePerkId) => {
      audio.unlock();
      const updated = purchasePerk(saveRef.current, perkId);
      if (!updated) {
        audio.playDenied();
        audio.vibrate(20);
        return;
      }
      saveRef.current = updated;
      const def = PRESTIGE_PERKS.find((pk) => pk.id === perkId);
      audio.playPerkBuy();
      audio.vibrate([16, 28, 16]);
      if (def) {
        showToast(`Mejora desbloqueada: ${def.name} (Nv ${perkLevel(updated.perks, perkId)})`);
      }
      persistSave(updated);
      syncUiFromRefs();
    },
    [persistSave, showToast, syncUiFromRefs]
  );

  const handlePrestige = useCallback(() => {
    const s = saveRef.current;
    if (!s.completedRun) return;
    const next = createPrestigeReset(s, Date.now());
    saveRef.current = next;
    countsRef.current = next.counts;
    pctRef.current = 0;
    comboRef.current = { count: 0, mult: 1, lastTapAt: 0 };
    boostUntilRef.current = 0;
    boostingRef.current = false;
    stormUntilRef.current = 0;
    setStormRemainingSec(0);
    activeEventRef.current = null;
    setActiveEvent(null);
    nextEventAtRef.current = Date.now() + 14000 + Math.random() * 10000;
    droneAccumRef.current = 0;
    lastEraRef.current = 0;
    lastMilestoneRef.current = 0;
    setPrestigeOpen(false);
    setSheetOpenMobile(false);
    audio.playPrestigeFanfare();
    audio.vibrate([40, 70, 40]);
    canvasRef.current?.triggerEraFlash();
    baseCanvasRef.current?.triggerWarpBurst(1.3);
    showToast(`Nueva Génesis · ×${prestigeMultiplier(next.prestige)} y +2 PG`);
    persistSave(next);
    syncUiFromRefs();
  }, [persistSave, showToast, syncUiFromRefs]);

  const handleReset = useCallback(() => {
    const keepSound = saveRef.current.sound;
    const keepAmbience = saveRef.current.ambience;
    const fresh = freshSave(Date.now());
    fresh.sound = keepSound;
    fresh.ambience = keepAmbience;
    saveRef.current = fresh;
    countsRef.current = fresh.counts;
    pctRef.current = 0;
    comboRef.current = { count: 0, mult: 1, lastTapAt: 0 };
    boostUntilRef.current = 0;
    boostingRef.current = false;
    stormUntilRef.current = 0;
    setStormRemainingSec(0);
    activeEventRef.current = null;
    setActiveEvent(null);
    nextEventAtRef.current = Date.now() + 14000 + Math.random() * 10000;
    droneAccumRef.current = 0;
    lastEraRef.current = 0;
    lastMilestoneRef.current = 0;
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      // noop
    }
    persistSave(fresh);
    setSheetOpenMobile(false);
    showToast('Partida reiniciada. Marte vuelve a ser roca roja.');
    syncUiFromRefs();
  }, [persistSave, showToast, syncUiFromRefs]);

  const toggleSound = useCallback(() => {
    const nextSound = !saveRef.current.sound;
    saveRef.current.sound = nextSound;
    audio.setEnabled(nextSound);
    if (nextSound) {
      audio.unlock();
      audio.playUiClick();
    }
    persistSave(saveRef.current);
    syncUiFromRefs();
  }, [persistSave, syncUiFromRefs]);

  const toggleAmbience = useCallback(() => {
    const nextAmb = !saveRef.current.ambience;
    saveRef.current.ambience = nextAmb;
    audio.setAmbienceEnabled(nextAmb);
    if (nextAmb && saveRef.current.sound) {
      audio.unlock();
      audio.playUiClick();
    }
    persistSave(saveRef.current);
    syncUiFromRefs();
  }, [persistSave, syncUiFromRefs]);

  const switchView = useCallback((next: ViewMode) => {
    if (viewModeRef.current === next) return;
    audio.unlock();
    audio.playViewSwitch(next === 'base');
    audio.vibrate(10);
    viewModeRef.current = next;
    setViewMode(next);
  }, []);

  // Core simulation loop (fixed 100ms tick decoupled from 60Hz canvas)
  useEffect(() => {
    let lastTick = Date.now();
    let lastSaveAt = Date.now();

    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(1, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;

      if (modeRef.current !== 'playing' || document.visibilityState !== 'visible') {
        return;
      }

      const s = saveRef.current;
      const boosting = now < boostUntilRef.current;
      const stormActive = now < stormUntilRef.current;
      boostingRef.current = boosting;
      const perSec = productionPerSec(s.counts, s.prestige, boosting, s.perks, stormActive);
      if (perSec > 0) {
        addAtmosphere(perSec * dt);
      }
      s.activeSecRun += dt;
      s.activeSecAll += dt;

      if (comboRef.current.count > 0 && now - comboRef.current.lastTapAt >= comboWindowMs(s.perks)) {
        comboRef.current.count = 0;
        comboRef.current.mult = 1;
      }

      // Auto-drone prestige perk: fires automatic lasers without audio spam
      const dRate = autoDroneRate(s.perks);
      if (dRate > 0) {
        droneAccumRef.current += dt * dRate;
        const shots = Math.floor(droneAccumRef.current);
        if (shots > 0) {
          droneAccumRef.current -= shots;
          const shotVal = tapValue(s.totalRun, s.counts, s.prestige, 1, boosting, s.perks, false);
          addAtmosphere(shotVal * shots);
          if (viewModeRef.current === 'base') {
            baseCanvasRef.current?.fireCenterLaser(shotVal, 1, boosting, false);
          } else {
            canvasRef.current?.fireCenterLaser(shotVal, 1, boosting, false);
          }
          audio.playAutoDroneShot();
        }
      }

      // Golden comet spawning & movement (mutually exclusive with active events)
      if (
        !cometPhysicsRef.current &&
        !activeEventRef.current &&
        now >= nextCometAtRef.current &&
        !sheetOpenRef.current &&
        !prestigeOpenRef.current
      ) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const fromLeft = Math.random() > 0.5;
        const speed = w / (6.2 + Math.random() * 2.2);
        cometPhysicsRef.current = {
          id: cometSeqRef.current++,
          x: fromLeft ? -60 : w + 60,
          y: h * (0.2 + Math.random() * 0.36),
          vx: fromLeft ? speed : -speed,
          vy: (Math.random() - 0.35) * 42,
          fromLeft,
          until: now + 9500,
        };
      }

      if (cometPhysicsRef.current) {
        const cp = cometPhysicsRef.current;
        cp.x += cp.vx * dt;
        cp.y += cp.vy * dt;
        if (now > cp.until || cp.x < -160 || cp.x > window.innerWidth + 160) {
          cometPhysicsRef.current = null;
          setComet(null);
          nextCometAtRef.current = now + 45000 + Math.random() * 45000;
        } else {
          setComet({ id: cp.id, x: cp.x, y: cp.y, fromLeft: cp.fromLeft });
        }
      }

      // Urgent meteor / colony pod / quick repair spawning & countdown
      if (
        !activeEventRef.current &&
        !cometPhysicsRef.current &&
        !sheetOpenRef.current &&
        !prestigeOpenRef.current &&
        now >= nextEventAtRef.current
      ) {
        const kind: 'meteor' | 'pod' | 'repair' =
          viewModeRef.current === 'base'
            ? (['pod', 'repair', 'meteor'] as const)[Math.floor(Math.random() * 3)]
            : 'meteor';
        const durationMs = kind === 'meteor' ? 7000 : 9000;
        const xPct = 24 + Math.random() * 52;
        const yPct =
          viewModeRef.current === 'base' ? 42 + Math.random() * 14 : 36 + Math.random() * 18;
        const ev = {
          id: eventSeqRef.current++,
          kind,
          xPct,
          yPct,
          spawnAt: now,
          until: now + durationMs,
        };
        activeEventRef.current = ev;
        setActiveEvent({ id: ev.id, kind: ev.kind, xPct: ev.xPct, yPct: ev.yPct, remaining: 1 });
      }

      if (activeEventRef.current) {
        const ev = activeEventRef.current;
        const totalMs = Math.max(1, ev.until - ev.spawnAt);
        const remaining = (ev.until - now) / totalMs;
        if (remaining <= 0) {
          activeEventRef.current = null;
          setActiveEvent(null);
          nextEventAtRef.current = now + 15000 + Math.random() * 11000;
          if (ev.kind === 'meteor') {
            stormUntilRef.current = now + STORM_DURATION_MS;
            audio.playMeteorHit();
            audio.vibrate([30, 40, 30]);
            showToast('Impacto de meteorito · Producción ×0,5 por 6 s');
          }
        } else {
          setActiveEvent({
            id: ev.id,
            kind: ev.kind,
            xPct: ev.xPct,
            yPct: ev.yPct,
            remaining,
          });
        }
      }

      if (now - lastSaveAt > 5000) {
        lastSaveAt = now;
        persistSave(s);
      }

      syncUiFromRefs();
    }, 100);

    return () => window.clearInterval(id);
  }, [addAtmosphere, persistSave, showToast, syncUiFromRefs]);

  // Save on hide/unload & calculate offline bonus on resume
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        audio.setSuspended(true);
        saveRef.current.lastSeen = Date.now();
        persistSave(saveRef.current);
      } else {
        audio.setSuspended(false);
        if (modeRef.current === 'playing') {
          const now = Date.now();
          const off = calculateOfflineGain(saveRef.current, now);
          if (off.gain >= 1 && off.absenceSec >= OFFLINE_MIN_SEC) {
            addAtmosphere(off.gain);
            showToast(`Mientras no estabas: +${fmt(off.gain)} de atmósfera`);
          }
          saveRef.current.lastSeen = now;
          persistSave(saveRef.current);
          syncUiFromRefs();
        }
      }
    };
    const onPageHide = () => {
      saveRef.current.lastSeen = Date.now();
      persistSave(saveRef.current);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
    };
  }, [addAtmosphere, persistSave, showToast, syncUiFromRefs]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (modeRef.current === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStart();
        }
        return;
      }
      if (e.code === 'Escape') {
        setSheetOpenMobile(false);
        setPrestigeOpen(false);
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        toggleSound();
        return;
      }
      if (e.key === 'v' || e.key === 'V') {
        if (!sheetOpenRef.current && !prestigeOpenRef.current) {
          switchView(viewModeRef.current === 'orbit' ? 'base' : 'orbit');
        }
        return;
      }
      if (e.key === 'g' || e.key === 'G') {
        if (window.innerWidth < 1024) {
          audio.playUiClick();
          setSheetOpenMobile((prev) => !prev);
        }
        return;
      }
      if (
        e.code === 'Space' &&
        !sheetOpenRef.current &&
        !prestigeOpenRef.current &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        performTap(null, null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, performTap, switchView, toggleSound]);

  // Derived HUD metrics
  const p = pctFromTotal(uiSave.totalRun);
  const ei = eraIndex(p);
  const era = ERAS[ei];
  const boosting = boostRemainingSec > 0;
  const stormActive = stormRemainingSec > 0;
  const perSec = productionPerSec(
    uiSave.counts,
    uiSave.prestige,
    boosting,
    uiSave.perks,
    stormActive
  );
  const recIdx = recommendedIndex(uiSave.counts, uiSave.atmosphere);
  const recGen = GENERATORS[recIdx];
  const recCount = uiSave.counts[recIdx] || 0;
  const recCost = nextCost(recIdx, recCount);
  const recGain =
    marginalGain(recIdx, recCount, uiSave.counts, uiSave.perks) *
    prestigeMultiplier(uiSave.prestige) *
    (boosting ? 7 : 1) *
    (stormActive ? 0.5 : 1);
  const recReady = uiSave.atmosphere >= recCost;
  const recProgress = Math.min(100, (uiSave.atmosphere / recCost) * 100);
  const affordBadge = affordableCount(uiSave.counts, uiSave.atmosphere);
  const canBuyAnyPerk = PRESTIGE_PERKS.some(
    (pk) => perkLevel(uiSave.perks, pk.id) < pk.maxLevel && uiSave.genesisPoints >= pk.cost
  );
  const nextMile = MILESTONES.find((m) => m.pct > p + 0.001) ?? null;
  const missingToMile = nextMile ? Math.max(0, totalForPct(nextMile.pct) - uiSave.totalRun) : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-[100dvh] w-full overflow-hidden bg-[#04060c] text-[#eef2ff]">
        {/* Full-bleed live Canvas2D space & Mars OR close-up Base arena */}
        <div className="relative flex-1 min-w-0 bg-[#04060c]">
          <AnimatePresence mode="wait">
            {mode === 'playing' && viewMode === 'base' ? (
              <motion.div
                key="base-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <BaseCanvas
                  ref={baseCanvasRef}
                  pctRef={pctRef}
                  countsRef={countsRef}
                  boostingRef={boostingRef}
                  onStageTap={(x, y) => performTap(x, y)}
                />
              </motion.div>
            ) : (
              <motion.div
                key="orbit-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <SpaceCanvas
                  ref={canvasRef}
                  pctRef={pctRef}
                  countsRef={countsRef}
                  boostingRef={boostingRef}
                  modeRef={modeRef}
                  desktopOffsetRef={desktopOffsetRef}
                  onStageTap={(x, y) => performTap(x, y)}
                />
              </motion.div>
            )}
          </AnimatePresence>
          <div className="starfield-vignette pointer-events-none fixed inset-0" aria-hidden="true" />

          {/* Title Screen vs Playing HUD */}
          <AnimatePresence mode="wait">
            {mode === 'title' ? (
              <TitleScreen
                key="title"
                hasProgress={uiSave.taps > 0 || uiSave.totalRun > 0 || uiSave.prestige > 0}
                pct={p}
                prestige={uiSave.prestige}
                activeSecRun={uiSave.activeSecRun}
                onStart={handleStart}
              />
            ) : (
              <motion.div
                key="playing-hud"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35 }}
                className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6"
              >
                {/* TOP TELEMETRY HUD */}
                <header className="mx-auto w-full max-w-3xl">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-display text-sm font-bold tracking-[0.08em] text-[#eef2ff] uppercase">
                          {era.name}
                        </span>
                        <span className="hidden text-xs text-[#94a3b8] sm:inline">
                          · {era.tag}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 sm:gap-2.5">
                      <span className="font-mono-num text-sm font-bold text-[#38bdf8] whitespace-nowrap">
                        {formatTemp(p)}
                      </span>
                      <button
                        type="button"
                        data-testid="toggle-ambience-btn"
                        onClick={toggleAmbience}
                        tabIndex={-1}
                        aria-pressed={uiSave.ambience && uiSave.sound}
                        aria-label={
                          uiSave.ambience
                            ? 'Silenciar ambiente espacial'
                            : 'Activar ambiente espacial'
                        }
                        title={
                          uiSave.ambience
                            ? 'Ambiente espacial activado'
                            : 'Ambiente espacial silenciado'
                        }
                        className={`pointer-events-auto flex h-10 w-10 items-center justify-center rounded-md border bg-[#0a101f]/90 transition-colors focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                          uiSave.ambience && uiSave.sound
                            ? 'border-[#38bdf8]/45 text-[#38bdf8] hover:border-[#38bdf8]'
                            : 'border-white/15 text-[#64748b] hover:border-white/30 hover:text-[#cbd5e1]'
                        }`}
                      >
                        <Waves className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid="toggle-sound-btn"
                        onClick={toggleSound}
                        tabIndex={-1}
                        aria-pressed={uiSave.sound}
                        aria-label={uiSave.sound ? 'Silenciar sonido' : 'Activar sonido'}
                        title={uiSave.sound ? 'Sonido activado' : 'Sonido silenciado'}
                        className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#0a101f]/90 text-[#cbd5e1] transition-colors hover:border-[#f5c542]/60 hover:text-[#f5c542] focus-visible:outline-2 focus-visible:outline-[#38bdf8]"
                      >
                        {uiSave.sound ? (
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <VolumeX className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Terraforming progress bar */}
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-white/10 bg-[#070c18]">
                    <div
                      className="h-full w-full origin-left rounded-full transition-transform duration-300"
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, p / 100))})`,
                        background:
                          'linear-gradient(90deg, #e06d44 0%, #f5c542 45%, #38bdf8 78%, #34d399 100%)',
                      }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-3 text-xs text-[#94a3b8]">
                    <span className="truncate">
                      {nextMile ? (
                        <>
                          Próximo hito: <strong className="text-[#e2e8f0]">{nextMile.name}</strong>{' '}
                          <span className="hidden sm:inline">· faltan {fmt(missingToMile)}</span>
                        </>
                      ) : (
                        <strong className="text-[#34d399]">Marte terraformado al 100 %</strong>
                      )}
                    </span>
                    <span className="shrink-0 font-mono-num font-bold text-[#f5c542]">
                      {p.toFixed(1).replace('.', ',')} %
                    </span>
                  </div>

                  {/* Primary Atmosphere Readout */}
                  <div className="mt-3 text-center">
                    <div
                      data-testid="atmosphere-value"
                      style={{ textShadow: '0 4px 24px rgba(245,197,66,0.3)' }}
                      className="font-mono-num text-[clamp(2.25rem,8vw,3.5rem)] leading-none font-bold tracking-tight text-[#fff8e6]"
                    >
                      {fmt(uiSave.atmosphere)}
                    </div>
                    <div className="mt-1 font-display text-[11px] font-semibold tracking-[0.28em] text-[#94a3b8] uppercase">
                      Atmósfera
                    </div>
                    <div className="mt-1 text-sm text-[#cbd5e1] tabular-nums">
                      <strong
                        className={`font-mono-num font-bold ${
                          perSec > 0 ? 'text-[#34d399]' : 'text-[#94a3b8]'
                        }`}
                      >
                        +{fmt(perSec)}
                      </strong>{' '}
                      atm/s
                      {uiSave.prestige > 0 ? ` · prestigio ×${prestigeMultiplier(uiSave.prestige)}` : ''}
                    </div>

                    {/* Golden Comet Boost & Storm Debuff Banners */}
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                      <AnimatePresence>
                        {boosting && (
                          <motion.div
                            key="boost-banner"
                            initial={{ opacity: 0, y: -8, scale: 0.92 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.92 }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#f5c542] px-3.5 py-1 font-display text-[11px] font-bold tracking-[0.06em] text-[#090d16] uppercase shadow-[0_0_24px_rgba(245,197,66,0.65)] sm:text-xs"
                          >
                            <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            <span className="tabular-nums">
                              Cometa ×7 · {boostRemainingSec} s
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <AnimatePresence>
                        {stormActive && (
                          <motion.div
                            key="storm-banner"
                            data-testid="storm-banner"
                            initial={{ opacity: 0, y: -8, scale: 0.92 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -8, scale: 0.92 }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#fb7185] bg-[#3b0f1b]/95 px-3.5 py-1 font-display text-[11px] font-bold tracking-[0.06em] text-[#ffe4e6] uppercase shadow-[0_0_20px_rgba(244,63,94,0.45)] sm:text-xs"
                          >
                            <AlertTriangle className="h-3.5 w-3.5 text-[#fb7185]" aria-hidden="true" />
                            <span className="tabular-nums">
                              Tormenta ×0,5 · {stormRemainingSec} s
                            </span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </header>

                {/* CENTER COMBO INDICATOR (floating cleanly above Mars without blocking clicks) */}
                <div className="flex flex-1 flex-col items-center justify-between py-2">
                  <AnimatePresence>
                    {comboDisplay.active && (
                      <motion.div
                        key="combo-badge"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16 }}
                        className="mt-1 text-center"
                      >
                        <div className="font-display text-xl font-black tracking-[0.08em] text-[#f5c542] drop-shadow-[0_0_16px_rgba(245,197,66,0.7)] tabular-nums">
                          Combo ×{comboDisplay.mult.toFixed(1).replace('.', ',')}
                        </div>
                        <div className="mx-auto mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full w-full origin-left bg-[#f5c542] transition-transform duration-75"
                            style={{ transform: `scaleX(${comboDisplay.remain})` }}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Subtle disappearing tap hint positioned cleanly below Mars / base */}
                  <AnimatePresence>
                    {uiSave.taps < 10 && (
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 0.9 }}
                        exit={{ opacity: 0 }}
                        className="mt-auto mb-2 font-display text-xs tracking-[0.2em] text-[#cbd5e1] uppercase"
                      >
                        {viewMode === 'base'
                          ? 'Toca la base o pulsa Espacio'
                          : 'Toca Marte o pulsa Espacio'}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {/* BOTTOM THUMB-ZONE CONTROLS */}
                <footer className="pointer-events-auto mx-auto w-full max-w-xl">
                  {/* View mode switcher: Órbita (planet from space) vs Base (close-up surface & workers) */}
                  <div className="mb-2.5 flex justify-center">
                    <div
                      role="group"
                      aria-label="Cambiar vista"
                      className="clip-tactical-sm inline-flex items-center border border-white/15 bg-[#0a101f]/95 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                    >
                      <button
                        type="button"
                        data-testid="view-orbit-btn"
                        aria-pressed={viewMode === 'orbit'}
                        onClick={(e) => {
                          switchView('orbit');
                          if (e.detail > 0) e.currentTarget.blur();
                        }}
                        className={`flex min-h-[38px] items-center gap-1.5 rounded-sm px-4 font-display text-xs font-bold tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                          viewMode === 'orbit'
                            ? 'bg-[#f5c542] text-[#090d16]'
                            : 'text-[#94a3b8] hover:text-[#eef2ff]'
                        }`}
                      >
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Órbita</span>
                      </button>
                      <button
                        type="button"
                        data-testid="view-base-btn"
                        aria-pressed={viewMode === 'base'}
                        onClick={(e) => {
                          switchView('base');
                          if (e.detail > 0) e.currentTarget.blur();
                        }}
                        className={`flex min-h-[38px] items-center gap-1.5 rounded-sm px-4 font-display text-xs font-bold tracking-[0.08em] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-[#38bdf8] ${
                          viewMode === 'base'
                            ? 'bg-[#f5c542] text-[#090d16]'
                            : 'text-[#94a3b8] hover:text-[#eef2ff]'
                        }`}
                      >
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Base</span>
                      </button>
                    </div>
                  </div>

                  {/* Single dominant CTA: Siguiente mejora */}
                  <motion.button
                    type="button"
                    data-testid="recommended-buy"
                    onClick={(e) => {
                      handleBuy(recIdx, 1);
                      if (e.detail > 0) e.currentTarget.blur();
                    }}
                    whileTap={{ scale: 0.985 }}
                    className={`clip-tactical relative flex min-h-[68px] w-full items-center justify-between gap-4 overflow-hidden border px-5 py-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] ${
                      recReady
                        ? 'border-[#f5c542] bg-[#1a2234] shadow-[0_0_32px_rgba(245,197,66,0.32)]'
                        : 'border-white/15 bg-[#0c1324]'
                    }`}
                  >
                    {/* Live charging background bar (compositor-only scaleX) */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 origin-left transition-transform duration-200"
                      style={{
                        transform: `scaleX(${recProgress / 100})`,
                        background: recReady
                          ? 'linear-gradient(90deg, rgba(245,197,66,0.28), rgba(245,197,66,0.44))'
                          : 'linear-gradient(90deg, rgba(56,189,248,0.12), rgba(56,189,248,0.22))',
                      }}
                    />

                    <span className="relative min-w-0">
                      <span
                        className={`block text-[11px] font-semibold tracking-[0.18em] uppercase ${
                          recReady ? 'text-[#fde68a]' : 'text-[#94a3b8]'
                        }`}
                      >
                        Siguiente mejora
                      </span>
                      <span className="block truncate font-display text-base font-bold text-[#ffffff] sm:text-lg">
                        {recGen.name}
                      </span>
                      <span className="block font-mono-num text-xs text-[#cbd5e1]">
                        {recCount > 0 ? `Tienes ${recCount} · ` : 'Nuevo · '}+{fmt(recGain)}/s
                      </span>
                    </span>

                    <span className="relative shrink-0 text-right">
                      <span
                        className={`block font-mono-num text-lg font-bold sm:text-xl ${
                          recReady ? 'text-[#f5c542]' : 'text-[#e2e8f0]'
                        }`}
                      >
                        {fmt(recCost)}
                      </span>
                      <span className="block text-[10px] tracking-[0.14em] text-[#94a3b8] uppercase">
                        atmósfera
                      </span>
                    </span>
                  </motion.button>

                  {/* Secondary utility row */}
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        audio.playUiClick();
                        setSheetOpenMobile(true);
                        if (e.detail > 0) e.currentTarget.blur();
                      }}
                      className="clip-tactical-sm flex min-h-[46px] flex-1 items-center justify-center gap-2 border border-white/15 bg-[#0c1324] px-4 text-sm font-semibold text-[#eef2ff] transition-colors hover:border-[#38bdf8]/60 hover:bg-[#13203a] lg:hidden whitespace-nowrap"
                    >
                      <Layers className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
                      <span>Generadores</span>
                      {affordBadge > 0 && (
                        <span className="ml-1 rounded bg-[#f5c542] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[#090d16]">
                          {affordBadge}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid="prestige-btn"
                      onClick={(e) => {
                        audio.playUiClick();
                        setPrestigeOpen(true);
                        if (e.detail > 0) e.currentTarget.blur();
                      }}
                      className={`clip-tactical-sm relative flex min-h-[46px] items-center justify-center gap-2 border px-5 text-sm font-semibold transition-colors whitespace-nowrap lg:flex-1 ${
                        uiSave.completedRun
                          ? 'border-[#f5c542] bg-[#f5c542]/20 text-[#fde68a] hover:bg-[#f5c542]/30'
                          : 'border-white/15 bg-[#0c1324] text-[#cbd5e1] hover:border-[#f5c542]/50 hover:text-white'
                      }`}
                    >
                      <Sparkles className="h-4 w-4 text-[#f5c542]" aria-hidden="true" />
                      <span>
                        {uiSave.completedRun
                          ? 'Nueva Génesis'
                          : `Prestigio ×${prestigeMultiplier(uiSave.prestige)}`}
                      </span>
                      {canBuyAnyPerk && (
                        <span
                          aria-label="Mejoras de prestigio disponibles"
                          className="h-2.5 w-2.5 rounded-full bg-[#34d399] shadow-[0_0_8px_#34d399]"
                        />
                      )}
                    </button>
                  </div>
                </footer>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Active interactive events (meteor / colony drop / base repair) */}
          {mode === 'playing' && (
            <ActiveEventOverlay event={activeEvent} onAction={handleEventAction} />
          )}
        </div>

        {/* Desktop docked right command bay / Mobile slide-up sheet */}
        {mode === 'playing' && (
          <GeneratorsPanel
            save={uiSave}
            perSec={perSec}
            buyQty={buyQty}
            onChangeQty={(q) => {
              audio.playUiClick();
              setBuyQty(q);
            }}
            onBuy={handleBuy}
            onReset={handleReset}
            isOpenMobile={sheetOpenMobile}
            onCloseMobile={() => setSheetOpenMobile(false)}
            storageOk={storageOk}
          />
        )}

        {/* Golden Comet event */}
        {mode === 'playing' && <GoldenComet comet={comet} onCatch={handleCatchComet} />}

        {/* Modals */}
        <PrestigeModal
          open={prestigeOpen}
          save={uiSave}
          pct={p}
          onClose={() => setPrestigeOpen(false)}
          onPrestige={handlePrestige}
          onBuyPerk={handleBuyPerk}
        />
        <OfflineModal
          data={offlineData}
          onClaim={() => {
            audio.unlock();
            audio.playMilestone();
            setOfflineData(null);
          }}
        />

        {/* Animated Toast */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              key={toastMsg}
              initial={{ opacity: 0, y: -18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              aria-live="polite"
              className={`pointer-events-none fixed left-1/2 z-[60] w-max max-w-[92vw] -translate-x-1/2 border border-[#f5c542]/55 bg-[#0c1426] px-4 py-2 text-center text-xs font-semibold text-[#fff7d6] shadow-[0_12px_36px_rgba(0,0,0,0.65)] clip-tactical-sm sm:max-w-[88vw] sm:px-5 sm:py-2.5 sm:text-sm lg:left-[calc(50%-190px)] ${
                prestigeOpen || sheetOpenMobile ? 'top-3 sm:top-20' : 'top-[76px] sm:top-20'
              }`}
            >
              {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

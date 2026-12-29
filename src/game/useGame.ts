import { expireTarget, newStreak, resolveTap } from './taps';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from './audio';
import { tr } from '../i18n';
import {
  dismissTip,
  markSeen,
  newTutorial,
  shouldHold,
  stepTutorial,
  type EncounterKind,
} from './tutorial';
import {
  BOOST_DURATION_MS,
  ERAS,
  GENERATORS,
  OFFLINE_MIN_SEC,
  PG_PER_PRESTIGE,
  SAVE_KEY,
  STORM_DURATION_MS,
  TARGET_DURATION_MS,
  type PrestigePerkId,
} from './data';
import {
  createRates,
  goals,
  bulkCost,
  buyGenerator,
  calculateOfflineGain,
  createPrestigeReset,
  doublings,
  eraIndex,
  eventBonusAtmosphere,
  fmt,
  freshSave,
  isGeneratorUnlocked,
  parseSave,
  pctFromTotal,
  prestigeMultiplier,
  purchasePerk,
  type SaveState,
  type OfflineGainResult,
} from './engine';

export type Panel =
  | 'prestige'
  | 'settings'
  | 'stats'
  | 'shop'
  | 'offline'
  | 'welcome'
  | 'guide'
  | null;
export type View = 'orbit' | 'base';
type Encounter = {
  kind: EncounterKind;
  x: number;
  duration: number;
  until: number;
  /** First time with the tutorial on: it waits until the player taps it. */
  held?: boolean;
};
export type Impact = {
  x?: number;
  y?: number;
  amount: number;
  bonus?: number;
  boosted?: boolean;
  auto?: boolean;
};
export interface Effects {
  hit: (shot: Impact) => void;
  pulse: () => void;
}

function load() {
  try {
    return parseSave(localStorage.getItem(SAVE_KEY)) ?? freshSave(Date.now());
  } catch {
    return freshSave(Date.now());
  }
}

function session(save: SaveState) {
  const now = Date.now();
  return {
    save,
    lastTick: now,
    boost: 0,
    storm: 0,
    ...newStreak(),
    rates: createRates(save),
    pct: pctFromTotal(save.totalRun),
    goal: goals.find((m) => m.total > save.totalRun),
    drone: 0,
    nextComet: now + 26000 + Math.random() * 14000,
    nextEvent: now + 16000 + Math.random() * 7000,
    encounter: null as Encounter | null,
    view: 'orbit' as View,
    panel: (save.welcomed ? null : 'welcome') as Panel,
    tutorial: newTutorial(),
    /** The player is in the daily challenge: production goes on quietly, nothing else. */
    away: false,
  };
}

function snapshot(game: ReturnType<typeof session>) {
  const { save, boost, storm, count, lastTap, encounter, view, panel } = game;
  const now = Date.now();
  return {
    save: { ...save },
    combo: game.rates.combo(count),
    lastTap,
    view,
    panel,
    encounter,
    boostSec: Math.max(0, Math.ceil((boost - now) / 1000)),
    stormSec: Math.max(0, Math.ceil((storm - now) / 1000)),
    pct: game.pct,
    goal: game.goal,
    rates: game.rates,
    target: game.panel ? null : game.target,
    chain: game.chain,
    tip: game.panel ? null : (game.tutorial.tip?.id ?? null),
  };
}

export function useGame() {
  const [game] = useState(() => session(load()));
  const [ui, setUi] = useState(() => snapshot(game));
  const [offline, setOffline] = useState<OfflineGainResult | null>(null);
  const [storageOk, setStorageOk] = useState(true);
  const [toast, setToast] = useState('');
  const timer = useRef(0);
  const effects = useRef<Effects>(null);
  const refresh = useCallback(() => setUi(snapshot(game)), [game]);
  const message = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setToast(text);
    timer.current = window.setTimeout(() => setToast(''), 2100);
  }, []);

  const persist = useCallback(() => {
    const save = game.save;
    save.updatedAt = save.lastSeen = Date.now();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      setStorageOk(false);
    }
  }, [game]);

  const era = eraIndex(ui.pct);
  const stormActive = ui.stormSec > 0;
  useEffect(() => {
    audio.setEnabled(ui.save.sound);
    audio.setAmbienceEnabled(ui.save.ambience);
    audio.haptics = ui.save.haptics;
  }, [ui.save.sound, ui.save.ambience, ui.save.haptics]);
  useEffect(() => audio.setAmbientContext(ui.view, era, stormActive), [ui.view, era, stormActive]);

  const add = useCallback(
    (value: number) => {
      const s = game.save;
      const before = game.pct;
      s.atmosphere += value;
      s.totalRun += value;
      const pct = pctFromTotal(s.totalRun);
      game.pct = pct;
      const milestone = game.goal;
      if (!milestone || s.totalRun < milestone.total) return;
      game.goal = goals.find((m) => m.total > s.totalRun);
      if (pct >= 100 && !s.completedRun) {
        s.completedRun = true;
        s.bestTimeSec = Math.min(s.bestTimeSec ?? Infinity, s.activeSecRun);
        game.encounter = game.target = null;
        game.panel = 'prestige';
        audio.playPrestigeFanfare();
        effects.current?.pulse();
        persist();
      } else if (eraIndex(pct) > eraIndex(before)) {
        const next = ERAS[eraIndex(pct)];
        message(next.name + ' · ' + next.tag);
        audio.playEraUp();
        audio.vibrate([30, 55, 30]);
        effects.current?.pulse();
      } else {
        message(milestone.name);
        audio.playMilestone();
        effects.current?.pulse();
      }
    },
    [game, message, persist],
  );

  const tap = useCallback(
    (x?: number, y?: number, targetId?: number) => {
      if (game.panel) return;
      const now = Date.now();
      const boosted = game.boost > now;
      const shot = resolveTap(game, game.save, game.rates, now, targetId);
      if (!shot) return;
      // Choose a fixed position once. Catching a simultaneous event must not move the target.
      if (shot.charged && game.encounter && game.target) {
        game.target.side = game.encounter.x < 50 ? 1 : -1;
        game.target.top = game.encounter.kind === 'comet' ? 77 : 68;
      }
      if (shot.charged && game.target && shouldHold(game.save, 'target')) {
        game.target.until = Infinity;
        game.target.held = true;
      }
      const { combo, bonus, hit, charged } = shot;
      const amount = game.rates.tap(eraIndex(game.pct), combo, boosted) * bonus;
      add(amount);
      effects.current?.hit({ x, y, amount, bonus, boosted });
      if (hit || charged) effects.current?.pulse();
      if (hit) audio.playPrecision(bonus, x, innerWidth);
      else if (bonus > 1) audio.playCritLaser(combo, x, innerWidth);
      else audio.playLaserTap(combo, boosted, x, innerWidth);
      audio.vibrate(hit ? [18, 25, 24] : bonus > 1 ? [14, 22, 14] : 8);
      refresh();
    },
    [game, add, refresh],
  );

  const buy = useCallback(
    (idx: number, qty: 1 | 10) => {
      const s = game.save;
      const count = s.counts[idx];
      if (!buyGenerator(s, idx, qty)) {
        message(
          isGeneratorUnlocked(idx, s.counts)
            ? tr('Faltan ', 'You need ') +
              fmt(Math.ceil(bulkCost(idx, count, qty) - s.atmosphere)) +
              tr(' de atmósfera', ' more atmosphere')
            : tr('Primero compra ', 'First buy ') + GENERATORS[idx - 1].name,
        );
        audio.playDenied();
        return;
      }
      game.rates = createRates(s);
      if (doublings(count) < doublings(count + qty)) {
        message(GENERATORS[idx].name + tr(' · Producción duplicada', ' · Output doubled'));
        audio.playMilestone();
        effects.current?.pulse();
      } else {
        if (count === 0) message(GENERATORS[idx].name + tr(' en marcha', ' online'));
        audio.playPurchase(!count);
      }
      audio.vibrate(15);
      persist();
      refresh();
    },
    [game, message, persist, refresh],
  );

  const interact = useCallback(
    (x: number, y: number) => {
      const now = Date.now();
      const ev = game.encounter;
      if (!ev || game.panel || now >= ev.until) return;
      game.encounter = null;
      const s = game.save;
      if (ev.kind === 'comet') {
        game.nextComet = now + 45000 + Math.random() * 45000;
        game.boost = now + BOOST_DURATION_MS;
        s.cometsCaught++;
        audio.playCometCatch();
        effects.current?.pulse();
      } else {
        const rate = game.rates.production(false);
        const amount = eventBonusAtmosphere(ev.kind, rate, s.totalRun, s.perks);
        add(amount);
        if (ev.kind === 'meteor') {
          s.meteorsIntercepted++;
          audio.playMeteorIntercept(x, innerWidth);
        } else if (ev.kind === 'pod') {
          s.podsClaimed++;
          audio.playPodDrop(x, innerWidth);
        } else {
          s.repairsDone++;
          audio.playRepair(x, innerWidth);
        }
        effects.current?.hit({ x, y, amount, boosted: true });
        game.nextEvent = now + 15000 + Math.random() * 11000;
      }
      audio.vibrate([15, 30, 15]);
      persist();
      refresh();
    },
    [game, add, persist, refresh],
  );

  function reset(prestige: boolean) {
    const s = game.save;
    if (prestige && !s.completedRun) return;
    if (prestige && s.tutorial) markSeen(s, 'prestige');
    const next = prestige
      ? createPrestigeReset(s, Date.now())
      : {
          ...freshSave(Date.now()),
          sound: s.sound,
          ambience: s.ambience,
          haptics: s.haptics,
          tutorial: s.tutorial,
        };
    Object.assign(game, session(next));
    message(
      prestige
        ? tr('Nueva Génesis · ×', 'New Genesis · ×') +
          prestigeMultiplier(next.prestige) +
          tr(' y +', ' and +') +
          PG_PER_PRESTIGE +
          tr(' PG', ' GP')
        : tr('Partida reiniciada', 'Game reset'),
    );
    if (prestige) audio.playPrestigeFanfare();
    effects.current?.pulse();
    persist();
    refresh();
  }

  function perk(id: PrestigePerkId) {
    const next = purchasePerk(game.save, id);
    if (!next) return;
    game.save = next;
    game.rates = createRates(next);
    audio.playPerkBuy();
    persist();
    refresh();
  }

  const panel = useCallback(
    (next: Panel) => {
      // Hide a pending target under the dialog and give it its full time on return.
      if (!next && game.target && !game.target.held)
        game.target = { ...game.target, until: Date.now() + TARGET_DURATION_MS };
      // The notes inside these dialogs count as read once the player leaves them.
      const s = game.save;
      if (s.tutorial && game.panel !== next) {
        if (game.panel === 'offline') markSeen(s, 'offline');
        if (game.panel === 'prestige' && s.completedRun) markSeen(s, 'prestige');
      }
      if (game.panel === 'welcome') s.welcomed = true;
      game.panel = next;
      if (game.encounter && next) {
        // No invisible timers or penalties while a dialog covers the play area.
        if (game.encounter.kind === 'comet') game.nextComet = Date.now() + 3000;
        else game.nextEvent = Date.now() + 3000;
        game.encounter = null;
      }
      setToast('');
      persist();
      refresh();
    },
    [game, persist, refresh],
  );

  // Give back the normal timer to anything that was waiting for a tip.
  const releaseHolds = useCallback(() => {
    const now = Date.now();
    const { encounter: ev, target, save } = game;
    if (ev?.held && !shouldHold(save, ev.kind))
      game.encounter = { ...ev, held: false, until: now + ev.duration };
    if (target?.held && !shouldHold(save, 'target'))
      game.target = { ...target, held: false, until: now + TARGET_DURATION_MS };
  }, [game]);

  const closeTip = useCallback(() => {
    if (!dismissTip(game.tutorial, game.save)) return;
    releaseHolds();
    audio.playUiClick();
    persist();
    refresh();
  }, [game, releaseHolds, persist, refresh]);

  /** Welcome screen: "Empezar" keeps the tutorial, "Ya sé jugar" turns it off. */
  const welcome = useCallback(
    (tutorial: boolean) => {
      game.save.welcomed = true;
      game.save.tutorial = tutorial;
      game.tutorial = newTutorial();
      releaseHolds();
      panel(null);
    },
    [game, releaseHolds, panel],
  );

  const setAway = useCallback(
    (away: boolean) => {
      if (game.away === away) return;
      game.away = away;
      game.lastTick = Date.now();
      if (away) {
        game.encounter = game.target = null;
        game.count = 0;
        persist();
      } else {
        // Announce any milestone reached while the player was in the challenge.
        add(0);
        game.nextComet = Math.max(game.nextComet, Date.now() + 20000);
      }
      refresh();
    },
    [game, add, persist, refresh],
  );

  /** Daily gift for playing the challenge: a golden comet right away. */
  const giftComet = useCallback(() => {
    const now = Date.now();
    const held = shouldHold(game.save, 'comet');
    game.encounter = {
      kind: 'comet',
      duration: 9000,
      until: held ? Infinity : now + 9000,
      held,
      x: 24,
    };
    message(tr('Cometa de regalo · atrápalo', 'Free comet · catch it'));
    refresh();
  }, [game, message, refresh]);

  const repeatTutorial = useCallback(() => {
    game.save.tips = [];
    game.save.tutorial = true;
    game.tutorial = newTutorial();
    panel('welcome');
  }, [game, panel]);

  const toggle = useCallback(
    (key: 'sound' | 'ambience' | 'haptics') => {
      game.save[key] = !game.save[key];
      audio.setEnabled(game.save.sound);
      audio.playUiClick();
      persist();
      refresh();
    },
    [game, persist, refresh],
  );

  const switchView = useCallback(
    (view: View) => {
      if (game.view === view) return;
      game.view = view;
      audio.playViewSwitch(view === 'base');
      audio.vibrate(10);
      refresh();
    },
    [game, refresh],
  );

  useEffect(() => {
    let lastSave = Date.now();
    let lastRefresh = 0;
    function tick() {
      if (document.hidden) return;
      const now = Date.now();
      const dt = Math.max(0, Math.min(2, (now - game.lastTick) / 1000));
      game.lastTick = now;
      const s = game.save;
      if (game.away) {
        // No sounds, toasts or events from the campaign during the challenge.
        const gain = game.rates.production(false) * dt;
        s.atmosphere += gain;
        s.totalRun += gain;
        // setAway(false) applies the progress and announces any era change.
        if (now - lastSave >= 5000 && s.totalRun > 0) {
          persist();
          lastSave = now;
        }
        return;
      }
      let changed = !game.panel && expireTarget(game, now);
      if (s.totalRun > 0 && !s.completedRun) {
        s.activeSecRun += dt;
        s.activeSecAll += dt;
      }
      const boosted = game.boost > now;
      const rate = game.rates.production(boosted, game.storm > now);
      if (rate) add(rate * dt);
      if (game.count && now - game.lastTap >= game.rates.comboWindow) {
        game.count = 0;
        changed = true;
      }
      game.drone += dt * game.rates.drones;
      const shots = Math.floor(game.drone);
      if (shots) {
        game.drone -= shots;
        const amount = shots * game.rates.tap(eraIndex(game.pct), 1, boosted);
        add(amount);
        if (!game.panel) {
          effects.current?.hit({ amount, auto: true });
          audio.playAutoDroneShot();
        }
        changed = true;
      }
      if (game.encounter && now >= game.encounter.until) {
        if (game.encounter.kind === 'meteor') {
          game.storm = now + STORM_DURATION_MS;
          audio.playMeteorHit();
          audio.vibrate([28, 40, 28]);
        }
        if (game.encounter.kind === 'comet') game.nextComet = now + 45000 + Math.random() * 45000;
        else game.nextEvent = now + 15000 + Math.random() * 11000;
        game.encounter = null;
        changed = true;
      }
      if (
        !game.panel &&
        !game.encounter &&
        !game.target &&
        s.totalRun > 0 &&
        now >= Math.min(game.nextComet, game.nextEvent)
      ) {
        const kind =
          now >= game.nextComet
            ? 'comet'
            : game.view === 'orbit'
              ? 'meteor'
              : (['meteor', 'pod', 'repair'] as const)[Math.floor(Math.random() * 3)];
        const duration = kind === 'meteor' ? 7000 : 9000;
        const held = shouldHold(s, kind);
        game.encounter = {
          kind,
          duration,
          until: held ? Infinity : now + duration,
          held,
          x: Math.random() > 0.5 ? 76 : 24,
        };
        changed = true;
      }
      const shownTip = game.tutorial.tip?.id;
      const finished = stepTutorial(
        game.tutorial,
        {
          save: s,
          view: game.view,
          encounter: game.encounter?.kind ?? null,
          target: !!game.target,
          combo: game.rates.combo(game.count),
          pct: game.pct,
          paused: !!game.panel,
        },
        dt * 1000,
      );
      if (finished) persist();
      if (finished || shownTip !== game.tutorial.tip?.id) changed = true;
      if (now - lastSave >= 5000 && s.totalRun > 0) {
        persist();
        lastSave = now;
      }
      const expired =
        (game.storm > 0 && game.storm <= now) || (game.boost > 0 && game.boost <= now);
      if (expired) {
        if (now >= game.storm) game.storm = 0;
        if (now >= game.boost) game.boost = 0;
      }
      const refreshInterval =
        game.panel === 'stats' ? 1000 : rate || game.boost || game.storm ? 200 : Infinity;
      if (changed || expired || now - lastRefresh >= refreshInterval) {
        refresh();
        lastRefresh = now;
      }
    }
    function resume() {
      const now = Date.now();
      game.lastTick = now;
      const off = calculateOfflineGain(game.save, now);
      if (off.absenceSec >= OFFLINE_MIN_SEC && off.gain >= 1) {
        add(off.gain);
        setOffline(off);
        game.panel = 'offline';
        persist();
      }
      refresh();
    }
    function visibility() {
      audio.setSuspended(document.hidden);
      window.clearInterval(id);
      if (!document.hidden) {
        resume();
        id = window.setInterval(tick, 100);
      } else {
        game.encounter = game.target = null;
        game.count = 0;
        persist();
      }
    }
    if (!document.hidden) resume();
    let id = document.hidden ? 0 : window.setInterval(tick, 100);
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(id);
      clearTimeout(timer.current);
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [add, game, persist, refresh]);

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || game.away) return;
      if (e.code === 'KeyG' && innerWidth < 940 && (!game.panel || game.panel === 'shop'))
        panel(game.panel ? null : 'shop');
      else if (!game.panel) {
        if (e.code === 'KeyM') toggle('sound');
        if (e.code === 'KeyV') switchView(game.view === 'base' ? 'orbit' : 'base');
        if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          tap();
        }
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [tap, toggle, switchView, panel, game]);

  return {
    ui,
    toast,
    offline,
    storageOk,
    effects,
    tap,
    buy,
    perk,
    reset,
    interact,
    panel,
    toggle,
    switchView,
    closeTip,
    welcome,
    repeatTutorial,
    setAway,
    giftComet,
  };
}

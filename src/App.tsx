import { lazy, Suspense, useState, useEffect, useMemo, memo, useCallback } from 'react';
import {
  Activity,
  ChartNoAxesColumn,
  ChevronRight,
  Factory,
  Flag,
  Flame,
  Hand,
  Layers3,
  Orbit,
  Pointer,
  Settings,
  Target,
  Thermometer,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { SpaceCanvas } from './components/SpaceCanvas';
import { GeneratorsPanel, QuickBuy } from './components/GeneratorsPanel';
import { Dialogs } from './components/Dialogs';
import { Coach } from './components/Coach';
import { playedToday } from './game/challengeStorage';
import { dayKey, parseChallengeLink } from './game/challenge';
import { tr } from './i18n';
import {
  BOOST_MULTIPLIER,
  CHARGE_TAPS,
  CRIT_MULTIPLIER,
  ERAS,
  STORM_DEBUFF_MULT,
} from './game/data';
import {
  eraIndex,
  fixed,
  formatTemp,
  prestigeMultiplier,
  recommend,
  upgradeOptions,
  shortNumber,
} from './game/engine';
import { useGame } from './game/useGame';

const Challenge = lazy(() =>
  import('./components/Challenge').then((module) => ({ default: module.Challenge })),
);

type HeaderProps = Pick<ReturnType<typeof useGame>, 'switchView' | 'panel' | 'toggle'> & {
  orbit: boolean;
  sound: boolean;
  challenge: () => void;
};
const Header = memo(function Header({
  sound,
  orbit,
  switchView,
  panel,
  toggle,
  challenge,
}: HeaderProps) {
  const fresh = useMemo(() => !playedToday(), []);
  return (
    <header>
      <h1>
        <img src={import.meta.env.BASE_URL + 'genesis.svg'} alt="" />
        GÉNESIS
      </h1>
      <nav className="switch" aria-label={tr('Vista', 'View')}>
        <button
          aria-pressed={orbit}
          data-testid="view-orbit-btn"
          onClick={() => switchView('orbit')}
        >
          <Orbit />
          {tr('Órbita', 'Orbit')}
        </button>
        <button
          aria-pressed={!orbit}
          data-testid="view-base-btn"
          onClick={() => switchView('base')}
        >
          <Factory />
          {tr('Base', 'Base')}
        </button>
      </nav>
      <div className="tools">
        <button
          className={'challenge-btn' + (fresh ? ' fresh' : '')}
          title={tr('Reto del día', 'Daily challenge')}
          aria-label={tr('Reto del día', 'Daily challenge')}
          data-testid="open-challenge-btn"
          onClick={challenge}
        >
          <Target />
        </button>
        <button
          title={tr('Estadísticas', 'Statistics')}
          aria-label={tr('Estadísticas', 'Statistics')}
          onClick={() => panel('stats')}
        >
          <ChartNoAxesColumn />
        </button>
        <button
          title={sound ? tr('Silenciar', 'Mute') : tr('Activar sonido', 'Sound on')}
          aria-label={sound ? tr('Silenciar', 'Mute') : tr('Activar sonido', 'Sound on')}
          data-testid="toggle-sound-btn"
          onClick={() => toggle('sound')}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button
          title={tr('Ajustes', 'Settings')}
          aria-label={tr('Ajustes', 'Settings')}
          onClick={() => panel('settings')}
        >
          <Settings />
        </button>
      </div>
    </header>
  );
});

export default function App() {
  const game = useGame();
  const [desktop, setDesktop] = useState(() => matchMedia('(min-width: 940px)').matches);
  useEffect(() => {
    const media = matchMedia('(min-width: 940px)');
    const update = () => setDesktop(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const { ui, storageOk, toast, panel, toggle, switchView, buy, setAway, giftComet } = game;
  // A refresh should reopen the same duel, but leaving it restores the regular daily game.
  const [link, setLink] = useState(() => parseChallengeLink(location.search, dayKey()));
  const [challenge, setChallenge] = useState(!!link);
  useEffect(() => setAway(challenge), [challenge, setAway]);
  const openChallenge = useCallback(() => setChallenge(true), []);
  const leaveChallenge = useCallback(
    (gift: boolean) => {
      if (link) {
        const url = new URL(location.href);
        for (const key of ['reto', 'puntos', 'nombre', 'anterior', 'nombreAnterior']) {
          url.searchParams.delete(key);
        }
        history.replaceState(history.state, '', url);
        setLink(null);
      }
      setChallenge(false);
      if (gift) giftComet();
    },
    [giftComet, link],
  );
  const toggleSound = useCallback(() => toggle('sound'), [toggle]);
  const { save: s, view, pct, boostSec, stormSec, combo } = ui;
  const orbit = view === 'orbit';
  const eraIdx = eraIndex(pct);
  const era = ERAS[eraIdx];
  const { goal: milestone, rates, target } = ui;
  const rate = rates.production(!!boostSec, !!stormSec);
  const tap = rates.tap(eraIdx, combo, !!boostSec);
  const mult = rates.multiplier(!!boostSec, !!stormSec);
  const options = useMemo(
    () => (desktop ? null : upgradeOptions(s.counts, s.perks)),
    [desktop, s.counts, s.perks],
  );
  const offer = options && recommend(options, s.atmosphere);
  const charge = s.taps % CHARGE_TAPS;
  const value = shortNumber(Math.floor(s.atmosphere));

  if (challenge)
    return (
      <Suspense fallback={<main role="status">{tr('Preparando reto…', 'Loading challenge…')}</main>}>
        <Challenge link={link} sound={s.sound} toggleSound={toggleSound} exit={leaveChallenge} />
      </Suspense>
    );

  return (
    <main>
      <Header
        sound={s.sound}
        orbit={orbit}
        switchView={switchView}
        panel={panel}
        toggle={toggle}
        challenge={openChallenge}
      />
      <div className="game">
        <section className="play">
          <div className="counter">
            <div className="eyebrow">
              {(!storageOk || toast) && !ui.panel ? (
                <span role="status">{toast || tr('Guardado no disponible en este navegador', 'Saving is not available in this browser')}</span>
              ) : (
                tr('Atmósfera', 'Atmosphere')
              )}
            </div>
            <div className={'total ' + (value.length > 7 ? 'long' : '')}>
              <Wind />
              <strong data-testid="atmosphere-value">{value}</strong>
            </div>
            <div className="rates">
              <span>
                <Pointer />
                <b>+{shortNumber(tap)}</b> {tr('por toque', 'per tap')}
              </span>
              <span>
                <Activity />
                <b>+{shortNumber(rate)}</b> {tr('por segundo', 'per second')}
              </span>
            </div>
          </div>
          <SpaceCanvas
            ref={game.effects}
            view={view}
            pct={Math.floor(pct * 20) / 20}
            counts={s.counts}
            boosted={!!boostSec}
            paused={!!ui.panel}
            encounter={ui.encounter}
            target={target}
            tap={game.tap}
            interact={game.interact}
          />
          <div className="status">
            {boostSec > 0 && (
              <b>
                {tr('Cometa', 'Comet')} ×{BOOST_MULTIPLIER} · {boostSec} s
              </b>
            )}
            {stormSec > 0 && (
              <b data-testid="storm-banner">
                {tr('Tormenta', 'Storm')} ×{shortNumber(STORM_DEBUFF_MULT)} · {stormSec} s
              </b>
            )}
          </div>
          <div className={'combo' + (target ? ' aiming' : '')}>
            {target ? (
              <span className="aim-hint">Toca el círculo ×{target.bonus}</span>
            ) : combo > 1 ? (
              <>
                <span>
                  <Zap fill="currentColor" />
                  Combo ×{fixed(combo, 1)}
                  <small>
                    {ui.chain && charge <= 4
                      ? tr('Racha de ', 'Streak of ') + ui.chain
                      : tr('Crítico en ', 'Critical in ') + (CHARGE_TAPS - charge)}
                  </small>
                </span>
                <div className="track">
                  <i key={ui.lastTap} style={{ animationDuration: rates.comboWindow + 'ms' }} />
                </div>
              </>
            ) : !s.taps ? (
              <span className="hint">
                <Hand />
                {orbit
                  ? tr('Toca Marte para generar atmósfera', 'Tap Mars to make atmosphere')
                  : tr('Toca la base para generar atmósfera', 'Tap the base to make atmosphere')}
              </span>
            ) : (
              <span className="charge">
                <Zap />
                {tr('Crítico', 'Critical')} ×{CRIT_MULTIPLIER} {tr('en', 'in')} {CHARGE_TAPS - charge}{' '}
                {charge === CHARGE_TAPS - 1 ? tr('toque', 'tap') : tr('toques', 'taps')}
              </span>
            )}
            {!!s.taps && !target && (
              <div className="charge-gauge" aria-hidden="true">
                <i style={{ transform: 'scaleX(' + charge / CHARGE_TAPS + ')' }} />
              </div>
            )}
          </div>
          <footer>
            <div className="progress">
              <div className="era">
                <strong>
                  <Flame fill="currentColor" />
                  {era.name}
                </strong>
                <span>
                  <Thermometer />
                  {formatTemp(pct)}
                </span>
              </div>
              <div className="terra">
                <span>{tr('Terraformación', 'Terraforming')}</span>
                <b>{fixed(pct, 2)} %</b>
              </div>
              <div
                className="track"
                role="progressbar"
                aria-label={tr('Terraformación', 'Terraforming')}
                aria-valuenow={pct}
              >
                <i style={{ width: pct + '%' }} />
                {ERAS.slice(1).map((e) => (
                  <span key={e.from} style={{ left: e.from + '%' }} />
                ))}
              </div>
              {milestone ? (
                <div className="next">
                  <Flag /> {milestone.name}
                  <span>{shortNumber(Math.ceil(milestone.total - s.totalRun))} {tr('atm restantes', 'atm to go')}</span>
                </div>
              ) : (
                <button className="next" onClick={() => panel('prestige')}>
                  {tr('Marte es habitable · Nueva Génesis', 'Mars is habitable · New Genesis')} <ChevronRight />
                </button>
              )}
            </div>
            {offer && (
              <div className="mobile">
                <QuickBuy choice={offer.choice} balance={s.atmosphere} buy={buy} mult={mult} />
                <div className="mobile-tools">
                  <button aria-label={tr('Generadores', 'Generators')} onClick={() => panel('shop')}>
                    <Layers3 />
                    {tr('Generadores', 'Generators')}
                    {!!offer.affordable && <b>{offer.affordable}</b>}
                  </button>
                  <button data-testid="prestige-btn" onClick={() => panel('prestige')}>
                    <Orbit />
                    {s.completedRun
                      ? tr('Nueva Génesis', 'New Genesis')
                      : tr('Prestigio ×', 'Prestige ×') + prestigeMultiplier(s.prestige)}
                  </button>
                </div>
              </div>
            )}
          </footer>
        </section>
        {desktop && (
          <div className="desktop">
            <GeneratorsPanel save={s} buy={buy} mult={mult} prestige={() => panel('prestige')} />
          </div>
        )}
      </div>
      {ui.tip && (
        <Coach key={ui.tip} tip={ui.tip} save={s} desktop={desktop} close={game.closeTip} />
      )}
      {ui.panel && (
        <Dialogs key={ui.panel} game={game} mult={mult} openChallenge={openChallenge} />
      )}
    </main>
  );
}

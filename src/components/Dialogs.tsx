import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChartNoAxesColumn,
  ChevronsRight,
  Lightbulb,
  Orbit,
  RotateCcw,
  Settings2,
  Target,
  Wind,
  X,
} from 'lucide-react';
import { ERAS, GENERATORS, PG_PER_PRESTIGE, PRESTIGE_PERKS } from '../game/data';
import { fmt, fmtDuration, perkLevel, prestigeMultiplier, type SaveState } from '../game/engine';
import { isTipPending } from '../game/tutorial';
import type { useGame } from '../game/useGame';
import { GeneratorsPanel } from './GeneratorsPanel';
import { lang, setLang, tr } from '../i18n';
import { buyTipText, comboTipText, prestigeTipText, TIP_TEXT } from './Coach';

type Game = ReturnType<typeof useGame>;

function Settings({ game }: { game: Game }) {
  const [confirm, setConfirm] = useState(false);
  const labels = {
    sound: tr('Sonido', 'Sound'),
    ambience: tr('Ambiente espacial', 'Space ambience'),
    haptics: tr('Vibración', 'Vibration'),
  };
  return (
    <>
      <h2>
        <Settings2 />
        {tr(tr('Ajustes', 'Settings'), 'Settings')}
      </h2>
      {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
        <button
          className="setting"
          role="switch"
          aria-checked={game.ui.save[key]}
          data-testid={'toggle-' + key + '-btn'}
          key={key}
          onClick={() => game.toggle(key)}
        >
          {labels[key]}
          <i />
        </button>
      ))}
      <div className="buttons tutorial-buttons">
        <button data-testid="open-guide-btn" onClick={() => game.panel('guide')}>
          <BookOpen />
          {tr(tr('Guía de juego', 'How to play'), 'How to play')}
        </button>
        <button data-testid="repeat-tutorial-btn" onClick={game.repeatTutorial}>
          <RotateCcw />
          {tr('Repetir tutorial', 'Replay tutorial')}
        </button>
      </div>
      <div className="switch quantity language" role="group" aria-label={tr('Idioma', 'Language')}>
        {(['es', 'en'] as const).map((code) => (
          <button
            key={code}
            aria-pressed={lang === code}
            data-testid={'lang-' + code}
            onClick={() => lang !== code && setLang(code)}
          >
            {code === 'es' ? 'Español' : 'English'}
          </button>
        ))}
      </div>
      <p className="keys">
        {tr(
          'Espacio para disparar · V para cambiar de vista · M para el sonido',
          'Space to shoot · V to switch view · M for sound',
        )}
      </p>
      <p>
        {game.storageOk
          ? tr('Guardado automático en este dispositivo.', 'Saved automatically on this device.')
          : tr(
              'Almacenamiento no disponible. El progreso se perderá al salir.',
              'Storage is not available. Progress will be lost when you leave.',
            )}
      </p>
      <p>
        {tr('Mapa de Marte adaptado de', 'Mars map adapted from')}{' '}
        <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
          Solar System Scope
        </a>{' '}
        ·{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
      </p>
      {confirm ? (
        <>
          <p>
            {tr(
              'Se borrarán la partida, el prestigio y todas las mejoras permanentes.',
              'This deletes your game, prestige and every permanent upgrade.',
            )}
          </p>
          <div className="buttons">
            <button onClick={() => setConfirm(false)}>{tr('Cancelar', 'Cancel')}</button>
            <button className="danger" onClick={() => game.reset(false)}>
              {tr('Borrar todo', 'Delete everything')}
            </button>
          </div>
        </>
      ) : (
        <button className="danger" onClick={() => setConfirm(true)}>
          {tr('Reiniciar partida', 'Reset game')}
        </button>
      )}
    </>
  );
}

function Stats({ s }: { s: SaveState }) {
  const stats = [
    [tr('Atmósfera generada', 'Atmosphere made'), fmt(s.totalRun)],
    [tr('Generadores activos', 'Active generators'), s.counts.reduce((a, b) => a + b, 0)],
    [
      tr('Tecnologías', 'Technologies'),
      s.counts.filter(Boolean).length + tr(' de ', ' of ') + GENERATORS.length,
    ],
    [tr('Tiempo de esta vuelta', 'This run'), fmtDuration(s.activeSecRun)],
    [tr('Mejor vuelta', 'Best run'), s.bestTimeSec === null ? '—' : clockTime(s.bestTimeSec)],
    [tr('Toques totales', 'Total taps'), fmt(s.taps)],
    [tr('Aciertos de precisión', 'Precision hits'), s.targetsHit],
    [tr('Mejor racha de aciertos', 'Best hit streak'), s.bestChain],
    [tr('Cometas atrapados', 'Comets caught'), s.cometsCaught],
    [tr('Meteoritos destruidos', 'Meteors destroyed'), s.meteorsIntercepted],
    [tr('Cápsulas recogidas', 'Pods collected'), s.podsClaimed],
    [tr('Reparaciones', 'Repairs'), s.repairsDone],
    [tr('Tiempo total', 'Total time'), fmtDuration(s.activeSecAll)],
  ];
  return (
    <>
      <h2>
        <ChartNoAxesColumn />
        {tr(tr('Estadísticas', 'Statistics'), 'Statistics')}
      </h2>
      <dl>
        {stats.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Note({ children }: { children: string }) {
  return (
    <p className="tip-note" role="note">
      <Lightbulb />
      {children}
    </p>
  );
}

function Welcome({ game, openChallenge }: { game: Game; openChallenge: () => void }) {
  return (
    <>
      <div className="welcome" aria-hidden="true">
        <i />
        <ChevronsRight />
        <i />
      </div>
      <h2>{tr('Marte está muerto', 'Mars is dead')}</h2>
      <p>
        {tr(
          'Tu misión: darle aire. Toca el planeta, compra máquinas y llévalo del rojo al azul.',
          'Your mission: give it air. Tap the planet, buy machines and take it from red to blue.',
        )}
      </p>
      <button className="primary" data-testid="welcome-start-btn" onClick={() => game.welcome(true)}>
        {tr('Empezar', 'Start')}
      </button>
      <button
        className="skip challenge-entry"
        data-testid="welcome-challenge-btn"
        onClick={() => {
          game.welcome(true);
          openChallenge();
        }}
      >
        <Target />
        {tr('Jugar el reto del día', 'Play the daily challenge')}
      </button>
      <button className="skip" data-testid="welcome-skip-btn" onClick={() => game.welcome(false)}>
        {tr('Ya sé jugar', 'I know how to play')}
      </button>
    </>
  );
}

function Guide({ s }: { s: SaveState }) {
  const sections: [string, string[]][] = [
    [
      tr('Objetivo', 'Goal'),
      [
        tr(
          'Terraforma Marte del 0 al 100 %. Cada era cambia el aspecto del planeta: ',
          'Terraform Mars from 0 to 100%. Every era changes how the planet looks: ',
        ) +
          ERAS.map((e) => e.name.replace(/^Era del? (la )?| Era$/g, ''))
            .join(', ')
            .replace(/, ([^,]+)$/, tr(' y $1', ' and $1')) +
          '.',
      ],
    ],
    [tr('Toques', 'Taps'), [TIP_TEXT.tap, comboTipText(s), TIP_TEXT.target]],
    [
      tr(tr('Generadores', 'Generators'), 'Generators'),
      [
        buyTipText(0),
        TIP_TEXT.rate,
        tr(
          'Cada generador nuevo se desbloquea al comprar el anterior.',
          'Each new generator unlocks when you buy the one before it.',
        ),
      ],
    ],
    [tr('Eventos', 'Events'), [TIP_TEXT.comet, TIP_TEXT.base, TIP_TEXT.meteor, TIP_TEXT.bonus]],
    [tr('Al salir', 'While away'), [TIP_TEXT.offline]],
    [tr(tr('Prestigio', 'Prestige'), 'Prestige'), [prestigeTipText(s.prestige)]],
  ];
  return (
    <>
      <h2>
        <BookOpen />
        {tr(tr('Guía de juego', 'How to play'), 'How to play')}
      </h2>
      {sections.map(([title, items]) => (
        <div className="guide" key={title}>
          <h3>{title}</h3>
          <ul>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

function clockTime(seconds: number) {
  const secs = Math.floor(seconds);
  return Math.floor(secs / 60) + ' min ' + (secs % 60) + ' s';
}

function Prestige({ game }: { game: Game }) {
  const s = game.ui.save;
  const next = s.prestige + 1;
  return (
    <>
      {s.completedRun ? (
        <>
          <div className="victory">
            <div aria-hidden="true" />
            <h2>{tr('Marte es habitable', 'Mars is habitable')}</h2>
            <strong>{clockTime(s.activeSecRun)}</strong>
            {s.bestTimeSec !== null && (
              <span>
                {s.activeSecRun === s.bestTimeSec
                  ? tr('Récord personal', 'Personal best')
                  : tr('Récord · ', 'Best · ') + clockTime(s.bestTimeSec)}
              </span>
            )}
          </div>
          {isTipPending(s, 'prestige') && <Note>{prestigeTipText(s.prestige)}</Note>}
          <p>
            {tr(
              'Reinicia el planeta y sus generadores para ganar ' + PG_PER_PRESTIGE + ' puntos de Génesis. Conservas tus mejoras permanentes.',
              'Reset the planet and its generators to earn ' + PG_PER_PRESTIGE + ' Genesis points. You keep your permanent upgrades.',
            )}
          </p>
          <button className="primary" onClick={() => game.reset(true)}>
            {tr('Nueva Génesis', 'New Genesis')} · ×{prestigeMultiplier(next)}
          </button>
        </>
      ) : (
        <>
          <h2>
            <Orbit />
            {tr(tr('Prestigio', 'Prestige'), 'Prestige')} ×{prestigeMultiplier(s.prestige)}
          </h2>
          <p>
            {tr(
              'Terraforma Marte al 100 % para iniciar una nueva Génesis. Ganarás ' + PG_PER_PRESTIGE + ' puntos de Génesis (PG) y tu multiplicador permanente subirá a ×' + prestigeMultiplier(next) + '.',
              'Terraform Mars to 100% to start a new Genesis. You will earn ' + PG_PER_PRESTIGE + ' Genesis points (GP) and your permanent multiplier will rise to ×' + prestigeMultiplier(next) + '.',
            )}
          </p>
          {s.bestTimeSec !== null && (
            <p>
              {tr('Récord personal de ', 'Personal best: ') + clockTime(s.bestTimeSec)}
            </p>
          )}
        </>
      )}
      <h3>
        {tr('Mejoras permanentes', 'Permanent upgrades')}{' '}
        <span>
          {s.genesisPoints} {tr('PG', 'GP')}
        </span>
      </h3>
      {PRESTIGE_PERKS.map((p) => {
        const level = perkLevel(s.perks, p.id);
        const max = level === p.maxLevel;
        return (
          <div className="perk" key={p.id}>
            <div>
              <strong>
                {p.name} · {level}/{p.maxLevel}
              </strong>
              <p>{p.desc}</p>
            </div>
            <button
              data-testid={'perk-buy-' + p.id}
              onClick={() => game.perk(p.id)}
              disabled={max || s.genesisPoints < p.cost}
            >
              {max ? tr('Máx.', 'Max') : p.cost + tr(' PG', ' GP')}
            </button>
          </div>
        );
      })}
    </>
  );
}

export function Dialogs({
  game,
  mult,
  openChallenge,
}: {
  game: Game;
  mult: number;
  openChallenge: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { ui, offline, panel } = game;
  const current = ui.panel!;
  const close = () => panel(current === 'offline' && ui.save.completedRun ? 'prestige' : null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const titles = {
    shop: tr('Generadores', 'Generators'),
    settings: tr('Ajustes', 'Settings'),
    prestige: tr('Prestigio', 'Prestige'),
    stats: tr('Estadísticas', 'Statistics'),
    offline: tr('Producción acumulada', 'Offline production'),
    welcome: tr('Bienvenida', 'Welcome'),
    guide: tr('Guía de juego', 'How to play'),
  };
  return (
    <dialog
      ref={ref}
      aria-label={titles[current]}
      className={'dialog-' + current}
      data-testid={'dialog-' + current}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      {current === 'shop' ? (
        <GeneratorsPanel
          save={ui.save}
          mult={mult}
          buy={game.buy}
          prestige={() => panel('prestige')}
          close={close}
        />
      ) : (
        <section>
          {current !== 'welcome' && (
            <button className="close" aria-label={tr('Cerrar', 'Close')} onClick={close}>
              <X />
            </button>
          )}
          {current === 'welcome' && <Welcome game={game} openChallenge={openChallenge} />}
          {current === 'guide' && <Guide s={ui.save} />}
          {current === 'settings' && <Settings game={game} />}
          {current === 'stats' && <Stats s={ui.save} />}
          {current === 'prestige' && <Prestige game={game} />}
          {current === 'offline' && offline && (
            <>
              <h2>{tr('Mientras no estabas', 'While you were away')}</h2>
              <p>
                {tr('Tus generadores trabajaron al 50 % durante ', 'Your generators ran at 50% for ') +
                  fmtDuration(offline.cappedSec) +
                  (offline.wasCapped ? tr(' (límite por ausencia)', ' (away limit)') : '') +
                  '.'}
              </p>
              <h3>
                <Wind />+{fmt(offline.gain)} {tr('de atmósfera', 'atmosphere')}
              </h3>
              {isTipPending(ui.save, 'offline') && <Note>{TIP_TEXT.offline}</Note>}
              <button className="primary" onClick={close}>
                {tr('Continuar', 'Continue')}
              </button>
            </>
          )}
        </section>
      )}
      {game.toast && (
        <div className="toast" role="status">
          {game.toast}
        </div>
      )}
    </dialog>
  );
}

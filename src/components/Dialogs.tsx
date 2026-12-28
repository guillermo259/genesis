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
import { tr } from '../i18n';
import { buyTipText, comboTipText, prestigeTipText, TIP_TEXT } from './Coach';

type Game = ReturnType<typeof useGame>;

function Settings({ game }: { game: Game }) {
  const [confirm, setConfirm] = useState(false);
  const labels = { sound: 'Sonido', ambience: 'Ambiente espacial', haptics: 'Vibración' };
  return (
    <>
      <h2>
        <Settings2 />
        Ajustes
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
          Guía de juego
        </button>
        <button data-testid="repeat-tutorial-btn" onClick={game.repeatTutorial}>
          <RotateCcw />
          Repetir tutorial
        </button>
      </div>
      <p className="keys">Espacio para disparar · V para cambiar de vista · M para el sonido</p>
      <p>
        {game.storageOk
          ? 'Guardado automático en este dispositivo.'
          : 'Almacenamiento no disponible. El progreso se perderá al salir.'}
      </p>
      <p>
        Mapa de Marte adaptado de{' '}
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
          <p>Se borrarán la partida, el prestigio y todas las mejoras permanentes.</p>
          <div className="buttons">
            <button onClick={() => setConfirm(false)}>Cancelar</button>
            <button className="danger" onClick={() => game.reset(false)}>
              Borrar todo
            </button>
          </div>
        </>
      ) : (
        <button className="danger" onClick={() => setConfirm(true)}>
          Reiniciar partida
        </button>
      )}
    </>
  );
}

function Stats({ s }: { s: SaveState }) {
  const stats = [
    ['Atmósfera generada', fmt(s.totalRun)],
    ['Generadores activos', s.counts.reduce((a, b) => a + b, 0)],
    ['Tecnologías', s.counts.filter(Boolean).length + ' de ' + GENERATORS.length],
    ['Tiempo de esta vuelta', fmtDuration(s.activeSecRun)],
    ['Mejor vuelta', s.bestTimeSec === null ? '—' : clockTime(s.bestTimeSec)],
    ['Toques totales', fmt(s.taps)],
    ['Aciertos de precisión', s.targetsHit],
    ['Mejor racha de aciertos', s.bestChain],
    ['Cometas atrapados', s.cometsCaught],
    ['Meteoritos destruidos', s.meteorsIntercepted],
    ['Cápsulas recogidas', s.podsClaimed],
    ['Reparaciones', s.repairsDone],
    ['Tiempo total', fmtDuration(s.activeSecAll)],
  ];
  return (
    <>
      <h2>
        <ChartNoAxesColumn />
        Estadísticas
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
      <h2>Marte está muerto</h2>
      <p>
        Tu misión: darle aire. Toca el planeta, compra máquinas y llévalo del rojo al azul.
      </p>
      <button className="primary" data-testid="welcome-start-btn" onClick={() => game.welcome(true)}>
        Empezar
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
        Ya sé jugar
      </button>
    </>
  );
}

function Guide({ s }: { s: SaveState }) {
  const sections: [string, string[]][] = [
    [
      'Objetivo',
      [
        'Terraforma Marte del 0 al 100 %. Cada era cambia el aspecto del planeta: ' +
          ERAS.map((e) => e.name.replace(/^Era del? (la )?/, ''))
            .join(', ')
            .replace(/, ([^,]+)$/, ' y $1') +
          '.',
      ],
    ],
    ['Toques', [TIP_TEXT.tap, comboTipText(s), TIP_TEXT.target]],
    [
      'Generadores',
      [buyTipText(0), TIP_TEXT.rate, 'Cada generador nuevo se desbloquea al comprar el anterior.'],
    ],
    ['Eventos', [TIP_TEXT.comet, TIP_TEXT.base, TIP_TEXT.meteor, TIP_TEXT.bonus]],
    ['Al salir', [TIP_TEXT.offline]],
    ['Prestigio', [prestigeTipText(s.prestige)]],
  ];
  return (
    <>
      <h2>
        <BookOpen />
        Guía de juego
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
            <h2>Marte es habitable</h2>
            <strong>{clockTime(s.activeSecRun)}</strong>
            {s.bestTimeSec !== null && (
              <span>
                {s.activeSecRun === s.bestTimeSec
                  ? 'Récord personal'
                  : 'Récord · ' + clockTime(s.bestTimeSec)}
              </span>
            )}
          </div>
          {isTipPending(s, 'prestige') && <Note>{prestigeTipText(s.prestige)}</Note>}
          <p>
            Reinicia el planeta y sus generadores para ganar {PG_PER_PRESTIGE} puntos de Génesis.
            Conservas tus mejoras permanentes.
          </p>
          <button className="primary" onClick={() => game.reset(true)}>
            Nueva Génesis · ×{prestigeMultiplier(next)}
          </button>
        </>
      ) : (
        <>
          <h2>
            <Orbit />
            Prestigio ×{prestigeMultiplier(s.prestige)}
          </h2>
          <p>
            Terraforma Marte al 100 % para iniciar una nueva Génesis. Ganarás {PG_PER_PRESTIGE}{' '}
            puntos de Génesis (PG) y tu multiplicador permanente subirá a ×
            {prestigeMultiplier(next)}.
          </p>
          {s.bestTimeSec !== null && <p>Récord personal de {clockTime(s.bestTimeSec)}</p>}
        </>
      )}
      <h3>
        Mejoras permanentes <span>{s.genesisPoints} PG</span>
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
              {max ? 'Máx.' : p.cost + ' PG'}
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
    shop: 'Generadores',
    settings: 'Ajustes',
    prestige: 'Prestigio',
    stats: 'Estadísticas',
    offline: 'Producción acumulada',
    welcome: 'Bienvenida',
    guide: 'Guía de juego',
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
            <button className="close" aria-label="Cerrar" onClick={close}>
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
              <h2>Mientras no estabas</h2>
              <p>
                Tus generadores trabajaron al 50 % durante {fmtDuration(offline.cappedSec)}
                {offline.wasCapped ? ' (límite por ausencia)' : ''}.
              </p>
              <h3>
                <Wind />+{fmt(offline.gain)} de atmósfera
              </h3>
              {isTipPending(ui.save, 'offline') && <Note>{TIP_TEXT.offline}</Note>}
              <button className="primary" onClick={close}>
                Continuar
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

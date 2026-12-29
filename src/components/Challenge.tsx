import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Gift, Link2, Share2, Target, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ERAS } from '../game/data';
import {
  ALIAS_LIMIT,
  challengeUrl,
  COMET_DOUBLES,
  COMET_MS,
  createRun,
  currentStreak,
  dayKey,
  daySeed,
  eraOfPoints,
  GOAL_POINTS,
  hitRun,
  METEOR_FROM,
  METEOR_TO,
  nextRunUpdate,
  pctOfPoints,
  playerAlias,
  recordResult,
  RULES,
  ruleForDay,
  START_DELAY_MS,
  stepRun,
  type ChallengeLink,
  type EndReason,
  type RuleId,
  type Run,
  type RunEvent,
} from '../game/challenge';
import { audio } from '../game/audio';
import { locale, tr } from '../i18n';
import { track } from '../metrics';
import { createImpacts } from './impacts';
import { Mars } from './SpaceCanvas';
import { copyText, share } from './share';
import { loadAlias, loadRecords, saveAlias, saveRecords } from '../game/challengeStorage';
import './challenge.css';

export const RULE_TEXT: Record<RuleId, { name: string; desc: string }> = {
  classic: {
    name: tr('Clásico', 'Classic'),
    desc: tr(
      'Toca cada círculo antes de que se cierre. Si se te escapa uno, se acaba.',
      'Tap each circle before it closes. Miss one and it is over.',
    ),
  },
  meteors: {
    name: tr('Lluvia de meteoritos', 'Meteor shower'),
    desc: tr(
      'Toca los círculos y destruye los meteoritos antes de que lleguen al planeta.',
      'Tap the circles and destroy the meteors before they reach the planet.',
    ),
  },
  comet: {
    name: tr('Cometa', 'Comet'),
    desc: tr(
      'Cada 10 aciertos pasa un cometa. Atrápalo y los ' +
        COMET_DOUBLES +
        ' círculos siguientes valen doble.',
      'Every 10 hits a comet flies by. Catch it and the next ' +
        COMET_DOUBLES +
        ' circles count double.',
    ),
  },
  double: {
    name: tr('Doble', 'Double'),
    desc: tr(
      'A veces salen dos círculos a la vez. Tienes que tocar los dos.',
      'Sometimes two circles appear at once. You have to tap both.',
    ),
  },
  decoys: {
    name: tr('Señuelos', 'Decoys'),
    desc: tr(
      'Los círculos rojos son trampas: no los toques.',
      'Red circles are traps: do not touch them.',
    ),
  },
  timed: {
    name: tr('Contrarreloj', 'Time attack'),
    desc: tr(
      '60 segundos. Fallar no termina la partida, pero corta la racha. Cada 20 aciertos seguidos, cada círculo vale un punto más.',
      '60 seconds. A miss does not end the run, but it breaks your streak. Every 20 hits in a row, each circle is worth one more point.',
    ),
  },
  mix: {
    name: tr('Todo junto', 'Everything'),
    desc: tr(
      'Meteoritos, cometa y señuelos a la vez.',
      'Meteors, comet and decoys at once.',
    ),
  },
};

const END_TEXT: Record<EndReason, string> = {
  miss: tr('Se te escapó un círculo', 'A circle got away'),
  decoy: tr('Tocaste un señuelo', 'You touched a decoy'),
  meteor: tr('Un meteorito llegó al planeta', 'A meteor hit the planet'),
  time: tr('Se acabó el tiempo', 'Time is up'),
};

export function dayLabel(day: string) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

type Phase = 'intro' | 'play' | 'over';
interface Result {
  points: number;
  hits: number;
  reason: EndReason;
  best: boolean;
  record: number;
}

function Squares({ points }: { points: number }) {
  const era = eraOfPoints(points);
  return (
    <span className="squares" aria-hidden="true">
      {ERAS.map((e, i) => (
        <i key={e.from} className={points > 0 && i <= era ? 'on era' + i : ''} />
      ))}
    </span>
  );
}

function verdict(mine: number, rival: number) {
  if (mine === rival) return tr('Empate', 'Tie');
  return (mine > rival ? tr('Ganaste por ', 'You won by ') : tr('Perdiste por ', 'You lost by ')) +
    Math.abs(mine - rival);
}

function Scoreboard({ mine, rival, name, rivalName }: {
  mine?: number;
  rival: number;
  name?: string;
  rivalName?: string;
}) {
  return (
    <div className="duel" data-testid="challenge-duel">
      <div>
        <bdi>{name || tr('Tú', 'You')}</bdi>
        <strong data-testid="challenge-points">{mine ?? '–'}</strong>
      </div>
      <span>VS</span>
      <div>
        <bdi>{rivalName || tr('Rival', 'Opponent')}</bdi>
        <strong data-testid="challenge-rival">{rival}</strong>
      </div>
    </div>
  );
}

type Props = {
  link: ChallengeLink | null;
  sound: boolean;
  toggleSound: () => void;
  exit: (gift: boolean) => void;
};

export const Challenge = memo(function Challenge({ link, sound, toggleSound, exit }: Props) {
  const today = useMemo(() => dayKey(), []);
  const [records, setRecords] = useState(() => loadRecords(today));
  const [alias, setAlias] = useState(loadAlias);
  /** null means free practice. */
  const [day, setDay] = useState<string | null>(link?.day ?? today);
  const [phase, setPhase] = useState<Phase>('intro');
  const [result, setResult] = useState<Result | null>(null);
  const [notice, setNotice] = useState('');
  const [manualCopy, setManualCopy] = useState(false);
  const [revision, setRevision] = useState(0);
  const run = useRef<Run | null>(null);
  const start = useRef(0);
  const field = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const fx = useRef<ReturnType<typeof createImpacts>>(null);
  const rule = ruleForDay(day ?? today);
  const text = RULE_TEXT[rule];
  const challenger = link && link.day === day ? link.points : null;
  const previous = challenger !== null ? link?.previous : undefined;
  const rivalName = challenger !== null ? link?.name : undefined;
  const name = day ? playerAlias(alias) : '';
  const invalidAlias = !!day && !!alias.trim() && !name;
  const record = day ? (records.days[day]?.best ?? 0) : records.practiceBest;
  const streak = useMemo(() => currentStreak(records, today), [records, today]);
  const giftReady = records.giftDay !== today && !!records.days[today];

  useEffect(() => {
    const impacts = createImpacts(overlay.current!);
    fx.current = impacts;
    return impacts.dispose;
  }, []);

  const toClient = useCallback((x: number, y: number) => {
    const r = field.current!.getBoundingClientRect();
    return { x: r.x + (x / 100) * r.width, y: r.y + (y / 100) * r.height };
  }, []);

  const finish = useCallback(
    (reason: EndReason) => {
      const current = run.current!;
      const rec = { ...records, days: { ...records.days } };
      const best = recordResult(rec, day, current.points, today);
      saveRecords(rec);
      setRecords(rec);
      setResult({
        points: current.points,
        hits: current.hits,
        reason,
        best,
        // A shared day may predate the 60 most recent records.
        record: day ? (rec.days[day]?.best ?? current.points) : rec.practiceBest,
      });
      setPhase('over');
      if (current.points >= GOAL_POINTS) audio.playPrestigeFanfare();
      else audio.playMeteorHit();
      audio.vibrate(reason === 'time' ? [20, 40, 20] : [40, 50, 40]);
      track('reto-fin', { regla: rule, modo: day ? 'diario' : 'practica', puntos: current.points });
    },
    [records, day, today, rule],
  );

  const handle = useCallback(
    (events: RunEvent[]) => {
      for (const ev of events) {
        if (ev.type === 'hit') {
          const p = toClient(ev.x, ev.y);
          fx.current?.hit({ ...p, amount: ev.value, bonus: ev.doubled ? 2 : 1 });
          audio.playPrecision(ev.doubled ? 15 : 10, p.x, innerWidth);
          audio.vibrate(12);
          if (ev.eraUp) {
            audio.playEraUp();
            audio.vibrate([30, 55, 30]);
          }
        } else if (ev.type === 'miss') {
          if (RULES[rule].timeLimitMs) audio.playDenied();
        } else if (ev.type === 'meteor') {
          const p = toClient(ev.x, ev.y);
          fx.current?.hit({ ...p, amount: 0, boosted: true });
          audio.playMeteorIntercept(p.x, innerWidth);
          audio.vibrate([15, 30, 15]);
        } else if (ev.type === 'comet') {
          audio.playCometCatch();
          audio.vibrate([15, 30, 15]);
        } else if (ev.type === 'over') {
          finish(ev.reason);
        }
      }
    },
    [toClient, finish, rule],
  );

  const play = useCallback(() => {
    if (invalidAlias) return;
    if (day) {
      setAlias(name);
      saveAlias(name);
    }
    run.current = createRun(rule, day ? daySeed(day) : (Math.random() * 2 ** 32) >>> 0);
    start.current = performance.now();
    setResult(null);
    setNotice('');
    setManualCopy(false);
    setPhase('play');
    audio.playWarpWhoosh(0.5);
    track('reto-inicio', { regla: rule, modo: day ? 'diario' : 'practica' });
  }, [rule, day, name, invalidAlias]);

  // Input and timers share the same monotonic clock. A tap reschedules the
  // next deadline immediately, even when it removes just one of two circles.
  useEffect(() => {
    if (phase !== 'play' || !run.current || run.current.over) return;
    const current = run.current;
    const due = start.current + nextRunUpdate(current);
    const timer = window.setTimeout(() => {
      handle(stepRun(current, performance.now() - start.current));
      setRevision((n) => n + 1);
    }, Math.max(0, Math.ceil(due - performance.now())));
    return () => clearTimeout(timer);
  }, [phase, handle, revision]);

  const tapThing = (id: number) => (e: React.PointerEvent) => {
    if (e.button !== 0 || !run.current || run.current.over) return;
    e.preventDefault();
    handle(hitRun(run.current, id, performance.now() - start.current));
    setRevision((n) => n + 1);
  };

  const leave = useCallback(
    (withGift: boolean) => {
      if (withGift && giftReady) {
        const rec = { ...records, giftDay: today };
        saveRecords(rec);
        setRecords(rec);
        exit(true);
      } else exit(false);
    },
    [giftReady, records, today, exit],
  );

  const shareUrl = day && result
    ? challengeUrl(location.href, day, result.points, challenger, { name, rivalName })
    : '';
  async function doShare(linkOnly = false) {
    if (!result || !day) return;
    setNotice('');
    setManualCopy(false);
    const outcome = linkOnly
      ? await copyText(shareUrl)
      : await share({
          points: result.points,
          rival: challenger,
          name,
          rivalName,
          title: tr('Reto del día', 'Daily challenge'),
          subtitle: dayLabel(day) + ' · ' + text.name,
          url: shareUrl,
        });
    if (outcome === 'copied') {
      setNotice(linkOnly
        ? tr('Enlace copiado.', 'Link copied.')
        : challenger !== null
          ? tr('Respuesta copiada. Pégala en el chat de quien te retó.', 'Reply copied. Paste it in your challenger’s chat.')
          : tr('Copiado. Pégalo donde quieras.', 'Copied. Paste it anywhere.'));
    }
    if (outcome === 'failed') {
      setManualCopy(true);
      setNotice(tr('Copia este enlace para compartir el resultado.', 'Copy this link to share the result.'));
    }
    if (outcome === 'shared' || outcome === 'copied') track('reto-compartir', { regla: rule });
  }

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'Escape' && phase !== 'play') leave(false);
      if ((e.code === 'Space' || e.code === 'Enter') && phase !== 'play') {
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        play();
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [phase, play, leave]);

  const current = run.current;
  const points = phase === 'intro' ? (previous ?? 0) : (current?.points ?? 0);
  const t = current?.t ?? 0;
  const timeLimit = RULES[rule].timeLimitMs;
  const playing = phase === 'play' && current;

  return (
    <main className="reto" data-testid="challenge">
      <header>
        <button className="back" onClick={() => leave(false)} data-testid="challenge-back">
          <ChevronLeft />
          {tr('Campaña', 'Campaign')}
        </button>
        <h1>
          <Target />
          {day ? tr('Reto del día', 'Daily challenge') : tr('Práctica', 'Practice')}
        </h1>
        <div className="tools">
          <button
            title={sound ? tr('Silenciar', 'Mute') : tr('Activar sonido', 'Sound on')}
            aria-label={sound ? tr('Silenciar', 'Mute') : tr('Activar sonido', 'Sound on')}
            onClick={toggleSound}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
        </div>
      </header>
      <div className="counter reto-hud">
        {challenger !== null ? (
          <Scoreboard
            mine={phase === 'intro' ? previous : points}
            name={phase === 'intro' && previous !== undefined ? link?.previousName : name}
            rival={challenger}
            rivalName={rivalName}
          />
        ) : (
          <>
            <div className="eyebrow">{ERAS[eraOfPoints(points)].name}</div>
            <div className="total">
              <strong data-testid="challenge-points">{points}</strong>
            </div>
          </>
        )}
        <div className="rates">
          {playing && timeLimit ? (
            <span>
              {Math.max(0, Math.ceil((timeLimit - t) / 1000))} s ·{' '}
              {tr('racha', 'streak')} {current.streak}
            </span>
          ) : playing && current.doubleLeft ? (
            <span className="doubled">
              ×2 · {current.doubleLeft}
            </span>
          ) : challenger !== null ? (
            <span>
              {phase === 'intro'
                ? previous === undefined
                  ? tr('Reto recibido', 'Challenge received')
                  : tr('Respuesta a tu reto', 'Challenge reply')
                : ERAS[eraOfPoints(points)].name}
            </span>
          ) : (
            <span>
              {text.name}
              {record > 0 && ' · ' + tr('récord', 'best') + ' ' + record}
            </span>
          )}
        </div>
      </div>
      <div className="scene sky reto-scene">
        <div className="globe">
          <Mars pct={pctOfPoints(points)} mirrors={0} paused={false} />
        </div>
        <canvas className="impacts" ref={overlay} />
        <div className="target-area reto-field" ref={field}>
          {playing && t < START_DELAY_MS && <b className="go">{tr('¡Ya!', 'Go!')}</b>}
          {playing &&
            current.spots.map((s) => (
              <button
                key={s.id}
                className={'focus-target reto-spot ' + s.kind}
                data-testid={'reto-' + s.kind}
                aria-label={s.kind === 'decoy' ? tr('Señuelo, no tocar', 'Decoy, do not touch') : tr('Círculo', 'Circle')}
                style={{ left: s.x + '%', top: s.y + '%', '--s': s.size } as React.CSSProperties}
                onPointerDown={tapThing(s.id)}
              >
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="32" cy="32" r="29" pathLength="100" style={{ animationDuration: s.until - s.born + 'ms' }} />
                </svg>
              </button>
            ))}
          {playing &&
            current.meteors.map((m) => {
              // The element mounts when the meteor spawns, so its CSS flight matches the simulation.
              const from = { x: 50 + Math.cos(m.angle) * METEOR_FROM, y: 50 + Math.sin(m.angle) * METEOR_FROM };
              const to = { x: 50 + Math.cos(m.angle) * METEOR_TO, y: 50 + Math.sin(m.angle) * METEOR_TO };
              return (
                <button
                  key={m.id}
                  className="reto-meteor meteor"
                  data-testid="reto-meteor"
                  aria-label={tr('Destruir meteorito', 'Destroy meteor')}
                  style={
                    {
                      '--fx': from.x + '%',
                      '--fy': from.y + '%',
                      '--tx': to.x + '%',
                      '--ty': to.y + '%',
                      '--r': m.angle + 'rad',
                      animationDuration: m.until - m.born + 'ms',
                    } as React.CSSProperties
                  }
                  onPointerDown={tapThing(m.id)}
                />
              );
            })}
          {playing && current.comet && (
            <button
              key={current.comet.id}
              className="reto-comet"
              data-testid="reto-comet"
              aria-label={tr('Atrapar cometa', 'Catch comet')}
              style={{ top: current.comet.y + '%', animationDuration: COMET_MS + 'ms' }}
              onPointerDown={tapThing(current.comet.id)}
            >
              <b>×2</b>
            </button>
          )}
        </div>
      </div>

      {phase === 'intro' && (
        <section className="reto-card" data-testid="challenge-intro">
          <div className="eyebrow">
            {day
              ? (day === today ? tr('Hoy', 'Today') : tr('Reto del', 'Challenge of')) + ' · ' + dayLabel(day)
              : tr('Práctica libre · no cuenta para el reto', 'Free practice · does not count')}
          </div>
          <h2>{text.name}</h2>
          <p>{text.desc}</p>
          {challenger !== null && (
            <p className="challenger">
              {previous === undefined || previous > challenger ? <Trophy /> : <Target />}
              {previous !== undefined
                ? verdict(previous, challenger)
                : (rivalName ? rivalName + tr(' te retó con ', ' challenged you with ')
                  : tr('Te retaron con ', 'You were challenged with ')) + challenger +
                  (challenger === 1 ? tr(' punto.', ' point.') : tr(' puntos.', ' points.'))}
            </p>
          )}
          <div className="reto-stats">
            <span>
              {tr('Tu récord', 'Your best')} <b>{record}</b>
            </span>
            <span>
              {tr('Racha', 'Streak')} <b>{streak}</b> {streak === 1 ? tr('día', 'day') : tr('días', 'days')}
            </span>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); play(); }}>
            {day && (
              <label className="reto-alias">
                <span>{tr('Tu alias', 'Your name')}</span>
                <input
                  data-testid="challenge-name"
                  aria-invalid={invalidAlias}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="go"
                  maxLength={ALIAS_LIMIT}
                  placeholder={tr('Opcional', 'Optional')}
                  value={alias}
                  onChange={(e) => setAlias(e.currentTarget.value)}
                />
                <small>{invalidAlias
                  ? tr('Empieza con una letra o número. Usa letras, números y espacios.', 'Start with a letter or number. Use letters, numbers and spaces.')
                  : tr('Aparecerá en el enlace que compartas.', 'Shown in the link you share.')}</small>
              </label>
            )}
            <button className="primary" data-testid="challenge-play" disabled={invalidAlias}>
              {previous !== undefined ? tr('Jugar la revancha', 'Play rematch')
                : day ? tr('Jugar el reto', 'Play the challenge') : tr('Practicar', 'Practice')}
            </button>
          </form>
          <button className="skip" onClick={() => setDay(day ? null : (link?.day ?? today))}>
            {day ? tr('Práctica libre', 'Free practice') : tr('Volver al reto', 'Back to challenge')}
          </button>
        </section>
      )}

      {phase === 'over' && result && (
        <section className="reto-card" data-testid="challenge-result">
          <div className="eyebrow">{END_TEXT[result.reason]}</div>
          {challenger !== null ? (
            <div className="duel-result">
              <h2>{verdict(result.points, challenger)}</h2>
              <div className="duel-comparison">
                <span><bdi>{name || tr('Tú', 'You')}</bdi> <b data-testid="challenge-score">{result.points}</b></span>
                <span><bdi>{rivalName || tr('Rival', 'Opponent')}</bdi> <b>{challenger}</b></span>
              </div>
            </div>
          ) : (
            <div className="reto-score">
              <strong data-testid="challenge-score">{result.points}</strong>
              <span>
                {ERAS[eraOfPoints(result.points)].name}
                <Squares points={result.points} />
              </span>
            </div>
          )}
          <p className="reto-line">
            {result.points >= GOAL_POINTS
              ? tr('¡Llegaste al azul!', 'You made it to blue!')
              : result.best
                ? tr('¡Nuevo récord!', 'New best!')
                : tr('Récord: ', 'Best: ') + result.record}
          </p>
          {challenger !== null ? (
            <button className="primary" data-testid="challenge-share" onClick={() => doShare()}>
              <Share2 />
              {tr('Devolver puntuación', 'Send score back')}
            </button>
          ) : (
            <button className="primary" data-testid="challenge-again" onClick={play}>
              {tr('Otra vez', 'Again')}
            </button>
          )}
          <div className="buttons reto-actions">
            {challenger !== null ? (
              <button data-testid="challenge-again" onClick={play}>
                {tr('Otra vez', 'Again')}
              </button>
            ) : day && (
              <button data-testid="challenge-share" onClick={() => doShare()}>
                <Share2 />
                {tr('Compartir', 'Share')}
              </button>
            )}
            <button data-testid="challenge-campaign" onClick={() => leave(true)}>
              {giftReady ? <Gift /> : <ChevronLeft />}
              {giftReady ? tr('Cometa ×7 de regalo', 'Free ×7 comet') : tr('Seguir terraformando', 'Keep terraforming')}
            </button>
          </div>
          {day && typeof navigator.share === 'function' && (
            <button className="copy-link" data-testid="challenge-copy" onClick={() => doShare(true)}>
              <Link2 />
              {tr('Copiar enlace', 'Copy link')}
            </button>
          )}
          {notice && (
            <p className="reto-notice" role="status">
              {notice}
            </p>
          )}
          {manualCopy && (
            <input
              className="manual-link"
              aria-label={tr('Enlace del reto', 'Challenge link')}
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
        </section>
      )}
    </main>
  );
});

import { BOOST_MULTIPLIER, TARGET_DURATION_MS } from '../game/data';
import { memo, forwardRef, lazy, Suspense, useEffect, useImperativeHandle, useRef } from 'react';
import { PackageOpen, Wrench } from 'lucide-react';
import type { Effects, useGame } from '../game/useGame';
import { baseTerrain, eraIndex } from '../game/engine';
import { mountPlanet } from './planet';
import { createImpacts } from './impacts';
import { tr } from '../i18n';

const Base = lazy(() => import('./BaseCanvas').then((module) => ({ default: module.BaseCanvas })));

export function Mars({ pct, mirrors, paused }: { pct: number; mirrors: number; paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const planet = useRef<ReturnType<typeof mountPlanet>>(undefined);
  useEffect(() => {
    planet.current = mountPlanet(canvas.current!);
    return () => planet.current?.dispose();
  }, []);
  useEffect(() => planet.current?.update(pct, paused), [pct, paused]);
  return (
    <>
      <div className="orbits" aria-hidden="true">
        <i className="path secondary">
          <i />
        </i>
        <i className="path main">
          <i />
          <i />
        </i>
        <i className="moon" />
        <i className="glint" />
        <i className="craft">
          <i />
        </i>
        {Array.from({ length: Math.min(4, mirrors) }, (_, i) => (
          <i key={i} className="mirror" style={{ animationDelay: i * -13 - 4 + 's' }} />
        ))}
      </div>
      <div className={'surface era' + eraIndex(pct)}>
        <canvas className="planet" ref={canvas} data-testid="space-canvas" />
      </div>
      <i className="sunrise" />
    </>
  );
}

type Game = ReturnType<typeof useGame>;
type Props = Pick<Game, 'tap' | 'interact'> &
  Pick<Game['ui'], 'view' | 'pct' | 'encounter' | 'target'> & {
    boosted: boolean;
    paused: boolean;
    counts: number[];
  };
export const SpaceCanvas = memo(
  forwardRef<Effects, Props>(function SpaceCanvas(
    { view, counts, pct, boosted, paused, encounter: ev, target, tap, interact },
    ref,
  ) {
    const overlay = useRef<HTMLCanvasElement>(null);
    const globe = useRef<HTMLDivElement>(null);
    const pulse = useRef(0);
    const recoil = useRef<Animation | null>(null);
    const fx = useRef<ReturnType<typeof createImpacts>>(null);
    const reduce = useRef<MediaQueryList>(null);
    const base = view === 'base';
    useEffect(() => {
      reduce.current = matchMedia('(prefers-reduced-motion: reduce)');
      const impacts = createImpacts(overlay.current!);
      fx.current = impacts;
      return impacts.dispose;
    }, []);
    useImperativeHandle(
      ref,
      () => ({
        hit(shot) {
          fx.current?.hit(shot);
          if (!shot.auto) {
            pulse.current++;
            if (globe.current && !reduce.current?.matches) {
              recoil.current?.cancel();
              recoil.current = globe.current.animate(
                [
                  { scale: '1' },
                  { scale: (shot.bonus ?? 1) > 1 ? '.96' : '.982', offset: 0.28 },
                  { scale: '1.008' },
                  { scale: '1' },
                ],
                { duration: 190 },
              );
            }
          }
        },
        pulse() {
          pulse.current++;
          if (!reduce.current?.matches) {
            globe.current?.animate([{ filter: 'brightness(1.2)' }, { filter: 'brightness(1)' }], {
              duration: 460,
            });
          }
        },
      }),
      [],
    );

    return (
      <div className={'scene ' + (base ? 'ground' : 'sky') + (boosted ? ' boosted' : '')}>
        <button
          className="fire"
          aria-label={base ? tr('Toca la base', 'Tap the base') : tr('Toca Marte', 'Tap Mars')}
          onPointerDown={(e) => {
            if (e.button === 0) {
              e.preventDefault();
              (document.activeElement as HTMLElement)?.blur();
              tap(e.clientX, e.clientY);
            }
          }}
          onClick={(e) => {
            if (!e.detail) tap();
          }}
        />
        {base ? (
          <Suspense>
            <Base terrain={baseTerrain(pct)} paused={paused} counts={counts} pulse={pulse} />
          </Suspense>
        ) : (
          <div className="globe" ref={globe}>
            <Mars paused={paused} pct={pct} mirrors={counts[1]} />
          </div>
        )}
        <canvas className="impacts" ref={overlay} />
        {target && (
          <div className="target-area">
            <button
              key={target.id}
              className={'focus-target' + (target.held ? ' held' : '')}
              style={{ left: 50 + target.side * 27 + '%', top: target.top + '%' }}
              aria-label={tr('Disparo de precisión ×', 'Precision shot ×') + target.bonus}
              onClick={(e) => {
                const bounds = e.currentTarget.getBoundingClientRect();
                tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, target.id);
              }}
            >
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r="29"
                  pathLength="100"
                  style={{ animationDuration: TARGET_DURATION_MS + 'ms' }}
                />
              </svg>
              ×{target.bonus}
            </button>
          </div>
        )}
        {ev && (
          <button
            key={ev.until}
            className={'encounter ' + ev.kind + (ev.held ? ' held' : '')}
            data-side={ev.x < 50 ? 'left' : 'right'}
            data-testid={'event-' + ev.kind}
            aria-label={ev.kind === 'comet' ? tr('Atrapar cometa dorado', 'Catch the golden comet') : undefined}
            style={{
              left: ev.x + '%',
              animationDuration: ev.duration + 'ms',
              // Keep the tutorial timer full while the event waits for a tap.
              animationDelay: ev.held && ev.kind === 'comet' ? -ev.duration * 0.3 + 'ms' : undefined,
            }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              interact(r.x + r.width / 2, r.y + r.height / 2);
            }}
          >
            {ev.kind === 'comet' ? (
              <b>×{BOOST_MULTIPLIER}</b>
            ) : ev.kind === 'meteor' ? (
              <span>
                {tr('Interceptar', 'Intercept')}
                <i style={{ animationDuration: ev.duration + 'ms' }} />
              </span>
            ) : (
              <>
                {ev.kind === 'pod' ? (
                  <>
                    <PackageOpen />
                    {tr('Recoger', 'Collect')}
                  </>
                ) : (
                  <>
                    <Wrench />
                    {tr('Reparar', 'Repair')}
                  </>
                )}
                <i style={{ animationDuration: ev.duration + 'ms' }} />
              </>
            )}
          </button>
        )}
      </div>
    );
  }),
);

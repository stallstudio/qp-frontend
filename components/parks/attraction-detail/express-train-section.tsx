"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { MinuteUnit } from "@/components/ui/minute-unit";
import {
  formatTrainMinutes,
  locate,
  LOOP_LENGTH,
  LOOP_PATH,
  nextTrains,
  pointAt,
  sinceStation,
  STAGE,
  STATION_DISTANCES,
  stationNear,
  trainsInService,
  wrap,
  type DockedTrains,
} from "@/lib/express-train";
import { cn } from "@/lib/utils";
import type {
  ExpressTrain,
  ExpressTrainLive,
  TrainStation,
} from "@/types/expressTrain";

// Les couleurs des trains, dans les teintes que le site emploie déjà : le point
// « Fermé », l'étoile des favoris, le créneau d'une file virtuelle. Classes
// écrites en entier : Tailwind ne voit pas un nom composé.
const TRAIN_TONE: Record<
  ExpressTrain["color"],
  { fill: string; stroke: string; dot: string }
> = {
  red: { fill: "fill-red-400", stroke: "stroke-red-400", dot: "bg-red-400" },
  yellow: {
    fill: "fill-amber-400",
    stroke: "stroke-amber-400",
    dot: "bg-amber-400",
  },
  blue: { fill: "fill-sky-400", stroke: "stroke-sky-400", dot: "bg-sky-400" },
};

const STATIONS = Object.keys(STATION_DISTANCES) as TrainStation[];

// Le coin de chaque étiquette, dans le repère du dessin, du côté laissé libre
// par la voie et par les wagons, plus larges qu'elle. L'Espagne et la Grèce sont
// écartées en hauteur : en allemand, sur 320 px, leurs textes se touchaient.
const LABELS: Record<TrainStation, { x: number; y: number; className: string }> =
  {
    alexanderplatz: { x: 0, y: 121, className: "items-start" },
    greece: { x: 146, y: 165, className: "items-start" },
    spain: { x: 266, y: 118, className: "-translate-x-1/2 items-center" },
    hotels: {
      x: 320,
      y: 45,
      className: "-translate-x-full -translate-y-full items-end",
    },
  };

// Une flèche tous les huitièmes de boucle : assez pour lire le sens, pas assez
// pour se confondre avec les trains. Aucune sous une gare.
const ARROWS = Array.from(
  { length: 8 },
  (_, i) => ((i + 0.5) * LOOP_LENGTH) / 8,
)
  .filter((distance) =>
    STATIONS.every((station) => {
      const gap = wrap(distance - STATION_DISTANCES[station]);
      return Math.min(gap, LOOP_LENGTH - gap) > 18;
    }),
  )
  .map(pointAt);

// Le vrai train, vu de dessus : blanc, un filet et un bout de nez de sa couleur,
// une rangée de vitres, un grand pare-brise. Articulé comme un tram : des
// voitures RIGIDES, et entre elles un soufflet qui prend le virage.
//
// ⚠️ **L'angle entre deux voitures est borné**, comme sur le vrai : la voie fait
// un « S » serré à la gare Espagne, et un train qui le suivait à la lettre s'y
// dessinait plié en deux. La voiture du milieu en dernier, elle recouvre les
// soufflets.
const CARS = ["tail", "nose", "middle"] as const;
/** Rang dans le train : devant ou derrière la voiture du milieu. */
const CAR_SIDE = { tail: -1, nose: 1, middle: 0 } as const;
const CAR_SPACING = 10.4;
/** Demi-écart des essieux, qui donnent son cap à une voiture. */
const AXLE = 4;
const MAX_BEND = (26 * Math.PI) / 180;

/** Le cap d'une voiture centrée à `distance`, en radians. */
function headingAt(distance: number) {
  const back = pointAt(distance - AXLE);
  const front = pointAt(distance + AXLE);
  return Math.atan2(front.y - back.y, front.x - back.x);
}

/** Où dessiner chaque voiture d'un train dont le milieu est à `distance`. */
function placeCar(car: (typeof CARS)[number], distance: number) {
  const side = CAR_SIDE[car];
  const { x, y } = pointAt(distance);
  const middle = headingAt(distance);
  const turn = headingAt(distance + side * CAR_SPACING) - middle;
  const bend = Math.atan2(Math.sin(turn), Math.cos(turn));
  const angle = middle + Math.max(-MAX_BEND, Math.min(MAX_BEND, bend));
  // De centre à centre en passant par le soufflet.
  const half = (side * CAR_SPACING) / 2;
  const left = x + half * (Math.cos(middle) + Math.cos(angle));
  const top = y + half * (Math.sin(middle) + Math.sin(angle));
  return `translate(${left.toFixed(2)} ${top.toFixed(2)}) rotate(${((angle * 180) / Math.PI).toFixed(1)})`;
}

const CAR_SHAPES: Record<
  (typeof CARS)[number],
  { body: string; roof: string; windows: [x: number, width: number][] }
> = {
  tail: {
    body: "M4.2 -5H-1.2C-3.8 -5 -5.2 -3 -5.2 0C-5.2 3 -3.8 5 -1.2 5H4.2Z",
    roof: "M4.2 -4.2H-1.2C-3.2 -4.2 -4.4 -2.5 -4.4 0C-4.4 2.5 -3.2 4.2 -1.2 4.2H4.2Z",
    windows: [[-1.6, 2.2], [1.2, 2.2]],
  },
  middle: {
    body: "M-4.2 -5H4.2V5H-4.2Z",
    roof: "M-4.2 -4.2H4.2V4.2H-4.2Z",
    windows: [[-3.4, 3], [0.4, 3]],
  },
  nose: {
    body: "M-4.2 -5H0.6C4.8 -5 7.8 -3.1 7.8 0C7.8 3.1 4.8 5 0.6 5H-4.2Z",
    roof: "M-4.2 -4.2H0.6C2.6 -4.2 4.1 -3.7 5 -2.8V2.8C4.1 3.7 2.6 4.2 0.6 4.2H-4.2Z",
    windows: [[-3.4, 3]],
  },
};

function TrainShape({ color }: { color: ExpressTrain["color"] }) {
  return CARS.map((car) => {
    const { body, roof, windows } = CAR_SHAPES[car];
    return (
      <g key={car}>
        {/* Un liseré détache le train de la voie, sauf côté soufflet. */}
        {car === "middle" ? (
          <path
            d="M-4.2 -6.2H4.2V-5H-4.2ZM-4.2 5H4.2V6.2H-4.2Z"
            className="fill-background"
          />
        ) : (
          <>
            <path
              d={body}
              strokeWidth={2.4}
              strokeLinejoin="round"
              clipPath={`url(#ep-express-${car})`}
              className="fill-none stroke-background"
            />
            <circle
              cx={(-CAR_SIDE[car] * CAR_SPACING) / 2}
              r={4}
              className="fill-neutral-600"
            />
          </>
        )}
        <path d={body} className={TRAIN_TONE[color].fill} />
        <path d={roof} className="fill-white" />
        {windows.map(([x, width]) => (
          <g key={x} className="fill-neutral-700">
            <rect x={x} y={-3.7} width={width} height={1.2} />
            <rect x={x} y={2.5} width={width} height={1.2} />
          </g>
        ))}
        {car === "nose" && (
          <path
            d="M0.4 -3.7C3.7 -3.4 5.7 -2 5.7 0C5.7 2 3.7 3.4 0.4 3.7C1.3 1.6 1.3 -1.6 0.4 -3.7Z"
            className="fill-neutral-700"
          />
        )}
      </g>
    );
  });
}

/**
 * Une position arrive toutes les 15 s par train, et il glisse jusqu'à elle en un
 * peu plus : il n'attend pas la suivante à l'arrêt. ⚠️ Pas selon le temps écoulé
 * depuis la précédente : au départ d'une gare, il traînait à quai.
 */
const GLIDE_MS = 17_000;

/**
 * À l'ouverture, une seule position est connue : le train part d'un peu avant et
 * la rejoint, au lieu d'attendre la suivante immobile. C'est un trajet à sa vitesse
 * ordinaire, 0,12 % du tour par seconde.
 */
const APPROACH = LOOP_LENGTH * 0.02;

/** Les lectures arrivent toutes les 5 s. Au-delà, l'onglet était caché. */
const RESUMED_AFTER_MS = 20_000;

type Glide = {
  /** La position reçue, pour reconnaître la suivante. */
  received: number;
  from: number;
  to: number;
  start: number;
};

const positionOf = ({ from, to, start }: Glide, at: number) =>
  from + (to - from) * Math.min(1, (at - start) / GLIDE_MS);

/**
 * Les trains de l'EP-Express en direct, à la place du graphique dans la fiche
 * d'une gare d'Europa-Park : la boucle, les quatre gares avec leur prochain
 * passage, et les trains qui avancent. Le tronçon qu'il reste au prochain train
 * jusqu'à la gare ouverte est à sa couleur, sauf quand un train y est à quai.
 *
 * ⚠️ **Les trains sont déplacés à la main** (`requestAnimationFrame` et
 * attributs SVG), pas par un état React : soixante rendus par seconde de toute
 * la section pour bouger trois trains.
 *
 * ⚠️ **« À quai » se décide sur le dessin**, pas sur la dernière position reçue :
 * le train y roule encore une quinzaine de secondes. Il remonte au popup, dont
 * le bandeau annonce alors le train suivant.
 */
export default function ExpressTrainSection({
  station,
  live,
  docked,
  onDockedChange,
}: {
  station: TrainStation;
  live: ExpressTrainLive | null;
  docked: DockedTrains;
  onDockedChange: (docked: DockedTrains) => void;
}) {
  const t = useTranslations("expressTrain");
  const reduceMotion = useReducedMotion();

  const trains = live ? trainsInService(live) : [];
  const located = trains.flatMap((train) => {
    const distance = locate(train.lat, train.lng);
    return distance === null ? [] : [{ ...train, distance }];
  });
  const colorOf = (trainId: number) =>
    live?.trains?.find(({ id }) => id === trainId)?.color;

  const upcoming = (at: TrainStation) =>
    live ? nextTrains(live, at, docked) : [];
  // Un train est à quai dans la gare ouverte : le bandeau le dit, il n'y a aucun
  // trajet à tracer, et les autres sont tous des trains suivants.
  const dockedHere = docked[station];
  const others = upcoming(station).filter((train) => train.trainId !== dockedHere);
  const next = dockedHere === undefined ? others[0] : undefined;
  const following = dockedHere === undefined ? others.slice(1) : others;
  const nextColor = next && colorOf(next.trainId);

  const glides = useRef(new Map<number, Glide>());
  const cars = useRef(new Map<number, SVGGElement>());
  const remaining = useRef<SVGPathElement>(null);
  const nextTrainId = next?.trainId ?? null;
  const reported = useRef("");

  // Une lecture : chaque train qui a bougé reçoit sa prochaine destination.
  const readAt = useRef(-Infinity);
  useEffect(() => {
    if (!live) return;
    const now = performance.now();
    // ⚠️ De retour d'un onglet caché, rien n'a été lu entre-temps : les trains
    // sont replacés comme à l'ouverture. Partis de leur ancienne place, ils
    // restaient dessinés dans une gare déjà quittée.
    const resumed = now - readAt.current > RESUMED_AFTER_MS;
    readAt.current = now;
    const seen = new Set<number>();
    for (const { id, distance } of located) {
      seen.add(id);
      const glide = resumed ? undefined : glides.current.get(id);
      if (glide?.received === distance) continue;
      const current = glide && positionOf(glide, now);
      const ahead = current === undefined ? 0 : wrap(distance - current);
      // Légèrement derrière : le GPS qui tremble à quai, le train ne recule
      // pas. Loin devant : un relevé manqué, il s'y replace.
      const behind = ahead > LOOP_LENGTH * 0.9;
      const far = !behind && ahead > LOOP_LENGTH * 0.3;
      if (!glide || current === undefined || far) {
        // Jamais d'avant la dernière gare : un train qui vient d'en repartir s'y
        // redessinait. À quai, il ne bouge pas.
        const approach = Math.min(APPROACH, sinceStation(distance));
        glides.current.set(id, {
          received: distance,
          from: distance - approach,
          to: distance,
          start: now,
        });
        continue;
      }
      glides.current.set(id, {
        received: distance,
        from: current,
        to: behind ? current : current + ahead,
        start: now,
      });
    }
    for (const id of glides.current.keys()) {
      if (!seen.has(id)) glides.current.delete(id);
    }
    // `located` se déduit de `live`, recalculé à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const now = performance.now();
      const stopped: DockedTrains = {};
      for (const [id, glide] of glides.current) {
        const group = cars.current.get(id);
        if (!group) continue;
        const head = reduceMotion ? glide.to : positionOf(glide, now);
        // Dans la gare, et sans nouvelle position au-delà. ⚠️ Pas « immobile » :
        // un train à quai avance encore de quelques mètres, et l'étiquette
        // alternait avec les minutes du suivant.
        const at = stationNear(head);
        if (at && at === stationNear(glide.to)) stopped[at] = id;
        // La position reçue est le MILIEU du train : à quai, sa voiture centrale
        // est sur le point d'arrêt.
        CARS.forEach((car, i) => {
          group.children[i]?.setAttribute("transform", placeCar(car, head));
        });
        group.style.visibility = "visible";
        if (id === nextTrainId && remaining.current) {
          const length = wrap(STATION_DISTANCES[station] - head);
          // Le train à quai a dépassé de peu le point d'arrêt : plus rien à
          // parcourir, et non un tour complet.
          const left = length > LOOP_LENGTH * 0.96 ? 0 : length;
          remaining.current.setAttribute(
            "stroke-dasharray",
            `${left} ${LOOP_LENGTH - left}`,
          );
          remaining.current.setAttribute("stroke-dashoffset", `${-wrap(head)}`);
        }
      }
      // Seulement quand un train arrive ou repart, pas à chaque image.
      const summary = JSON.stringify(stopped);
      if (summary !== reported.current) {
        reported.current = summary;
        onDockedChange(stopped);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [nextTrainId, station, reduceMotion, onDockedChange]);

  // Fiche refermée : la suivante ne part pas des trains à quai de celle-ci.
  useEffect(
    () => () => {
      reported.current = "";
      onDockedChange({});
    },
    [onDockedChange],
  );

  if (!live) {
    return (
      <div className="flex h-[230px] items-center justify-center">
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Aucun train annoncé (la nuit) n'est pas une source muette.
  const idle = live.arrivals?.length === 0;
  const message = idle
    ? t("idle")
    : !live.arrivals && !live.trains
      ? t("unavailable")
      : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-[15px] font-semibold">{t("title")}</h3>
        {following.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {t("following")}{" "}
            {following.map((train, i) => (
              <span
                key={train.trainId}
                className="whitespace-nowrap tabular-nums"
              >
                {i > 0 && " · "}
                <span className="font-semibold text-foreground">
                  {formatTrainMinutes(train)} <MinuteUnit />
                </span>
              </span>
            ))}
          </p>
        )}
      </div>

      <div className="relative rounded-3xl border bg-muted/40 px-2 py-2.5">
        <div
          className={cn("relative", message && "opacity-35")}
          style={{ aspectRatio: `${STAGE.width} / ${STAGE.height}` }}
        >
          <svg
            viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
            className="absolute inset-0 size-full overflow-visible"
            role="img"
            aria-label={t("mapLabel")}
          >
            <defs>
              <clipPath id="ep-express-tail">
                <rect x={-8} y={-8} width={11} height={16} />
              </clipPath>
              <clipPath id="ep-express-nose">
                <rect x={-3} y={-8} width={13} height={16} />
              </clipPath>
            </defs>
            <path d={LOOP_PATH} className="fill-foreground/[0.04]" />
            <path
              d={LOOP_PATH}
              fill="none"
              strokeWidth={6}
              strokeLinejoin="round"
              className="stroke-foreground/15"
            />
            {!message && nextColor && located.some(({ id }) => id === nextTrainId) && (
              <path
                ref={remaining}
                d={LOOP_PATH}
                pathLength={LOOP_LENGTH}
                fill="none"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeDasharray={`0 ${LOOP_LENGTH}`}
                className={TRAIN_TONE[nextColor].stroke}
              />
            )}
            {ARROWS.map(({ x, y, angle }) => (
              <path
                key={`${x}:${y}`}
                d="M-1.6 -2.4L1.6 0L-1.6 2.4"
                transform={`translate(${x} ${y}) rotate(${angle})`}
                fill="none"
                strokeWidth={1.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-foreground/50"
              />
            ))}

            {STATIONS.map((name) => {
              const { x, y } = pointAt(STATION_DISTANCES[name]);
              const selected = name === station;
              return (
                <g key={name} transform={`translate(${x} ${y})`}>
                  {selected && !message && (
                    <circle
                      r={9}
                      className="origin-center fill-primary/40 [transform-box:fill-box] motion-safe:animate-ping"
                    />
                  )}
                  <circle
                    r={selected ? 9 : 7}
                    strokeWidth={3}
                    className={
                      selected
                        ? "fill-primary stroke-background"
                        : "fill-background stroke-foreground/60"
                    }
                  />
                </g>
              );
            })}

            {!message &&
              located.map(({ id, color }) => (
                <g
                  key={id}
                  ref={(node) => {
                    if (node) cars.current.set(id, node);
                    else cars.current.delete(id);
                  }}
                  // Placé par la première image de l'animation.
                  style={{ visibility: "hidden" }}
                >
                  <TrainShape color={color} />
                </g>
              ))}
          </svg>

          {STATIONS.map((name) => {
            const { x, y, className } = LABELS[name];
            const [first] = upcoming(name);
            // Le train à quai passe avant celui qui arrive.
            const atPlatform = message ? undefined : docked[name];
            const shown = atPlatform ?? first?.trainId;
            const color = shown === undefined ? undefined : colorOf(shown);
            const selected = name === station;
            return (
              <div
                key={name}
                className={cn(
                  "absolute flex flex-col leading-tight whitespace-nowrap",
                  className,
                )}
                style={{
                  left: `${(x / STAGE.width) * 100}%`,
                  top: `${(y / STAGE.height) * 100}%`,
                }}
              >
                <span
                  className={cn(
                    "text-[11px]",
                    selected
                      ? "font-semibold text-primary"
                      : "font-medium text-muted-foreground",
                  )}
                >
                  {t(name)}
                </span>
                <span className="flex items-center gap-1.5 text-[15px] font-bold tabular-nums">
                  {color && (
                    <span
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        TRAIN_TONE[color].dot,
                      )}
                    />
                  )}
                  {atPlatform !== undefined ? (
                    <span className="text-[13px] leading-[1.45]">
                      {t("atPlatform")}
                    </span>
                  ) : first ? (
                    <span>
                      {formatTrainMinutes(first)}{" "}
                      <span className="text-xs font-semibold">
                        <MinuteUnit />
                      </span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">–</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {message && (
          <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm font-medium">
            <span className="rounded-full border bg-background px-4 py-2 shadow-sm">
              {message}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

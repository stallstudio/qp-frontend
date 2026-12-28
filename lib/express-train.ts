import type {
  ExpressTrainLive,
  TrainStation,
} from "@/types/expressTrain";

// L'EP-Express d'Europa-Park sur le schéma de la fiche d'une gare : la forme de
// la boucle, où un train s'y trouve, et le prochain passage à chaque gare.
//
// Aucune carte : le tracé vient des positions des trois trains, relevées sur un
// tour complet le 2026-12-28. Il se lit dans le SENS DE MARCHE (horaire), dont
// dépend tout le reste : flèches, avance des trains, tronçon restant.
const TRACK: readonly (readonly [lat: number, lng: number])[] = [
  [48.26902, 7.721815], // Alexanderplatz
  [48.269253, 7.722287],
  [48.269203, 7.722798],
  [48.269096, 7.72322],
  [48.26849, 7.723247],
  [48.2677, 7.723453],
  [48.267036, 7.723138],
  [48.266552, 7.7228],
  [48.266094, 7.722288],
  [48.2655, 7.721993],
  [48.265015, 7.722082],
  [48.263893, 7.722562],
  [48.263256, 7.722847],
  [48.262325, 7.722995],
  [48.261852, 7.723223],
  [48.261414, 7.72309],
  [48.260967, 7.722818],
  [48.26044, 7.722472], // Hôtels
  [48.260284, 7.722337],
  [48.26024, 7.721922],
  [48.260517, 7.72162],
  [48.26097, 7.721387],
  [48.26126, 7.721265],
  [48.26157, 7.721288],
  [48.26191, 7.721692], // Espagne
  [48.26213, 7.72184],
  [48.262733, 7.721628],
  [48.26322, 7.721333],
  [48.263523, 7.721283],
  [48.26427, 7.721372],
  [48.2648, 7.72128],
  [48.26541, 7.72071],
  [48.265923, 7.720275],
  [48.266426, 7.71998], // Grèce
  [48.266693, 7.719827],
  [48.26732, 7.719628],
  [48.267612, 7.719978],
  [48.267693, 7.720453],
  [48.26782, 7.721082],
  [48.268253, 7.721414],
  [48.26861, 7.721645],
];

/** Là où les trains s'arrêtent, et non l'entrée de la gare que donne le parc. */
const STATION_STOPS: Record<TrainStation, readonly [number, number]> = {
  alexanderplatz: [48.26902, 7.721815],
  hotels: [48.26044, 7.722472],
  spain: [48.26191, 7.721692],
  greece: [48.266426, 7.71998],
};

/** Le repère du dessin, étiré à la largeur de la fiche. */
export const STAGE = { width: 320, height: 205 } as const;

export type Point = { x: number; y: number };

const METERS_PER_LAT = 110_574;
const METERS_PER_LNG = 111_320 * Math.cos((48.2647 * Math.PI) / 180);
const SCALE = 0.262;
// La boucle fait 1 km sur 280 m : élargie de moitié, ses deux voies se
// distinguent à l'endroit où elles se resserrent.
const WIDEN = 1.5;

/**
 * La boucle COUCHÉE : le nord à gauche, l'est en haut. Debout, comme sur le plan
 * du parc, elle prendrait deux fois plus de hauteur que de largeur dans une
 * fiche de téléphone.
 */
function project([lat, lng]: readonly [number, number]): Point {
  return {
    x: 50 + (48.269253 - lat) * METERS_PER_LAT * SCALE,
    y: 49 + (7.723453 - lng) * METERS_PER_LNG * SCALE * WIDEN,
  };
}

/**
 * La boucle en points rapprochés (Catmull-Rom fermée). Le tracé, les trains et
 * le tronçon restant lisent tous cette même liste : un train ne peut pas rouler
 * à côté de sa voie.
 */
const SAMPLES: Point[] = (() => {
  const points = TRACK.map(project);
  const n = points.length;
  const steps = 8;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const blend = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (c - a) * t +
          (2 * a - 5 * b + 4 * c - d) * t * t +
          (3 * b - a - 3 * c + d) * t * t * t);
      out.push({
        x: blend(p0.x, p1.x, p2.x, p3.x),
        y: blend(p0.y, p1.y, p2.y, p3.y),
      });
    }
  }
  return out;
})();

/** Distance parcourue à chaque point, depuis Alexanderplatz. */
const DISTANCES: number[] = [];
export const LOOP_LENGTH = SAMPLES.reduce((total, point, i) => {
  DISTANCES.push(total);
  const next = SAMPLES[(i + 1) % SAMPLES.length];
  return total + Math.hypot(next.x - point.x, next.y - point.y);
}, 0);

export const LOOP_PATH = `M${SAMPLES.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join("L")}Z`;

/** Une distance ramenée dans la boucle, après un tour comme avant le départ. */
export const wrap = (distance: number) =>
  ((distance % LOOP_LENGTH) + LOOP_LENGTH) % LOOP_LENGTH;

/** Le point à `distance` du départ, et le cap de la voie (en degrés). */
export function pointAt(distance: number): Point & { angle: number } {
  const target = wrap(distance);
  let low = 0;
  let high = DISTANCES.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (DISTANCES[middle] <= target) low = middle;
    else high = middle - 1;
  }
  const from = SAMPLES[low];
  const to = SAMPLES[(low + 1) % SAMPLES.length];
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const part = (target - DISTANCES[low]) / length;
  return {
    x: from.x + (to.x - from.x) * part,
    y: from.y + (to.y - from.y) * part,
    angle: (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI,
  };
}

/** Au-delà (une soixantaine de mètres), le train n'est pas sur la boucle. */
const OFF_TRACK = 20;

/** Où se trouve une position GPS sur la boucle, ou `null` si elle en est loin. */
export function locate(lat: number, lng: number): number | null {
  const { x, y } = project([lat, lng]);
  let best = Infinity;
  let distance = 0;
  SAMPLES.forEach((from, i) => {
    const to = SAMPLES[(i + 1) % SAMPLES.length];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const squared = dx * dx + dy * dy || 1;
    const part = Math.min(
      1,
      Math.max(0, ((x - from.x) * dx + (y - from.y) * dy) / squared),
    );
    const gap = Math.hypot(x - from.x - dx * part, y - from.y - dy * part);
    if (gap < best) {
      best = gap;
      distance = DISTANCES[i] + Math.sqrt(squared) * part;
    }
  });
  return best <= OFF_TRACK ? wrap(distance) : null;
}

export const STATION_DISTANCES = Object.fromEntries(
  Object.entries(STATION_STOPS).map(([station, [lat, lng]]) => [
    station,
    locate(lat, lng) ?? 0,
  ]),
) as Record<TrainStation, number>;

/** À l'arrêt, un train est à moins de 15 m du point d'arrêt (relevé au GPS). */
const PLATFORM = 5;

/** La gare où se trouve un train à `distance`, ou `null` entre deux gares. */
export function stationNear(distance: number): TrainStation | null {
  for (const [station, stop] of Object.entries(STATION_DISTANCES)) {
    const gap = wrap(distance - stop);
    if (Math.min(gap, LOOP_LENGTH - gap) <= PLATFORM) {
      return station as TrainStation;
    }
  }
  return null;
}

/** La voie parcourue depuis la sortie de la dernière gare. 0 à quai. */
export function sinceStation(distance: number): number {
  if (stationNear(distance)) return 0;
  const gaps = Object.values(STATION_DISTANCES).map((stop) =>
    wrap(distance - stop),
  );
  return Math.min(...gaps) - PLATFORM;
}

/** Le train arrêté à chaque gare, tel que le schéma le montre. */
export type DockedTrains = Partial<Record<TrainStation, number>>;

export type NextTrain = {
  trainId: number;
  minutes: number;
  /** Déduites de la distance : l'annonce du parc ne tenait pas debout. */
  estimated: boolean;
};

/** Un tour, arrêts compris. */
const LAP_MINUTES = 17;

/**
 * Une annonce est-elle compatible avec la part de tour qu'il reste au train ?
 * Bornes larges, posées sur les annonces du 2026-12-28 : de 12 à 19 minutes
 * pour un tour, et jusqu'à 4 minutes d'arrêt dans une gare.
 */
const plausible = (minutes: number, lap: number) =>
  minutes >= lap * 9 - 1 && minutes <= lap * 20 + 4;

/**
 * Les trains à venir dans une gare, du plus proche au plus lointain. Celui qui y
 * est à quai, ou qui en repart, compte pour son prochain tour.
 *
 * ⚠️ **L'ordre vient du GPS, pas des annonces** : les trains ne peuvent pas se
 * doubler, et le parc se trompe parfois. Vu le 2026-12-28 à 16:06 : le rouge
 * annoncé aux Hôtels dans 5 minutes, avant le jaune, alors qu'il lui restait
 * 84 % du tour. Une annonce impossible est remplacée par une estimation — dont
 * le « 0 min » d'un train reparti, que le parc garde jusqu'à sa mise à jour.
 *
 * ⚠️ **L'âge de l'annonce est retranché** : le parc ne réécrit ses minutes que
 * toutes les trois minutes. Vérifié contre le GPS : « 4 min » écrit à 15:30,
 * train à quai à 15:34.
 */
export function nextTrains(
  { arrivals, trains, now }: ExpressTrainLive,
  station: TrainStation,
  docked: DockedTrains,
): NextTrain[] {
  if (!arrivals) return [];
  const upcoming = arrivals
    .filter((arrival) => arrival.station === station)
    .flatMap(({ trainId, minutes: written, updatedAt }) => {
      const minutes = written - (Date.parse(now) - Date.parse(updatedAt)) / 60_000;
      const train = trains?.find(({ id }) => id === trainId);
      const distance = train ? locate(train.lat, train.lng) : null;
      // Sans position, il ne reste que l'annonce. Dépassée d'une minute, elle
      // parle d'un train reparti.
      if (distance === null) {
        return minutes > -1
          ? [{ trainId, minutes, lap: minutes / LAP_MINUTES, estimated: false }]
          : [];
      }
      let lap = wrap(STATION_DISTANCES[station] - distance) / LOOP_LENGTH;
      if (docked[station] === trainId) lap = 1;
      else if (stationNear(distance) === station) lap = 0;
      const trusted = plausible(minutes, lap);
      return [
        {
          trainId,
          minutes: trusted ? minutes : lap * LAP_MINUTES,
          lap,
          estimated: !trusted,
        },
      ];
    })
    .sort((a, b) => a.lap - b.lap);

  // Un train n'arrive jamais avant celui qui le précède.
  let previous = 0;
  return upcoming.map(({ trainId, minutes, estimated }) => {
    previous = Math.max(previous, minutes);
    return { trainId, minutes: Math.round(previous), estimated };
  });
}

/** « 4 », « ~4 » estimé, ou « <1 » pour un train qui entre en gare. */
export const formatTrainMinutes = ({
  minutes,
  estimated,
}: Pick<NextTrain, "minutes" | "estimated">) =>
  minutes < 1 ? "<1" : `${estimated ? "~" : ""}${minutes}`;

/** Les trains en service : ceux que le parc annonce quelque part. */
export function trainsInService({ arrivals, trains }: ExpressTrainLive) {
  if (!trains) return [];
  if (!arrivals) return trains;
  const announced = new Set(arrivals.map(({ trainId }) => trainId));
  return trains.filter(({ id }) => announced.has(id));
}

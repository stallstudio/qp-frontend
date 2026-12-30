import { Group } from "./group";
import { OpeningHour } from "./openingHour";
import { ParkEventDto } from "./parkEvent";
import { ShowTime } from "./show";
import type { PoiHours } from "./poiHours";
import type { FastLanePasses } from "@/lib/poi-facts";
import type { PoiKind } from "@/lib/poi-kinds";
import { WaitTime } from "./waitTime";

export type CoverImage = {
  url: string;
  credit: string | null;
  // Aperçu flouté (`data:image/webp`), sur la page d'un parc seulement.
  blur?: string;
};

export type ParkWeather = {
  // Météo « live » (affichée sur le front) : valeur courante + condition.
  currentTemp: number | null;
  currentWeatherCode: number | null; // Code WMO courant (voir lib/weather-icon.ts)
  // Prévision quotidienne (conservée pour d'éventuelles stats, plus affichée).
  tempMin: number | null;
  tempMax: number | null;
  weatherCode: number | null; // Code WMO (voir lib/weather-icon.ts)
};

export type ParkLiveData = {
  identifier: string;
  name: string;
  timezone: string;
  cover: CoverImage[] | null;
  queueTypeLabels: Record<string, string> | null;
  /** Pass journée du coupe-file. Absent d'une API plus ancienne. */
  fastLanePasses?: FastLanePasses | null;
  openingHours: OpeningHour[];
  waitTimes: WaitTime[];
  shows: ShowTime[];
  /**
   * Spectacles d'un événement affiché qui n'ont AUCUNE séance aujourd'hui —
   * `schedules` vide. Rangés dans la carte de leur événement, sous la grille.
   * Vide hors événement. Voir `lib/event-pois.ts` de l'API Dispatch.
   */
  unscheduledShows: ShowTime[];
  /**
   * Attractions d'un événement affiché SANS temps d'attente vivant — `queues`
   * vide : des mazes que la source tague sans les mesurer, ou plus. Rangées dans
   * la carte de leur événement, sous la table. Voir `lib/event-pois.ts` de l'API Dispatch.
   */
  unlistedRides: WaitTime[];
  /**
   * Restaurants SANS état publié — `queues` vide —, rangés sous la liste
   * « Restaurants » du direct, ou dans la carte de leur événement. Vide sauf
   * quand la majorité des restaurants du parc publie sa carte. Voir
   * `lib/menu-pois.ts` de l'API Dispatch.
   */
  unlistedRestaurants: WaitTime[];
  /**
   * Heures d'ouverture du jour des POI (restaurants, boutiques, attractions…),
   * pour l'onglet « Horaires du jour ». Vide pour la quasi-totalité des parcs.
   */
  poiHours: PoiHours[];
  /**
   * Familles de POI dont le parc communique les temps d'attente — et donc les
   * seules sur lesquelles une alerte est proposée. Voir `lib/timed-kinds.ts` de l'API Dispatch.
   */
  timedKinds: PoiKind[];
  weather: ParkWeather | null;
  /**
   * Événements saisonniers du parc (Halloween, Noël). Tableau VIDE onze mois par
   * an — et dans ce cas le comportement de la page est strictement celui
   * d'avant leur introduction.
   */
  events: ParkEventDto[];
  /**
   * Horodatage de la DONNÉE : quand le worker a écrit ces temps d'attente.
   * Sert à dire « ces valeurs datent de… », jamais à prévoir la suite — c'est
   * `nextUpdateIn` qui porte cette question (voir `lib/collection-cycle.ts` de l'API Dispatch).
   */
  lastUpdate: string;
  /**
   * Secondes à attendre avant de redemander ces données, mesurées sur la
   * cadence RÉELLE du worker et étalées d'un jitter propre à chaque réponse.
   *
   * ⚠️ **Une durée, pas un instant** : l'horloge d'un téléphone peut être
   * décalée de plusieurs minutes, ce qui fausserait toute échéance absolue.
   * ⚠️ **Se périme vite** : recalculée à chaque réponse servie, elle n'est
   * jamais mise en cache avec le reste de l'objet.
   */
  nextUpdateIn: number;
  /**
   * Âge de la donnée en secondes, AU MOMENT OÙ LA RÉPONSE EST SERVIE.
   *
   * ⚠️ **Une durée et non un instant, pour la même raison que `nextUpdateIn`** :
   * l'horloge d'un téléphone peut être décalée de plusieurs minutes, et
   * `lastUpdate` seul donnerait alors un âge absurde. Le client part de cette
   * valeur et la fait vieillir avec sa propre horloge, qui est juste pour
   * mesurer un écoulement même si elle est fausse pour donner l'heure.
   *
   * ⚠️ C'est aussi ce qui évite une erreur d'hydratation : au premier rendu,
   * serveur et navigateur affichent tous deux exactement cette valeur.
   */
  dataAgeSeconds: number;
};

/**
 * L'identité d'un parc (`GET /v1/parks/{parc}` de l'API Dispatch) : ce que lisent
 * les métadonnées, le JSON-LD et le bandeau « parc masqué » des pages.
 */
export type ParkIdentity = {
  id: number;
  /** Clé interne, définitive : favoris, alertes et rappels la citent. */
  identifier: string;
  /** Adresse publique ACTUELLE (`/park/<slug>`), qui suit le nom du parc. */
  slug: string;
  name: string;
  timezone: string;
  city: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  cover: CoverImage[] | null;
  /** ISO 8601. */
  lastUpdatedAt: string | null;
  queueTypeLabels: Record<string, string> | null;
  currentTemp: number | null;
  currentWeatherCode: number | null;
  // Faux = parc masqué du site, rendu ici parce qu'un admin le prévisualise.
  // C'est ce qui permet à la page d'afficher son bandeau d'avertissement.
  display: boolean;
};

/** L'attraction d'un lien profond (`/park/{parc}/ride/{slug}`). */
export type RideIdentity = {
  id: number;
  name: string;
  thrillsId: string | null;
};

export type ParkListData = {
  parks: ParkList[];
  popularParks: string[];
};

export interface ParkList {
  identifier: string;
  /** Adresse publique actuelle, voir `lib/park-link.ts`. */
  slug: string;
  name: string;
  timezone: string;
  cover: CoverImage[];
  badge?: string;
  country: string;
  // Nom ANGLAIS du pays, résolu CÔTÉ SERVEUR par l'API Dispatch. Ne pas le
  // recalculer dans un composant client : `Intl.DisplayNames` s'appuie sur les
  // données ICU du runtime, et Node et les navigateurs n'embarquent pas le même
  // CLDR — pour `HK`, Node renvoie « Hong Kong SAR China », Chrome « Hong Kong »,
  // et React signale une erreur d'hydratation.
  //
  // ⚠️ **Ce n'est plus la clé du drapeau** (2026-09-03) : `getCountryFlagClass`
  // part désormais de `country`, le code ISO, parce que le nom anglais du CLDR
  // ne correspond pas toujours à la classe twemoji (« Türkiye » contre
  // `twa-flag-turkey`). Il ne sert plus que de repli d'AFFICHAGE quand
  // `countryLabel` est absent.
  countryName: string;
  // Le même pays dans la LANGUE DU VISITEUR (`/v1/home?locale=` de l'API),
  // traduit en dehors du cache de la liste, qui est partagé par les 14 langues.
  // Optionnel : `/api/parks`, servie derrière un cache commun, n'en porte pas.
  countryLabel?: string;
  group: Group;
  openingHours: OpeningHour[];
}

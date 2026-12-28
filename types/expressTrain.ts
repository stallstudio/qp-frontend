/** Les quatre gares de l'EP-Express d'Europa-Park. */
export type TrainStation = "alexanderplatz" | "hotels" | "spain" | "greece";

export type ExpressTrain = {
  id: number;
  color: "red" | "yellow" | "blue";
  lat: number;
  lng: number;
};

export type ExpressTrainArrival = {
  station: TrainStation;
  trainId: number;
  /** Minutes annoncées par le parc à l'instant `updatedAt`. */
  minutes: number;
  updatedAt: string;
};

export type ExpressTrainLive = {
  /** Heure du serveur : l'âge d'une annonce ne dépend pas de l'horloge du téléphone. */
  now: string;
  /** `null` = source muette ; `[]` = aucun train annoncé (la nuit). */
  arrivals: ExpressTrainArrival[] | null;
  trains: ExpressTrain[] | null;
};

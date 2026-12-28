"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import type { ExpressTrainLive } from "@/types/expressTrain";

const REFRESH_MS = 5_000;
/** Sans nouvelle au-delà, une position ne se montre plus : elle serait fausse. */
const GIVE_UP_MS = 60_000;

const SILENT: ExpressTrainLive = { now: "", arrivals: null, trains: null };

/**
 * Les trains de l'EP-Express, relus toutes les 5 s tant que la fiche d'une gare
 * est ouverte ET visible. `null` tant que rien n'est arrivé.
 *
 * ⚠️ Une lecture manquée garde la précédente (le train finit son trajet) ; au
 * bout d'une minute, tout passe à « indisponible ».
 */
export function useExpressTrain(
  parkIdentifier: string,
  enabled: boolean,
): ExpressTrainLive | null {
  const [live, setLive] = useState<ExpressTrainLive | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    // Le dernier relevé où chaque flux a répondu, séparément : les minutes
    // peuvent arriver sans les positions, et l'inverse.
    let last: ExpressTrainLive = SILENT;
    const seenAt = { arrivals: Date.now(), trains: Date.now() };

    const read = async () => {
      if (document.hidden) return;
      let fresh = SILENT;
      try {
        const response = await axios.get<{ data: ExpressTrainLive }>(
          `/api/park/${parkIdentifier}/express-train`,
          { signal: controller.signal, timeout: 10_000 },
        );
        fresh = response.data.data;
      } catch {
        if (controller.signal.aborted) return;
      }
      const now = Date.now();
      if (fresh.arrivals) seenAt.arrivals = now;
      if (fresh.trains) seenAt.trains = now;
      last = {
        now: fresh.now || new Date(now).toISOString(),
        arrivals:
          fresh.arrivals ??
          (now - seenAt.arrivals < GIVE_UP_MS ? last.arrivals : null),
        trains:
          fresh.trains ??
          (now - seenAt.trains < GIVE_UP_MS ? last.trains : null),
      };
      setLive(last);
    };

    setLive(null);
    read();
    const interval = setInterval(read, REFRESH_MS);
    document.addEventListener("visibilitychange", read);
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", read);
    };
  }, [parkIdentifier, enabled]);

  return live;
}

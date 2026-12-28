import { useTranslations } from "next-intl";

/**
 * L'unité « min » dans la langue de la page (« мин » en russe).
 *
 * Un composant et non un paramètre : `getWaitTimeBadge` est une fonction
 * appelée depuis une dizaine de listes, qui n'ont pas à connaître l'unité.
 */
export function MinuteUnit() {
  return useTranslations("units")("minute");
}

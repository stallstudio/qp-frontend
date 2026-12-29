"use client";

import { useState } from "react";
import { ChevronDown, FastForward } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useFastLane } from "@/components/parks/fast-lane-context";
import { formatPrice, type FastLanePrice } from "@/lib/poi-facts";
import { getQueueLabel } from "@/lib/queue-types";
import { cn } from "@/lib/utils";

/**
 * Le coupe-file d'une attraction, dessiné comme un billet : son nom dans CE
 * parc (« Filotomatix »), et sur le talon le prix d'un passage.
 *
 * ⚠️ Pas une case du bandeau, ni le « Prix » de `PoiFacts` : là, « 12 € » se
 * lirait comme le prix d'entrée de l'attraction, qui est comprise dans le
 * billet du parc. Le nom de la file et son icône lèvent le doute.
 *
 * Dans le popup de la file quand la source en publie une, dans celui de
 * l'attraction sinon.
 */
export default function FastLaneCard({ fastLane }: { fastLane: FastLanePrice }) {
  const t = useTranslations("fastLane");
  const locale = useLocale();
  const { queueTypeLabels, passes } = useFastLane();
  const [open, setOpen] = useState(false);
  const dayPasses = [...(passes?.items ?? [])].sort((a, b) => a.price - b.price);

  return (
    <div className="overflow-hidden rounded-2xl border border-primary/30 bg-primary/10">
      <div className="flex items-stretch">
        <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <FastForward className="size-4 fill-current" />
          </span>
          <span className="min-w-0 flex-1">
            {/* Le nom passe à la ligne plutôt que d'être coupé : « Disney
                Premier A… » ne dirait plus lequel. */}
            <span className="block text-sm leading-tight font-semibold">
              {getQueueLabel("fastlane", queueTypeLabels)}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {t("single")}
            </span>
          </span>
        </div>
        {/* Le talon du billet. */}
        <div className="flex shrink-0 items-center border-l border-dashed border-primary/40 px-4 text-lg font-bold tabular-nums">
          {formatPrice(fastLane.price, fastLane.currency, locale)}
        </div>
      </div>

      {/* Les pass journée, repliés : ils valent pour tout le parc, l'attraction
          n'a pas à en porter la liste. */}
      {passes && dayPasses.length > 0 && (
        <div className="border-t border-primary/20">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-primary/10"
          >
            <span className="min-w-0 flex-1 truncate font-medium">
              {t("dayPasses")}
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {t("from", {
                price: formatPrice(
                  dayPasses[0].price,
                  passes.currency,
                  locale,
                ),
              })}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-180",
              )}
            />
          </button>
          {open && (
            <ul className="flex flex-col gap-1.5 px-3 pb-3 text-sm">
              {dayPasses.map((pass) => (
                <li key={pass.name} className="flex items-baseline gap-3">
                  <span className="min-w-0 flex-1 truncate">{pass.name}</span>
                  <span className="font-semibold tabular-nums">
                    {formatPrice(pass.price, passes.currency, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

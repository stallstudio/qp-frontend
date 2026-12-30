import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import ParkPageClient from "@/components/parks/park-page-client";
import ParkJsonLd from "@/components/parks/park-json-ld";
import HiddenParkNotice from "@/components/parks/hidden-park-notice";
import {
  buildParkLiveDataForViewer,
  logParkRequest,
  resolveRideForViewer,
} from "@/lib/dispatch";
import { getClientIp } from "@/lib/ip-rules";
import {
  getParkLink,
  withSearchParams,
  type PageSearchParams,
} from "@/lib/park-link";
import { rideSlug } from "@/lib/slug";
import type { ParkIdentity, RideIdentity } from "@/types/api";

// LIEN PROFOND vers une attraction, pas une page distincte.
//
// Cette URL rend la page du parc EXACTEMENT comme `/park/{parc}`, avec le popup
// de l'attraction déjà ouvert. Elle existe pour deux usages :
//   - les notifications push (« l'attente est descendue sous 20 min ») ouvrent
//     directement l'attraction concernée ;
//   - un lien d'attraction est partageable.
//
// Le contenu servi étant celui de la page du parc, la balise canonique désigne
// la page du parc et ces URL ne sont PAS dans le sitemap : les indexer
// reviendrait à proposer à Google des dizaines d'adresses au contenu identique.
// Les vraies pages d'attraction sont sur Thrills.
export const dynamic = "force-dynamic";

type PageParams = {
  params: Promise<{
    parkIdentifier: string;
    rideSlug: string;
    locale: string;
  }>;
  searchParams: Promise<PageSearchParams>;
};

type Resolved =
  | { status: "ok"; park: ParkIdentity; ride: RideIdentity }
  | { status: "not-found" }
  | { status: "error" };

/**
 * Résout parc + attraction depuis les paramètres d'URL. Mémoïsé par `cache()`
 * (`resolveRideForViewer`) : `generateMetadata` et la page passent ici sans
 * multiplier les appels.
 *
 * L'état `error` (API injoignable) est distingué de `not-found` : une panne
 * passagère ne doit pas répondre 404.
 */
async function resolve(
  parkIdentifier: string,
  slug: string,
  locale: string,
): Promise<Resolved> {
  const resolved = await resolveRideForViewer(parkIdentifier, slug, locale);
  if (resolved === undefined) return { status: "error" };
  if (resolved === null) return { status: "not-found" };
  return { status: "ok", ...resolved };
}

export async function generateMetadata({
  params,
}: PageParams): Promise<Metadata> {
  const { parkIdentifier, rideSlug: slug, locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });

  const resolved = await resolve(parkIdentifier, slug, locale);
  if (resolved.status !== "ok") return { title: t("title") };

  const { park, ride } = resolved;

  return {
    // Titre et description à l'attraction : c'est ce que voit celui qui reçoit
    // le lien (aperçu de partage, onglet du navigateur).
    title: {
      absolute: `${ride.name} — ${t("liveWaitTimes")} | ${park.name}`,
    },
    description: t("rideDescription", { ride: ride.name, park: park.name }),
    // Même filet que sur la page du parc : un parc masqué n'est servi qu'à un
    // admin, mais rien de ce qu'il contient n'a vocation à être indexé.
    ...(park.display ? {} : { robots: { index: false, follow: false } }),
    alternates: {
      // La page du parc, PAS cette URL : le contenu servi est le sien.
      canonical: `/${locale}${getParkLink(park)}`,
    },
    openGraph: {
      title: `${ride.name} | ${park.name}`,
      description: t("rideDescription", { ride: ride.name, park: park.name }),
      url: `/${locale}${getParkLink(park)}/ride/${rideSlug(
        ride.id,
        ride.name,
      )}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${ride.name} | ${park.name}`,
      description: t("rideDescription", { ride: ride.name, park: park.name }),
    },
  };
}

export default async function RideDeepLinkPage({
  params,
  searchParams,
}: PageParams) {
  const { parkIdentifier, rideSlug: slug, locale } = await params;
  const tPark = await getTranslations({ locale, namespace: "parkPage" });

  const [resolved, live] = await Promise.all([
    resolve(parkIdentifier, slug, locale),
    buildParkLiveDataForViewer(parkIdentifier, locale),
  ]);

  if (resolved.status === "not-found") notFound();
  // API injoignable : on laisse remonter vers `error.tsx` plutôt que d'annoncer
  // une page disparue.
  if (resolved.status === "error") {
    throw new Error(`Ride deep link unavailable: ${parkIdentifier}/${slug}`);
  }
  const { park, ride } = resolved;

  // Le nom d'une attraction change (rebranding, sponsor, correction du
  // fournisseur), celui d'un parc aussi. L'id de l'une et l'identifiant de
  // l'autre restent les clés : toute ancienne forme d'URL continue de
  // fonctionner et redirige vers la forme courante — un lien partagé il y a six
  // mois ou une notification ancienne ne tombent jamais dans le vide.
  const canonicalSlug = rideSlug(ride.id, ride.name);
  if (slug !== canonicalSlug || parkIdentifier !== park.slug) {
    permanentRedirect(
      withSearchParams(
        `/${locale}${getParkLink(park)}/ride/${canonicalSlug}`,
        await searchParams,
      ),
    );
  }

  const headerList = await headers();
  after(() => {
    logParkRequest({
      endpoint: `/park/${park.identifier}/ride/${ride.id}`,
      parkId: park.identifier,
      // ⚠️ `getClientIp` et non les en-têtes lus à la main : depuis la bascule
      // Cloudflare du 2026-08-26, `x-forwarded-for` porte le datacenter et non
      // le visiteur. C'est cette page qui journalise le PREMIER affichage d'un
      // parc — la recopie qui vivait ici enregistrait donc de fausses adresses
      // sur la plus grosse part du trafic, pendant que la route corrigée en
      // enregistrait des bonnes.
      ipAddress: getClientIp(headerList),
      userAgent: headerList.get("user-agent"),
      referer: headerList.get("referer"),
      statusCode: live.status === "ok" ? 200 : 500,
    });
  });

  return (
    <>
      {live.status === "ok" && (
        <ParkJsonLd
          park={live.data}
          slug={park.slug}
          city={park.city}
          country={park.country}
          latitude={park.latitude}
          longitude={park.longitude}
          locale={locale}
          homeLabel={tPark("backHome")}
        />
      )}
      <ParkPageClient
        coverSeed={Math.random()}
        parkIdentifier={park.identifier}
        initialData={live.status === "ok" ? live.data : null}
        initialRideId={ride.id}
      />
      {park.display === false && <HiddenParkNotice />}
    </>
  );
}

import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/ip-rules";
import { dispatchFetchForViewer, relay } from "@/lib/dispatch";
import type { ExpressTrainLive } from "@/types/expressTrain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Les trains de l'EP-Express d'Europa-Park, servis par l'API Dispatch
 * (`/v1/parks/{parc}/express-train`). Relus toutes les 5 s par la fiche d'une
 * gare, et rien d'autre.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ parkId: string }> },
) {
  const { parkId } = await params;
  try {
    return relay(
      await dispatchFetchForViewer(
        `/v1/parks/${encodeURIComponent(parkId)}/express-train`,
        {
          viewer: {
            ip: getClientIp(request),
            userAgent: request.headers.get("user-agent"),
          },
          signal: request.signal,
        },
      ),
    );
  } catch (error) {
    if (!request.signal.aborted) {
      console.error(`Error serving express train for park ${parkId}`, error);
    }
    // « Source muette » : la fiche le dit, sans planter.
    const data: ExpressTrainLive = {
      now: new Date().toISOString(),
      arrivals: null,
      trains: null,
    };
    return NextResponse.json({ data });
  }
}

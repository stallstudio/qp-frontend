import { NextResponse } from "next/server";
import { getUserPrisma } from "@/lib/user-prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Chiffres agrégés de Queue Park, PUBLICS (sans jeton), pour le widget iPhone
 * de suivi. Choix validé le 2026-12-18 : n'importe qui connaissant l'adresse
 * peut les lire, donc UNIQUEMENT des totaux — jamais un e-mail, un nom, un id,
 * une attraction suivie par quelqu'un ou toute donnée qui désigne une personne.
 *
 * Résultat gardé 5 min en mémoire : appeler la route en boucle ne charge pas
 * la base. Les jours sont ceux de Paris.
 */

const TTL_MS = 5 * 60 * 1000;
const DAYS = 30;
const TZ = "Europe/Paris";

let cache: { at: number; body: unknown } | null = null;

// "2026-12-18" : le jour de Paris d'un instant.
const dayKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

async function computeStats() {
  const prisma = getUserPrisma();
  const now = new Date();
  // Un peu plus de 30 jours, pour couvrir le premier jour de Paris en entier.
  const since = new Date(now.getTime() - (DAYS + 1) * 86_400_000);
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);

  const [
    users,
    recentUsers,
    pushUsers,
    pushDevices,
    alertsTotal,
    activeAlerts,
    alertsSent,
    upcomingReminders,
    remindersSent,
    favorites,
    locales,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.pushSubscription
      .findMany({ select: { userId: true }, distinct: ["userId"] })
      .then((rows) => rows.length),
    prisma.pushSubscription.count(),
    prisma.alert.count(),
    prisma.alert.count({ where: { active: true } }),
    prisma.alertHistory.findMany({
      where: { sentAt: { gte: weekAgo } },
      select: { sentAt: true },
    }),
    prisma.showReminder.count({ where: { fireAt: { gt: now } } }),
    prisma.showReminderHistory.count({ where: { sentAt: { gte: weekAgo } } }),
    prisma.favorite.count(),
    prisma.userPreferences.groupBy({ by: ["locale"], _count: true }),
  ]);

  // Inscriptions par jour de Paris, du plus ancien à aujourd'hui (30 valeurs).
  const days: string[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    days.push(dayKey(new Date(now.getTime() - i * 86_400_000)));
  }
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const u of recentUsers) {
    const k = dayKey(u.createdAt);
    if (perDay.has(k)) perDay.set(k, perDay.get(k)! + 1);
  }
  const signups = days.map((day) => ({ day, count: perDay.get(day)! }));
  const today = dayKey(now);

  return {
    generatedAt: now.toISOString(),
    users: {
      total: users,
      today: perDay.get(today) ?? 0,
      week: recentUsers.filter((u) => u.createdAt >= weekAgo).length,
      signups,
    },
    push: { users: pushUsers, devices: pushDevices },
    alerts: {
      // `total` : alertes configurées ; `active` : celles armées en ce moment
      // (elles se désactivent hors des jours de visite).
      total: alertsTotal,
      active: activeAlerts,
      sentToday: alertsSent.filter((a) => dayKey(a.sentAt) === today).length,
      sentWeek: alertsSent.length,
    },
    reminders: { upcoming: upcomingReminders, sentWeek: remindersSent },
    favorites,
    locales: locales
      .map((l) => ({ locale: l.locale, count: l._count }))
      .sort((a, b) => b.count - a.count),
  };
}

export async function GET() {
  try {
    if (!cache || Date.now() - cache.at > TTL_MS) {
      cache = { at: Date.now(), body: await computeStats() };
    }
    return NextResponse.json(cache.body, {
      headers: { "Cache-Control": "public, max-age=300" },
    });
  } catch (error) {
    console.error("Error computing stats", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

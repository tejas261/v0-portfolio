import type { VisitorEvent } from "./types";

export function visitorInsights(events: VisitorEvent[]) {
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, visits: 0 }));
  const countries = new Map<string, number>();
  const referrers = new Map<string, number>();
  for (const event of events) {
    const hour = new Date(event.visitedAt).getUTCHours();
    if (hourly[hour]) hourly[hour].visits += 1;
    const country = event.country || "Unknown";
    const referrer = event.referrer || "Direct / unknown";
    countries.set(country, (countries.get(country) || 0) + 1);
    referrers.set(referrer, (referrers.get(referrer) || 0) + 1);
  }
  const ranked = (counts: Map<string, number>) => Array.from(counts, ([name, count]) => ({ name, count }))
    .sort((first, second) => second.count - first.count || first.name.localeCompare(second.name))
    .slice(0, 5);
  return { hourly, countries: ranked(countries), referrers: ranked(referrers) };
}

export function countryName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return code;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

export function filterVisitors(events: VisitorEvent[], query: string, device: string): VisitorEvent[] {
  const search = query.trim().toLowerCase();
  return events.filter((event) => {
    const mobile = event.device === "mobile" || event.device === "tablet";
    if (device === "mobile" && !mobile) return false;
    if (device === "desktop" && event.device !== "desktop") return false;
    return [event.ip, event.visitorId, event.city, event.region, countryName(event.country || ""),
      event.country, event.browser, event.os, event.referrer, event.language, event.device]
      .filter(Boolean).join(" ").toLowerCase().includes(search);
  });
}

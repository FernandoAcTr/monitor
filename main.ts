import { type MonitorConfig } from "./monitor.ts";
import { Monitor } from "./monitor.ts";
import monitorsData from "./servers.json" with { type: "json" };

const monitors: Monitor[] = (monitorsData as Partial<MonitorConfig>[]).map(
  (c) =>
    new Monitor({
      name: c.name ?? "Unnamed Service",
      url: c.url!,
      interval: (c.interval ?? 120) * 1000, // default to 2 minutes
      lostInterval: (c.lostInterval ?? 4) * 1000, // default to 4 seconds
      failThreshold: c.failThreshold ?? 3,
      strategy: c.strategy ?? "http",
      webhook: c.webhook,
    }),
);

for (const monitor of monitors) {
  console.log(`Starting monitor for ${monitor['config'].name} at ${monitor['config'].url}`);
  monitor.start();
}

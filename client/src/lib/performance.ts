export type ClientPerformanceSnapshot = {
  apiRequests: number;
  medianLatencyMs: number | null;
  largestPayloadBytes: number | null;
  capturedAt: Date;
};

export function measureClientTransport(): ClientPerformanceSnapshot {
  const entries = performance.getEntriesByType("resource").filter((entry): entry is PerformanceResourceTiming => entry instanceof PerformanceResourceTiming && entry.name.includes("/api/trpc"));
  const durations = entries.map(entry => entry.duration).sort((a, b) => a - b);
  const medianLatencyMs = durations.length ? Math.round(durations[Math.floor(durations.length / 2)]) : null;
  const payloads = entries.map(entry => entry.transferSize).filter(size => size > 0);
  return { apiRequests: entries.length, medianLatencyMs, largestPayloadBytes: payloads.length ? Math.max(...payloads) : null, capturedAt: new Date() };
}

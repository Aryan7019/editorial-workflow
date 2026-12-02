import { describe, expect, it } from "vitest";
import { buildWeeklyBuckets, startOfUtcWeek } from "../dashboard";

describe("dashboard helpers", () => {
  it("computes Monday 00:00 UTC as week start", () => {
    // 2026-12-03 is a Thursday; Monday of that week is 2026-11-30
    const thu = new Date("2026-12-03T15:30:00Z");
    expect(startOfUtcWeek(thu).toISOString()).toBe("2026-11-30T00:00:00.000Z");

    // 2026-12-06 is a Sunday; Monday of that week is still 2026-11-30
    const sun = new Date("2026-12-06T23:59:59Z");
    expect(startOfUtcWeek(sun).toISOString()).toBe("2026-11-30T00:00:00.000Z");
  });

  it("buckets published dates across 8 weekly slots including zeros", () => {
    const now = new Date("2026-12-03T12:00:00Z");
    const buckets = buildWeeklyBuckets(
      [
        new Date("2026-12-01T10:00:00Z"), // current week (bucket 7)
        new Date("2026-12-02T14:00:00Z"), // current week (bucket 7)
        new Date("2026-11-18T09:00:00Z"), // 2 weeks prior (bucket 5)
        new Date("2026-10-12T08:00:00Z"), // oldest week (bucket 0)
        new Date("2026-09-01T08:00:00Z"), // outside 8 weeks (ignored)
      ],
      now
    );

    expect(buckets).toHaveLength(8);
    expect(buckets[0]).toMatchObject({ weekStartIso: "2026-10-12", count: 1 });
    expect(buckets[5]).toMatchObject({ weekStartIso: "2026-11-16", count: 1 });
    expect(buckets[6]).toMatchObject({ weekStartIso: "2026-11-23", count: 0 });
    expect(buckets[7]).toMatchObject({ weekStartIso: "2026-11-30", count: 2 });
  });
});

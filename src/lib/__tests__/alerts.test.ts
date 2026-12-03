import { describe, expect, it } from "vitest";
import { isArticleOverdue } from "../alerts";

const now = new Date("2026-12-03T12:00:00Z");
const past = new Date("2026-12-03T10:00:00Z");
const future = new Date("2026-12-04T10:00:00Z");

describe("isArticleOverdue", () => {
  it("returns true for a Scheduled article whose publish time has passed", () => {
    expect(
      isArticleOverdue(
        {
          status: "SCHEDULED",
          publishAt: past,
          scheduleVersion: 1,
          alertDismissedVersion: null,
        },
        now
      )
    ).toBe(true);
  });

  it("returns false for future scheduled times or non-scheduled statuses", () => {
    expect(
      isArticleOverdue(
        {
          status: "SCHEDULED",
          publishAt: future,
          scheduleVersion: 1,
          alertDismissedVersion: null,
        },
        now
      )
    ).toBe(false);

    expect(
      isArticleOverdue(
        {
          status: "PUBLISHED",
          publishAt: past,
          scheduleVersion: 1,
          alertDismissedVersion: null,
        },
        now
      )
    ).toBe(false);
  });

  it("hides dismissed alerts but brings them back when rescheduled in a new cycle", () => {
    // Dismissed during scheduleVersion 1
    expect(
      isArticleOverdue(
        {
          status: "SCHEDULED",
          publishAt: past,
          scheduleVersion: 1,
          alertDismissedVersion: 1,
        },
        now
      )
    ).toBe(false);

    // Unpublished and scheduled again (scheduleVersion incremented to 2) whose new time also passes
    expect(
      isArticleOverdue(
        {
          status: "SCHEDULED",
          publishAt: past,
          scheduleVersion: 2,
          alertDismissedVersion: 1,
        },
        now
      )
    ).toBe(true);
  });
});

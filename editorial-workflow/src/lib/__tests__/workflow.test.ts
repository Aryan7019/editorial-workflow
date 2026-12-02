import { describe, expect, it } from "vitest";
import { evaluateContentEdit, validateTransition } from "../workflow";

const writerA = { id: "writer-a", role: "WRITER" as const };
const writerB = { id: "writer-b", role: "WRITER" as const };
const editor1 = { id: "editor-1", role: "EDITOR" as const };
const editor2 = { id: "editor-2", role: "EDITOR" as const };

const fixedNow = new Date("2026-12-01T12:00:00Z");
const futureTime = new Date("2026-12-02T12:00:00Z");
const pastTime = new Date("2026-11-30T12:00:00Z");

describe("validateTransition", () => {
  it("allows author or editor to submit a draft for review", () => {
    expect(
      validateTransition({
        currentStatus: "DRAFT",
        targetStatus: "IN_REVIEW",
        authorId: writerA.id,
        actor: writerA,
      })
    ).toMatchObject({ ok: true });

    expect(
      validateTransition({
        currentStatus: "DRAFT",
        targetStatus: "IN_REVIEW",
        authorId: writerA.id,
        actor: editor1,
      })
    ).toMatchObject({ ok: true });
  });

  it("blocks another writer from submitting someone else's draft", () => {
    const res = validateTransition({
      currentStatus: "DRAFT",
      targetStatus: "IN_REVIEW",
      authorId: writerA.id,
      actor: writerB,
    });
    expect(res).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("allows another editor to approve an article in review", () => {
    const res = validateTransition({
      currentStatus: "IN_REVIEW",
      targetStatus: "APPROVED",
      authorId: writerA.id,
      actor: editor1,
    });
    expect(res).toMatchObject({ ok: true });
  });

  it("never allows an author to approve their own work, even as an editor", () => {
    const res = validateTransition({
      currentStatus: "IN_REVIEW",
      targetStatus: "APPROVED",
      authorId: editor1.id,
      actor: editor1,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(403);
      expect(res.error.toLowerCase()).toContain("own work");
    }

    const otherEditor = validateTransition({
      currentStatus: "IN_REVIEW",
      targetStatus: "APPROVED",
      authorId: editor1.id,
      actor: editor2,
    });
    expect(otherEditor).toMatchObject({ ok: true });
  });

  it("blocks writers from approving, scheduling, publishing, or unpublishing", () => {
    expect(
      validateTransition({
        currentStatus: "IN_REVIEW",
        targetStatus: "APPROVED",
        authorId: writerB.id,
        actor: writerA,
      })
    ).toMatchObject({ ok: false, statusCode: 403 });

    expect(
      validateTransition({
        currentStatus: "APPROVED",
        targetStatus: "SCHEDULED",
        authorId: writerA.id,
        actor: writerA,
        publishAt: futureTime,
        now: fixedNow,
      })
    ).toMatchObject({ ok: false, statusCode: 403 });

    expect(
      validateTransition({
        currentStatus: "APPROVED",
        targetStatus: "PUBLISHED",
        authorId: writerA.id,
        actor: writerA,
      })
    ).toMatchObject({ ok: false, statusCode: 403 });

    expect(
      validateTransition({
        currentStatus: "PUBLISHED",
        targetStatus: "APPROVED",
        authorId: writerA.id,
        actor: writerA,
      })
    ).toMatchObject({ ok: false, statusCode: 403 });
  });

  it("requires a future publish time when scheduling", () => {
    const missing = validateTransition({
      currentStatus: "APPROVED",
      targetStatus: "SCHEDULED",
      authorId: writerA.id,
      actor: editor1,
      now: fixedNow,
    });
    expect(missing).toMatchObject({ ok: false, statusCode: 400 });

    const past = validateTransition({
      currentStatus: "APPROVED",
      targetStatus: "SCHEDULED",
      authorId: writerA.id,
      actor: editor1,
      publishAt: pastTime,
      now: fixedNow,
    });
    expect(past).toMatchObject({ ok: false, statusCode: 400 });

    const future = validateTransition({
      currentStatus: "APPROVED",
      targetStatus: "SCHEDULED",
      authorId: writerA.id,
      actor: editor1,
      publishAt: futureTime,
      now: fixedNow,
    });
    expect(future).toEqual({
      ok: true,
      nextPublishAt: futureTime,
      nextPublishedAt: null,
    });
  });

  it("stamps publishedAt when publishing and clears timestamps when unpublishing", () => {
    const published = validateTransition({
      currentStatus: "APPROVED",
      targetStatus: "PUBLISHED",
      authorId: writerA.id,
      actor: editor1,
      now: fixedNow,
    });
    expect(published).toEqual({
      ok: true,
      nextPublishAt: null,
      nextPublishedAt: fixedNow,
    });

    const unpublished = validateTransition({
      currentStatus: "PUBLISHED",
      targetStatus: "APPROVED",
      authorId: writerA.id,
      actor: editor1,
    });
    expect(unpublished).toEqual({
      ok: true,
      nextPublishAt: null,
      nextPublishedAt: null,
    });
  });

  it("rejects illegal status jumps with clear messages", () => {
    const draftToPublished = validateTransition({
      currentStatus: "DRAFT",
      targetStatus: "PUBLISHED",
      authorId: writerA.id,
      actor: editor1,
    });
    expect(draftToPublished.ok).toBe(false);
    if (!draftToPublished.ok) {
      expect(draftToPublished.error).toContain("Submit the draft for review");
    }

    const reviewToScheduled = validateTransition({
      currentStatus: "IN_REVIEW",
      targetStatus: "SCHEDULED",
      authorId: writerA.id,
      actor: editor1,
      publishAt: futureTime,
      now: fixedNow,
    });
    expect(reviewToScheduled.ok).toBe(false);
    if (!reviewToScheduled.ok) {
      expect(reviewToScheduled.error).toContain("approve it first");
    }
  });
});

describe("evaluateContentEdit", () => {
  it("blocks direct edits on published articles and revisions", () => {
    const res = evaluateContentEdit({
      currentStatus: "PUBLISHED",
      currentTitle: "Live",
      currentBody: "Body",
      nextTitle: "Edited",
    });
    expect(res).toMatchObject({ ok: false, statusCode: 409 });
  });

  it("demotes Approved and Scheduled content back to In Review when changed", () => {
    const approvedEdit = evaluateContentEdit({
      currentStatus: "APPROVED",
      currentTitle: "Original",
      currentBody: "Body",
      nextTitle: "Updated title",
    });
    expect(approvedEdit).toEqual({
      ok: true,
      title: "Updated title",
      body: "Body",
      needsDemotion: true,
    });

    const scheduledEdit = evaluateContentEdit({
      currentStatus: "SCHEDULED",
      currentTitle: "Original",
      currentBody: "Body",
      nextBody: "Updated body",
    });
    expect(scheduledEdit).toEqual({
      ok: true,
      title: "Original",
      body: "Updated body",
      needsDemotion: true,
    });
  });

  it("does not demote Draft/In Review edits or no-op saves", () => {
    const noopApproved = evaluateContentEdit({
      currentStatus: "APPROVED",
      currentTitle: "Same",
      currentBody: "Same body",
      nextTitle: "Same",
      nextBody: "Same body",
    });
    expect(noopApproved).toMatchObject({ ok: true, needsDemotion: false });

    const draftEdit = evaluateContentEdit({
      currentStatus: "DRAFT",
      currentTitle: "Old",
      currentBody: "Old body",
      nextTitle: "New",
    });
    expect(draftEdit).toMatchObject({ ok: true, needsDemotion: false });
  });
});

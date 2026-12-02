import type { ArticleStatus, UserRole } from "@prisma/client";

export type TransitionResult =
  | {
      ok: true;
      nextPublishAt: Date | null;
      nextPublishedAt: Date | null;
    }
  | {
      ok: false;
      statusCode: number;
      error: string;
    };

const STATUS_LABELS: Record<ArticleStatus, string> = {
  DRAFT: "Draft",
  IN_REVIEW: "In Review",
  APPROVED: "Approved",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
};

function explainIllegalTransition(
  from: ArticleStatus,
  to: ArticleStatus
): string {
  if (from === to) {
    return `Article is already ${STATUS_LABELS[from]}.`;
  }
  if (from === "DRAFT") {
    return `Cannot move directly from Draft to ${STATUS_LABELS[to]}. Submit the draft for review first.`;
  }
  if (from === "IN_REVIEW") {
    return `Cannot move from In Review to ${STATUS_LABELS[to]}. An editor must approve it first.`;
  }
  if (from === "APPROVED" && (to === "DRAFT" || to === "IN_REVIEW")) {
    return `Cannot move Approved directly back to ${STATUS_LABELS[to]}. Editing the content returns it to In Review.`;
  }
  if (from === "SCHEDULED" && (to === "DRAFT" || to === "IN_REVIEW")) {
    return `Cannot move Scheduled directly back to ${STATUS_LABELS[to]}. Unpublish to Approved or edit content to return to In Review.`;
  }
  if (from === "PUBLISHED" && to !== "APPROVED") {
    return `A Published article can only be unpublished back to Approved (cannot move to ${STATUS_LABELS[to]}).`;
  }
  return `Transition from ${STATUS_LABELS[from]} to ${STATUS_LABELS[to]} is not allowed.`;
}

export function validateTransition(params: {
  currentStatus: ArticleStatus;
  targetStatus: ArticleStatus;
  authorId: string;
  actor: { id: string; role: UserRole };
  publishAt?: Date | null;
  now?: Date;
}): TransitionResult {
  const { currentStatus, targetStatus, authorId, actor, publishAt } = params;
  const now = params.now ?? new Date();

  if (currentStatus === "DRAFT" && targetStatus === "IN_REVIEW") {
    if (actor.role !== "EDITOR" && actor.id !== authorId) {
      return {
        ok: false,
        statusCode: 403,
        error: "Only the article's author or an editor can submit a draft for review.",
      };
    }
    return { ok: true, nextPublishAt: null, nextPublishedAt: null };
  }

  if (currentStatus === "IN_REVIEW" && targetStatus === "APPROVED") {
    if (actor.role !== "EDITOR") {
      return {
        ok: false,
        statusCode: 403,
        error: "Only editors can approve articles.",
      };
    }
    // Author can never self-approve, even with an editor account
    if (actor.id === authorId) {
      return {
        ok: false,
        statusCode: 403,
        error: "Authors cannot approve their own work. Another editor must approve it.",
      };
    }
    return { ok: true, nextPublishAt: null, nextPublishedAt: null };
  }

  if (currentStatus === "APPROVED" && targetStatus === "SCHEDULED") {
    if (actor.role !== "EDITOR") {
      return {
        ok: false,
        statusCode: 403,
        error: "Only editors can schedule articles.",
      };
    }
    if (!publishAt || Number.isNaN(publishAt.getTime())) {
      return {
        ok: false,
        statusCode: 400,
        error: "A valid future publish time is required to schedule an article.",
      };
    }
    if (publishAt.getTime() <= now.getTime()) {
      return {
        ok: false,
        statusCode: 400,
        error: "Scheduled publish time must be in the future.",
      };
    }
    return { ok: true, nextPublishAt: publishAt, nextPublishedAt: null };
  }

  if (
    (currentStatus === "APPROVED" || currentStatus === "SCHEDULED") &&
    targetStatus === "PUBLISHED"
  ) {
    if (actor.role !== "EDITOR") {
      return {
        ok: false,
        statusCode: 403,
        error: "Only editors can publish articles.",
      };
    }
    return { ok: true, nextPublishAt: null, nextPublishedAt: now };
  }

  if (
    (currentStatus === "SCHEDULED" || currentStatus === "PUBLISHED") &&
    targetStatus === "APPROVED"
  ) {
    if (actor.role !== "EDITOR") {
      return {
        ok: false,
        statusCode: 403,
        error: "Only editors can unpublish articles.",
      };
    }
    return { ok: true, nextPublishAt: null, nextPublishedAt: null };
  }

  return {
    ok: false,
    statusCode: 400,
    error: explainIllegalTransition(currentStatus, targetStatus),
  };
}

export type ContentEditResult =
  | {
      ok: true;
      title: string;
      body: string;
      needsDemotion: boolean;
    }
  | {
      ok: false;
      statusCode: number;
      error: string;
    };

export function evaluateContentEdit(params: {
  currentStatus: ArticleStatus;
  currentTitle: string;
  currentBody: string;
  nextTitle?: string;
  nextBody?: string;
  publishedErrorMessage?: string;
}): ContentEditResult {
  if (params.currentStatus === "PUBLISHED") {
    return {
      ok: false,
      statusCode: 409,
      error:
        params.publishedErrorMessage ??
        "Published articles cannot be edited directly. Open a new revision instead.",
    };
  }

  const title = (params.nextTitle ?? params.currentTitle).trim();
  const body = (params.nextBody ?? params.currentBody).trim();

  if (!title || !body) {
    return {
      ok: false,
      statusCode: 400,
      error: "Title and body cannot be empty.",
    };
  }

  const changed =
    title !== params.currentTitle || body !== params.currentBody;
  const needsDemotion =
    changed &&
    (params.currentStatus === "APPROVED" ||
      params.currentStatus === "SCHEDULED");

  return { ok: true, title, body, needsDemotion };
}

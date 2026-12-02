import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";
import { canEditArticle, canViewArticle } from "@/lib/permissions";
import ArticleForm from "@/components/ArticleForm";
import ArticleWorkflowActions from "@/components/ArticleWorkflowActions";
import ArticleRevisionPanel from "@/components/ArticleRevisionPanel";
import ArticleTimeline from "@/components/ArticleTimeline";

export const dynamic = "force-dynamic";

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  const article = await db.article.findUnique({
    where: { id },
    include: {
      section: { select: { id: true, name: true, isArchived: true } },
      author: { select: { id: true, name: true, email: true } },
      revisions: {
        orderBy: { revisionNumber: "desc" },
        include: {
          author: { select: { id: true, name: true } },
        },
      },
      timelineEvents: {
        orderBy: { createdAt: "asc" },
        include: {
          actor: { select: { id: true, name: true, role: true } },
          revision: { select: { revisionNumber: true } },
        },
      },
    },
  });

  if (!article) {
    notFound();
  }

  const canView = await canViewArticle(user, article);
  if (!canView) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Access denied</h1>
        <p className="muted">
          You do not have permission to view this article.
        </p>
        <Link href="/articles" className="btn">
          Back to articles
        </Link>
      </div>
    );
  }

  const editPerm = canEditArticle(user, article);
  const canEditDirectly = editPerm.allowed && article.status !== "PUBLISHED";

  const serializedRevisions = article.revisions.map((r) => ({
    id: r.id,
    revisionNumber: r.revisionNumber,
    authorId: r.authorId,
    authorName: r.author.name,
    title: r.title,
    body: r.body,
    status: r.status,
    publishAt: r.publishAt ? r.publishAt.toISOString() : null,
    publishedAt: r.publishedAt ? r.publishedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));

  const serializedTimeline = article.timelineEvents.map((e) => ({
    id: e.id,
    eventType: e.eventType,
    actorName: e.actor.name,
    actorRole: e.actor.role,
    oldStatus: e.oldStatus,
    newStatus: e.newStatus,
    revisionNumber: e.revision?.revisionNumber ?? null,
    comment: e.comment,
    note: e.note,
    createdAt: e.createdAt.toISOString(),
  }));

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <div className="row" style={{ alignItems: "center", gap: "10px" }}>
            <h1 style={{ margin: 0 }}>{article.title}</h1>
            <span className="badge">
              {article.status.toLowerCase().replace("_", " ")}
            </span>
          </div>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            Section:{" "}
            <Link href={`/sections/${article.section.id}`}>
              {article.section.name}
            </Link>{" "}
            {article.section.isArchived && (
              <span className="badge badge-archived">archived</span>
            )}{" "}
            · Author: <strong>{article.author.name}</strong> · Updated:{" "}
            {article.updatedAt.toISOString().slice(0, 16).replace("T", " ")}
          </p>
        </div>

        <Link href="/articles" className="btn">
          All articles
        </Link>
      </div>

      <ArticleWorkflowActions
        articleId={article.id}
        status={article.status}
        authorId={article.authorId}
        currentUserId={user.id}
        currentUserRole={user.role}
        publishAt={article.publishAt ? article.publishAt.toISOString() : null}
        publishedAt={
          article.publishedAt ? article.publishedAt.toISOString() : null
        }
      />

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: "16px" }}>Content</h2>
        <div style={{ whiteSpace: "pre-wrap", fontSize: "15px" }}>
          {article.body}
        </div>
      </div>

      {canEditDirectly && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "17px" }}>Edit article</h2>
          {(article.status === "APPROVED" || article.status === "SCHEDULED") && (
            <p className="muted" style={{ marginTop: 0 }}>
              Note: editing content while {article.status.toLowerCase()} will
              move this article back to In Review.
            </p>
          )}
          <ArticleForm
            mode="edit"
            articleId={article.id}
            initialTitle={article.title}
            initialBody={article.body}
          />
        </div>
      )}

      {(article.status === "PUBLISHED" || serializedRevisions.length > 0) && (
        <ArticleRevisionPanel
          articleId={article.id}
          articleStatus={article.status}
          canOpenOrEdit={editPerm.allowed}
          currentUserId={user.id}
          currentUserRole={user.role}
          revisions={serializedRevisions}
        />
      )}

      <ArticleTimeline
        articleId={article.id}
        events={serializedTimeline}
        canComment={user.role === "EDITOR" || !article.section.isArchived}
      />
    </div>
  );
}

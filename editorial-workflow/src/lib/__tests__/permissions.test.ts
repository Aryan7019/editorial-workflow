import { describe, expect, it } from "vitest";
import { canEditArticle } from "../permissions";

const editor = {
  id: "ed-1",
  email: "ed@newsroom.local",
  name: "Editor",
  role: "EDITOR" as const,
};

const writer1 = {
  id: "wr-1",
  email: "w1@newsroom.local",
  name: "Writer One",
  role: "WRITER" as const,
};

describe("canEditArticle", () => {
  it("allows editors to edit any article", () => {
    expect(
      canEditArticle(editor, {
        authorId: writer1.id,
        section: { isArchived: false },
      })
    ).toEqual({ allowed: true });

    expect(
      canEditArticle(editor, {
        authorId: writer1.id,
        section: { isArchived: true },
      })
    ).toEqual({ allowed: true });
  });

  it("allows writers to edit only their own articles in active sections", () => {
    expect(
      canEditArticle(writer1, {
        authorId: writer1.id,
        section: { isArchived: false },
      })
    ).toEqual({ allowed: true });

    expect(
      canEditArticle(writer1, {
        authorId: "wr-2",
        section: { isArchived: false },
      })
    ).toMatchObject({ allowed: false });

    expect(
      canEditArticle(writer1, {
        authorId: writer1.id,
        section: { isArchived: true },
      })
    ).toMatchObject({ allowed: false });
  });
});

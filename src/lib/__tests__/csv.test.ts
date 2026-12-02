import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "../csv";

describe("csv helpers", () => {
  it("quotes cells containing commas, quotes, or newlines", () => {
    expect(escapeCsvCell("Politics")).toBe("Politics");
    expect(escapeCsvCell('Budget, "2026"')).toBe('"Budget, ""2026"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("builds a complete CSV with CRLF line endings", () => {
    const csv = buildCsv(
      ["Title", "Status"],
      [["City Council, Update", "PUBLISHED"]]
    );
    expect(csv).toBe('Title,Status\r\n"City Council, Update",PUBLISHED\r\n');
  });
});

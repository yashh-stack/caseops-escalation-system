import { describe, expect, it } from "vitest";
import { contentTypeFor, safeFilePath } from "./static-server.mjs";

describe("managed static server", () => {
  it("maps common asset types", () => {
    expect(contentTypeFor("/assets/app.js")).toBe("text/javascript; charset=utf-8");
    expect(contentTypeFor("/assets/app.css")).toBe("text/css; charset=utf-8");
    expect(contentTypeFor("/icon.svg")).toBe("image/svg+xml");
  });

  it("resolves the SPA entrypoint for the root route", () => {
    expect(safeFilePath("/")).toMatch(/dist[\\/]public[\\/]index\.html$/);
  });

  it("rejects traversal outside the published root", () => {
    expect(safeFilePath("/%2e%2e/%2e%2e/.env")).toBeNull();
  });
});

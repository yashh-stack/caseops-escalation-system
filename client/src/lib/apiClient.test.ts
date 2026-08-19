import { describe, expect, it } from "vitest";
import { assertTicketIsFresh } from "./apiClient";

describe("private evidence tickets", () => {
  it("fails closed before a stale private upload or download ticket can be used", () => {
    expect(() =>
      assertTicketIsFresh(
        { expires_in_seconds: 60, expires_at_epoch_ms: 10_000 },
        10_000
      )
    ).toThrow("Private evidence link expired");
    expect(() =>
      assertTicketIsFresh(
        { expires_in_seconds: 60, expires_at_epoch_ms: 9_999 },
        10_000
      )
    ).toThrow("Private evidence link expired");
  });

  it("allows a future ticket only before its absolute expiry", () => {
    expect(() =>
      assertTicketIsFresh(
        { expires_in_seconds: 60, expires_at_epoch_ms: 10_001 },
        10_000
      )
    ).not.toThrow();
  });
});

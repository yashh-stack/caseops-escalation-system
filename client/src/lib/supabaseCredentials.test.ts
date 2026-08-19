import { describe, expect, it } from "vitest";

describe("Supabase project credentials", () => {
  it("reaches the public Auth settings endpoint with the configured publishable key", async () => {
    const url = process.env.VITE_SUPABASE_URL;
    const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    expect(url, "VITE_SUPABASE_URL must be configured").toBeTruthy();
    expect(
      publishableKey,
      "VITE_SUPABASE_PUBLISHABLE_KEY must be configured"
    ).toBeTruthy();
    const response = await fetch(
      `${url!.replace(/\/$/, "")}/auth/v1/settings`,
      { headers: { apikey: publishableKey! } }
    );
    expect(
      response.ok,
      `Supabase Auth settings returned ${response.status}`
    ).toBe(true);
  }, 15_000);
});

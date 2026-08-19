# Architecture Sources

The P0 implementation uses a private Supabase bucket with Storage RLS policies. Supabase documents that Storage access is controlled by policies on `storage.objects`, that uploads are denied by default without policies, and that service keys bypass RLS and must remain server-side. Source: <https://supabase.com/docs/guides/storage/security/access-control>.

The database migration enables RLS and pairs policies with explicit grants. Supabase documents that exposed-schema tables require RLS, that grants and policies must both be configured, and that `auth.uid()` is `null` without an authenticated session. Source: <https://supabase.com/docs/guides/database/postgres/row-level-security>.

The Vite 8 build separates React and Supabase vendor code using `build.rolldownOptions.output.codeSplitting`. Vite documents this as the supported chunking option, while Rolldown documents code-splitting groups and their vendor-chunk use case. Sources: <https://vite.dev/guide/build>, <https://rolldown.rs/in-depth/manual-code-splitting>, and <https://rolldown.rs/reference/OutputOptions.codeSplitting>.

The requested `fastapi-secure-headers` package name was unavailable on PyPI during implementation. The backend therefore uses the maintained `secure` ASGI middleware with its strict preset, while CaseOps retains explicit report-only/enforce CSP handling to control the rollout. `secure` documents its FastAPI `SecureASGIMiddleware` integration and policy presets at <https://pypi.org/project/secure/>.

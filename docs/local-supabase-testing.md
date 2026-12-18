# Local Supabase integration testing

This project deliberately refuses to run integration tests against a non-local URL. Do not put production Supabase values in `.env.integration`.

## One-time setup (Windows PowerShell)

1. Open **Docker Desktop** from the Windows Start menu and wait until it says **Engine running**.
2. Open PowerShell in this repository and run:

   ```powershell
   npm install
   npm run supabase:start
   ```

3. Copy the local API URL, anon key, and service-role key printed by the command. Create a local-only `.env.integration` file from `.env.integration.example` and put those three local values there. Do not commit that file.
4. In the Supabase local Studio link printed by the command, create the two test buckets:
   - `catalogue-originals` — **Private**
   - `catalogue-images` — **Public**
5. Reset the disposable local database whenever a clean test state is needed:

   ```powershell
   npm run supabase:reset
   ```

   This applies the repository migrations and `supabase/seed/seed.sql` only to your local Docker database. It does not contact production.
6. Run the real local migration/storage smoke test:

   ```powershell
   Get-Content .env.integration | ForEach-Object { if ($_ -match '^[^#].*=') { $name, $value = $_ -split '=', 2; Set-Item -Path "Env:$name" -Value $value } }
   npm run test:integration
   ```

## Safety checks

- The integration command rejects any host other than `localhost` or `127.0.0.1`.
- `IFC_INTEGRATION_TEST=1` is required to make the test intent explicit.
- Never run `supabase db reset` after linking this folder to the production project.
- Stop the local stack with `npx supabase stop` when finished.

## Current coverage boundary

`npm run test` is unit coverage. `npm run test:integration` is a real local Supabase migration and storage smoke test, and intentionally fails with setup instructions until Docker Desktop is running and local values have been configured.

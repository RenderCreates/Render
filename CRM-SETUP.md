# Render callback form and private CRM

Public website: https://rendercreates.com/
Private CRM: https://rendercreates.com/admin/
The existing GitHub Pages callback form also submits to this backend.

The customer form collects name, brand, phone/email, preferred contact method, selected services, and project brief. A contact consent checkbox is required for submitting a callback request. Continuing to WhatsApp prepares the brief for the visitor to review and send. It does not submit a CRM request.

New leads start as Unlisted. The CRM supports Hot, Cold, and Unlisted status, searchable requests, pagination, internal notes, and safe concurrent updates. Both interfaces support English and Georgian. No customer information is embedded in public files.

## Backend and access

Netlify Functions use Netlify Database with parameterized queries. Schema is deployed from `netlify/database/migrations`; never edit an applied migration. Do not enable direct production writes for personal access tokens.

Configure these two variables as secrets on Netlify, with values only in the production context. The Free plan uses the supported secret scopes Builds, Functions, and Runtime; Post processing is excluded. Scope customization to Functions alone requires a paid plan. The build does not read or expose these secrets:

- `RENDER_ADMIN_PASSWORD_HASH`: a `scrypt$<base64 salt>$<base64 64-byte hash>` string. Derive with Node scrypt using N=32768, r=8, p=1, maxmem=67108864. Use a 16-byte random salt. Never put the raw password in source, builds, or GitHub.
- `RENDER_SESSION_SECRET`: at least 32 characters of cryptographic randomness. Rotating it invalidates all existing sessions.

The admin password is verified only on the server. Session cookies are HttpOnly, Secure, SameSite=Strict and expire after eight hours. Logout revokes the session. Requests are rate limited; changes require same-origin requests and a session CSRF token. Notes are rendered as text, never HTML. Static admin UI may be publicly downloadable; all lead data and mutations require server authentication.

The Netlify publish directory is `dist`; the build allowlists the public assets and admin UI, excluding server code, migrations, tests, deployment state, and secrets. `.netlify` and `dist` are ignored in Git.

## Development and deployment

`npm ci`, `npm test`, `npm run build`.

Tests use a disposable local Postgres engine and a dummy test password, never the live database. Run `npm ci`, `npm audit`, `npm test` and `npm run build` before publishing.

The optional Netlify CLI is excluded from the app dependency tree because its development server and archive utilities had unresolved security advisories. Builds and tests run without it. For local Netlify emulation, use a separately installed, security-reviewed CLI with `netlify dev` and apply migrations only to a local database with `netlify database migrations apply`.

The build generates the homepage Content Security Policy in `dist/_headers`. Review the allowed origins and early inline scripts when adding any integration. Keep secrets in Netlify's function environment. Enable MFA on GitHub, Netlify, the domain registrar and the recovery email account. Keep recovery codes offline.

Netlify is connected to `Vornato/Render` with continuous deployment from `main`, build command `npm run build`, publish directory `dist`, and the functions directory in `netlify.toml`. Production is public; previews require Netlify team login. Preview contexts have no production admin secrets. Add separate test secrets if previews need authenticated CRM testing.

The project uses the existing Netlify Free plan, including its usage limits. No paid plan or add-on is required for this implementation.

Existing website contact links and all portfolio films are preserved. Customers receive no automated email. Enable Netlify Forms detection before deploying. In Forms > Submission notifications, add an email notification for render-callback-alert only, with subject "Render Studio | New callback request". Verify the recipient if prompted. Test with a synthetic alert and confirm delivery. Treat the form notification as an untrusted hint and open https://rendercreates.com/admin/ directly to verify the lead.

The production callback posts only the admin URL and a generated reference after a successful insert. Duplicate request keys skip the alert. Delivery is best effort. Check callback function logs and Forms spam if a saved request has no email.

## Custom domain

`rendercreates.com` is the primary Netlify domain; `www.rendercreates.com` redirects to it. The domain stays registered at Namecheap, using its existing BasicDNS nameservers. HTTPS uses Netlify's free, automatically renewed Let's Encrypt certificate.

Website DNS records: A `@` to `75.2.60.5` and CNAME `www` to `render-studio-creates.netlify.app`. Existing email forwarding MX and SPF records are preserved. No paid hosting, SSL certificate, or DNS upgrade is required.

The GitHub Pages callback endpoint and admin redirect use the custom domain directly. Netlify-hosted pages use same-origin API requests, and admin sessions remain host-only.

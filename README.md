# MR

Minimal ten slot clipboard editor. Pasting or typing saves the active document to Cloudflare D1 after a short debounce. The same slots load in any browser pointed at this deployment.

## Deploy on Vercel

Import this GitHub repository into Vercel. Vercel serves `index.html` and runs `api/documents.js` as a serverless function. No build command is required.

Create a Cloudflare D1 database and set these Vercel Environment Variables for Production (and Preview if needed):

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_D1_DATABASE_ID`
- `CLOUDFLARE_API_TOKEN` — use a Cloudflare API token restricted to D1 edit access for the database account.

The API creates the `documents` table on first request. The app migrates non-empty values from the old browser local storage when the D1 database is empty.

All visitors to a deployment share the same ten documents. Restrict the Vercel deployment to your account if these clipboard contents are private.


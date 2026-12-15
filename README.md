# Merrymaker

A private, account-free Christmas gift exchange built with Next.js, TypeScript, Tailwind CSS, Framer Motion, and Supabase.

## Get started

1. Install Node.js 18.18 or newer.
2. Create a Supabase project.
3. In the Supabase SQL editor, run [`supabase/schema.sql`](./supabase/schema.sql).
4. For local development, copy `.env.example` to `.env.local` and set both values. Keep the service role key server-only; never rename it to a `NEXT_PUBLIC_` variable.
5. In Vercel, open the project's **Settings → Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` — the project URL from Supabase **Project Settings → API**.
   - `SUPABASE_SERVICE_ROLE_KEY` — the service-role/secret key from Supabase **Project Settings → API Keys**. This is a server secret; do not use the anon/publishable key here or expose it in browser code.
   
   Apply them to the environments you use (Production, Preview, and/or Development), then redeploy so the deployment receives the new values.
6. Open `https://<your-vercel-domain>/api/health`. It checks that the environment variables, database tables, and private image bucket are available. Fix any reported check before creating an exchange.
7. Install dependencies and start the app locally:

   ```sh
   npm install
   npm run dev
   ```

8. Visit `http://localhost:3000`.

The app's API uses the Supabase service role on the server. The schema grants this role access to the exchange tables while row-level security remains enabled without public policies; event, participant, and wishlist data is never queried directly from the browser. Wishlist photos are stored in the private `wishlist-images` bucket and exposed using short-lived signed URLs.

Unexpected API failures are logged in Vercel under **Logs → Functions**. The app displays a request reference with server errors so you can match the message to a log entry. The health endpoint never returns environment variable values or database contents.

## Sharing and privacy

- The event code or public event link shows the event name, guest list, and draw status only.
- The organizer link is a private capability link. Anyone holding it can edit participants, draw or reset names, so keep it private.
- Every participant gets an individual invitation link. Its random access token is stored as a hash in Supabase; only that participant's link can reveal their recipient and the recipient's wishlist.
- Organizer and participant invitation links are shown when created. The organizer's browser keeps participant links locally so they can be copied again later on that device. Send each participant their link directly.
- If an organizer link or participant link is lost, create a replacement exchange or contact the organizer; stored token hashes cannot be recovered.

## Project layout

- `src/app/page.tsx` — responsive event setup, organizer and participant experiences.
- `src/app/api/events/` — server-side event, draw, wishlist, and private image endpoints.
- `src/lib/server.ts` — server-only Supabase and token helpers.
- `src/app/globals.css` — theme, responsive layout, and print styles.
- `supabase/schema.sql` — database, storage bucket, security policies, and atomic draw routines.

The exchange needs at least two participants. Participant names are locked after the draw; the organizer can explicitly reset the draw to make changes.

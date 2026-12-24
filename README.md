# Kalendarz 2027

A pink habit calendar running from 23 December 2026 to the end of 2027: healthy food, water, strength and cardio training, sweets, honesty, Spanish, English custom study topics and personal goals. The interface is in Polish.

Static HTML, CSS and JavaScript with no build step. Supabase provides sign-in (password or email link) and per-user storage. Guests can skip sign-in; their data stays in the browser and moves to the account on first sign-in.

On a phone, "Add to home screen" in the browser menu installs it with its own icon.

## Features

- 3D flower that blooms as the day fills up, and a 3D garden for every month.
- Day, goals, calendar and results views, for phones and laptops.
- Daily notes, a calendar-file reminder, and JSON backup and restore.
- Installable, and opens offline in guest mode. No AI services or API keys.

Three.js (MIT) and supabase-js are vendored in `vendor/`.

## Setup

1. Run `supabase/schema.sql` in the Supabase SQL editor.
2. Put the project URL and anon key in `config.js`.
3. Add the site address under Authentication → URL Configuration → Redirect URLs.
4. Serve the folder with any static host, for example `python3 -m http.server`.

## Live

https://kalendarz-2027-six.vercel.app

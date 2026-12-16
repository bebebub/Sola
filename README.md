# SOLA — Satrio & Dela

**Our Family, Our Journey.** A cozy family finance and life-management PWA prototype.

This package is a locally runnable product foundation, not a hosted service. It includes a working browser-based prototype, custom mascot assets, PWA shell, product notes, and a starter Supabase/Postgres schema.

## Run locally

Requirements: a recent browser and Python 3 (no npm packages required for this local preview).

```bash
cd SOLA_Superapp
python3 -m http.server 4173
```

Open <http://localhost:4173>.

On Windows, use:

```powershell
py -m http.server 4173
```

The app uses `localStorage` for the local preview. Data stays in the browser profile and is not synchronized across devices. Use **Settings → Export data** to download a JSON backup. **Reset data demo** restores the sample dataset.

## What's included

- Responsive desktop and mobile dashboard.
- Day and night themes.
- Finance overview, manual income/expense entry, wallet management, budgets, savings goals and installment progress.
- Mission creation and completion with local Personal XP and Family XP.
- Family view, character expressions, simple insight view and activity feed.
- CSV transaction export and JSON data backup.
- PWA manifest and a small offline app shell service worker.
- Six custom 3D-style couple mascot expressions in `assets/mascot/`.
- Supabase starter schema in `supabase/schema.sql`.

## Visual previews

Rendered previews of the current source are included in `docs/previews/`:

- `desktop-day.png` and `desktop-day.pdf`
- `mobile-day.png` and `mobile-day.pdf`

These are visual snapshots of the current dashboard layout. They are not separate concept art.

## Supabase later

1. Create a Supabase project on the Free plan.
2. Open **SQL Editor** and run `supabase/schema.sql` in a fresh project.
3. Configure Auth providers and invite the two family members.
4. Create the family and memberships through a trusted server-side onboarding flow.
5. Add a server-side data adapter and environment variables. Never put the Supabase service-role key in browser code.

The local preview is deliberately decoupled from Supabase. The SQL is a starter schema, not a completed production integration. Before production, tighten role-specific write policies, add RPCs for atomic ledger mutations and XP awards, and test RLS with two separate users.

## Product and design notes

- Day palette: soft ivory, leafy green, warm coral and muted golden accents.
- Night palette: deep green-charcoal surfaces with softened contrast and warm accents.
- Typography: Manrope for display hierarchy and DM Sans for interface/body text.
- Layout uses a restrained 4/8px spacing rhythm, clear alignment, and moderate card density.
- Character art is treated as supporting illustration; financial data remains the primary information layer.

## Known prototype limitations

- Sample amounts and activity are illustrative, not actual financial data.
- The dashboard summary currently aggregates the local transaction collection; period filtering and reconciliation are not yet implemented.
- Wallet transfers, recurring transactions, installment payment schedules, mission recurrence scheduling, approvals and cross-device sync are planned for the connected backend stage.
- XP rules are client-side demo logic only. They must move to trusted server-side functions before multi-user use.
- The service worker caches the application shell only; offline writes and background synchronization are not implemented.
- No bank integration exists. All financial data is entered manually.

## Folder map

```text
SOLA_Superapp/
├── index.html
├── styles.css
├── app.js
├── manifest.webmanifest
├── sw.js
├── assets/
│   ├── icons/
│   ├── illustrations/
│   └── mascot/
├── docs/
└── supabase/
    └── schema.sql
```

### Included visual assets

- `assets/mascot/*.webp`: six cropped character expressions for in-app use.
- `assets/mascot/mascot-expression-sheet.png`: original generated expression sheet for future slicing/animation work.
- `assets/icons/*.svg`: simple editable SOLA line icons.
- `assets/illustrations/family-garden.svg`: cozy family-home environment illustration.

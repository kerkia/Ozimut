# Sharing an analysis with a person

Owner, 2026-12-01: « it would be nice being able to share with a coach too … a "share the analysis with" button, with a field
to enter a name. This then produces a link for the other person to see the analysis … applicable to all analysis types ».
**Change this contract first, then the code** (`functions/_lib/shares.js`, `functions/api/shares/[[path]].js`, the access
checks in `functions/api/analyses/[[path]].js` and `functions/api/mymaps/[[path]].js`, `site/assets/js/sharewith.js`).

## What is shared, by whom

| Kind | `ref` | Who shares | What the person then sees |
|---|---|---|---|
| `run` — a solo analysis (a run of « Mes cartes » of kind solo, drawn or orga) | the run's id | the run's account | that analysis, replayed read-only in « Analyse solo »: its map and its run, nothing else of the library |
| `tr` — one's own track in an event's map analysis | `<analysis>.<circuit>.<uid>` | the track's runner | the analysis's circuits and maps and that track — whatever its visibility (« Seulement moi et mes entraîneurs » included) —, no other runner's track unless the person may open the analysis anyway |
| `an` — a whole event's map analysis | the analysis's id | its organisers | the analysis as any account that may open it (the tracks visible to all; a coach-only track stays its runner's and coaches') |

A person is added **only by an invitation they accept** — never by looking accounts up (a search by name would tell who has an
account): « Partager avec… » asks « Pour qui ? » (a name the sharer types to recognise the invitation, kept with it, never
looked up), makes a link for **one person, used once, valid 7 days** (20 waiting at most a thing shared), shown once to copy or
send by e-mail from the sharer's own mail program (Ozimut sends nothing). The person opens it **with an account** (a visitor is
asked to sign in or create one; the link waits through the sign-in, `ocn.after`); from then on **the account**, not the link,
sees the analysis. Only the token's SHA-256 is kept.

The sharer sees who has access (the account's name, the label typed, since when) and the invitations waiting; takes anyone
back or cancels an invitation at once. The person sees it under « Partagées avec moi » in Coach › Analyses and may stop seeing
it. Nothing is shared with a demo account; nobody shares with themself.

**Personal channels** (heart rate, cadence… kept with a solo analysis only when its runner ticked it): served to the person only
when the invitation said so (« Avec la fréquence cardiaque et les autres mesures », unticked by default; `ch`).

## Storage (R2 only, no migration)

- `ashare/<kind>/<ref>.json` — `{ kind, ref, owner, title, day, people: [{ uid, name, label, ch, at }], invites: [{ id, hash,
  label, ch, created, expires }] }`, written only if nobody wrote meanwhile (`onlyIf`, as the trainings' sign-up).
- `ashare-inv/<hash>.json` — `{ kind, ref, id, expires }`: the invitation found by its token.
- `ashare-to/<uid>/<kind>~<ref>` — empty, custom metadata `{ owner, ownerName, title, day, at }`: what is shared with an account,
  one R2 list (« Partagées avec moi », the analyses' access checks).

Gone with them: a run deleted (`run`), an analysis deleted (`an`, `tr` of it), a track removed (`tr`); an account deleted takes
its `ashare-to/<uid>/` and its place in the records. The administrators see everything as before.

## Routes (`/api/shares`, signed-in accounts)

- `GET /api/shares?kind=&ref=` — the sharer: `{ title, people, invites }` (invites without their hash).
- `POST /api/shares` `{ kind, ref, label, ch }` — the sharer: `{ token, people, invites }`.
- `DELETE /api/shares` `{ kind, ref, uid }` or `{ kind, ref, invite }` — as GET.
- `POST /api/shares/accept` `{ token }` — `{ kind, ref, href, name }`; 410 used, cancelled or expired; 400 `self`; 403 `demo`.
- `GET /api/shares/mine` — `{ items: [{ kind, ref, owner, ownerName, title, day, at, href }] }`.
- `POST /api/shares/leave` `{ kind, ref }` — the person stops seeing it.

Reading what was shared: a run through `GET /api/mymaps/a/<run>` (as `/u/<owner>`: `{ name, maps: [its map with that run] }`),
`/a/<run>/maps/<map>/map|view|thumb`, `/a/<run>/runs/<run>`; `#/analyse-solo?partage=<run>` replays it (nothing kept from
it). An analysis through `/api/analyses/<id>` as usual: `access` opens it for an `an` person, and for a `tr` person in a
mode of its own (`you.shared` "trace": the granted tracks only, no track added, no solo replay).

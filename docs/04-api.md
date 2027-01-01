# 04 — API design

Base path `/api/v1`, JSON only, auth = access cookie unless noted.


Permission shorthand: **M** = group member, **A** = admin or owner, **O** = owner, **C** = resource creator, **E** = leaderboard editor (per edit_mode), **S** = self.

## Auth & users
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/auth/google` | Start login (query `returnTo`) | public |
| GET | `/auth/google/callback` | OAuth callback → cookies → redirect | public |
| POST | `/auth/refresh` | Rotate token pair | refresh cookie |
| POST | `/auth/logout` | Revoke + clear cookies | any |
| POST | `/auth/register` | `{ email, password, locale? }` → 201, sends verification email | public (rate limited) |
| POST | `/auth/login` | `{ email, password }` → cookies; `EMAIL_NOT_VERIFIED` or `INVALID_CREDENTIALS` | public (rate limited by address + email) |
| POST | `/auth/verify-email` | `{ token }` → marks verified, cookies | public |
| POST | `/auth/resend-verification` | `{ email }` → always 204 | public (rate limited) |
| POST | `/auth/forgot-password` | `{ email }` → always 204, sends reset link if the email exists | public (rate limited) |
| POST | `/auth/reset-password` | `{ token, password }` → 204, revokes all sessions | public |
| PATCH | `/me/password` | `{ currentPassword?, newPassword }`; current required when a password exists; revokes other sessions | S |
| GET | `/me` | Current user + preferences + `onboardingDone` | S |
| PATCH | `/me` | handle, display_name, avatar_key, locale, auto_add_to_calendar | S |
| GET | `/me/notification-settings` | One entry per `NotificationType` with `email` + `push`, defaults filled in | S |
| PUT | `/me/notification-settings/:type` | `{ email, push }` upsert | S |
| POST | `/me/setup/:step` | Marks an optional setup step (`calendar`, `availability`) done or skipped; answers the profile | S |
| GET | `/users/handle-available?handle=` | Onboarding check | any |
| GET | `/users/search?q=` | Handle prefix search (for invites), returns id/handle/display_name/avatar | any (rate limited) |
| GET | `/images/search?q=&page=` | Stock photos (Unsplash) for an activity image; the key stays server-side. 503 when no key is configured | any (rate limited) |
| POST | `/images/used` | `{ useToken }`: the download ping Unsplash requires when a photo is picked; best effort | any (rate limited) |
| DELETE | `/me` | Delete account (409 `OWNER_MUST_TRANSFER` if owning groups) | S |
| GET | `/avatars` | Static list of avatar keys (could be a constant in `@bzim/types` instead) | any |

## Groups & membership
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/groups` | My groups with role + counts | any |
| POST | `/groups` | Create (name, description, access) | any |
| GET | `/groups/public?q=&page=` | Public group search | any |
| GET | `/groups/:groupId` | Detail (settings visible to A) | M |
| PATCH | `/groups/:groupId` | name/description/access | A |
| DELETE | `/groups/:groupId` | Delete group | O |
| POST | `/groups/:groupId/join` | Join public group | any |
| GET | `/join/:token` | Resolve invite link → group preview (name, member count) | any |
| POST | `/join/:token` | Join via link | any |
| POST | `/groups/:groupId/invite-link/regenerate` | New token | A |
| GET | `/groups/:groupId/members` | Members with roles | M |
| PATCH | `/groups/:groupId/members/:userId` | role: admin/member (promote/demote) | O |
| DELETE | `/groups/:groupId/members/:userId` | Remove member (A cannot remove A/O) | A |
| POST | `/groups/:groupId/transfer-ownership` | `{ userId }` | O |
| POST | `/groups/:groupId/leave` | Leave (409 if owner) | M (not O) |
| POST | `/groups/:groupId/invites` | `{ handle }` → invite + notification | A |
| GET | `/groups/:groupId/invites` | Pending invites | A |
| DELETE | `/groups/:groupId/invites/:inviteId` | Cancel | A |
| GET | `/invites` | My pending invites | S |
| POST | `/invites/:inviteId/accept` · `/decline` | Respond | invitee |

## Activities & occurrences
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/groups/:groupId/activities?label=&recurring=&weekday=&includeInactive=&sort=` | List with derived label, next occurrence, interest count, `iAmIn`. `sort=newest` (default) or `next` (soonest planned first); finished activities come last in both | M (inactive only A) |
| POST | `/groups/:groupId/activities` | Create | M |
| GET | `/groups/:groupId/activities/:activityId` | Detail incl. interests (users), occurrences | M |
| PATCH | `/groups/:groupId/activities/:activityId` | Edit | C, A |
| DELETE | `/groups/:groupId/activities/:activityId` | Delete | C, A |
| PUT | `/groups/:groupId/activities/:activityId/interest` | Mark myself in | M |
| DELETE | `…/interest` | Remove myself | M |
| PUT | `…/interest/:userId` · DELETE | Mark/unmark another member | A |
| GET | `…/suggestions?memberIds=&from=&weeks=` | Ranked date suggestions (default members = all "in") | M |
| GET | `/groups/:groupId/occurrences?from=&to=` | Planned occurrences across the group in a range (agenda, availability overlay, conflict flags) | M |
| POST | `…/occurrences` | Plan: `{ date, daypart?, startTime?, participantIds[], status? }` (any group member; someone picked who had not said "in" is marked in on the planner's behalf) → `ACTIVITY_PLANNED` to participants. `status: done` records one that already happened: saved as done, no notification or calendar event, 422 `DONE_IN_FUTURE` after today, 409 `ALREADY_DONE` for a one-off that is done (and `ALREADY_OPEN` while it is planned) | C, A |
| PATCH | `…/occurrences/:occurrenceId` | Re-date / participants / status planned→done/cancelled (also done→planned to reopen). Notifications are driven by `occurrence_participants.notified_*`: never-notified rows get `ACTIVITY_PLANNED`, rows notified for different date/daypart/time get `ACTIVITY_RESCHEDULED`, cancel sends `ACTIVITY_CANCELLED` to all notified rows | C, A |
| DELETE | `…/occurrences/:occurrenceId` | Remove | C, A |
| GET | `/occurrences/:occurrenceId/ics?token=` | ICS download via signed token (email button, no login) | signed |

## Availability & calendar
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/groups/:groupId/availability?from=&to=&activityId=` | Day × daypart matrix for group or activity's "in" members; users meta `hasCalendar` | M |
| GET | `/me/availability?from=&to=` | My own computed availability + reasons (calendar/manual/rule) | S |
| GET/PUT/DELETE | `/me/unavailability` (`{ date, daypart, free? }`) | One-off blocks (list in range, add, remove); `free: true` on PUT frees a weekly rule's daypart for that date instead of blocking it, and replaces a block there (and the other way round); refused with 409 `NO_RULE` when no weekly rule makes that daypart busy on that date. Deleting the last rule for a weekday and daypart, or moving it elsewhere, deletes the dates freed from it. `GET /me/availability` marks such dayparts in `freed` | S |
| GET/POST/PATCH/DELETE | `/me/unavailability-rules` | Weekly rules | S |
| GET | `/me/calendar` | Connection status, sources, last sync | S |
| GET | `/me/calendar/connect?scope=read|readwrite&returnTo=` | Start provider OAuth (redirect); `returnTo` is a path to land on afterwards, default the calendar settings; starting marks the calendar setup step seen | S |
| GET | `/calendar/google/callback` | Provider callback → store connection, list calendars, redirect to `/settings/calendar?connected=1` or `?error=` | S (session cookie; the state row must be the caller's) |
| DELETE | `/me/calendar` | Disconnect (revoke, delete events/sources) | S |
| PATCH | `/me/calendar/sources/:sourceId` | enable/disable | S |
| POST | `/me/calendar/sync` | Manual sync now (rate limited: 3 per 5 min; a 429 carries `details.retryAfterSeconds`, as every rate limit does). Connecting and switching a calendar on sync by themselves | S |
| GET | `/me/calendar/events?from=&to=` | My own synced events with titles (for ignore rules); each carries `sourceId` (Google) or `feedId` (a link) | S |
| GET | `/me/calendar/feeds` | My calendar links (task 50): name, host, status, last read; never the link itself | S |
| POST | `/me/calendar/feeds` | `{ url, name? }` add a link (`webcal://` read as https); read at once, 201 with its events stored, else 422 `INVALID_URL`, `UNREACHABLE`, `GONE`, `NOT_A_CALENDAR`, `TOO_LARGE`; 409 `ALREADY_ADDED`, `TOO_MANY`. Rate limited: 10 per hour | S |
| POST | `/me/calendar/feeds/sync` | Read every link again now; answers with all of them (rate limited: 3 per 5 min) | S |
| DELETE | `/me/calendar/feeds/:feedId` | Remove a link and its events | S |
| GET/POST/DELETE | `/me/calendar/ignore-rules` | Ignore by title / series | S |

## Leaderboards
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/groups/:groupId/leaderboards` | List with my-rank summary; private boards only for the people on them | M |
| POST | `/groups/:groupId/leaderboards` | Create; `isPrivate` with `memberIds` (the others on it) and `guestNames` (players without an account), at most 8 people with the creator; 422 `MEMBER_NOT_IN_GROUP`, `TOO_MANY_MEMBERS` | M |
| GET | `/groups/:groupId/leaderboards/:leaderboardId` | Settings + members + editors | M |
| PATCH | `…/:leaderboardId` | Settings (name, description, periods shown, edit mode, editors, sort order) | C, A |
| DELETE | `…/:leaderboardId` | Delete | C, A |
| GET | `…/scores?period=monthly|yearly|total&year=&month=&page=&pageSize=` | Ranked page (cap 500), plus `me` entry with rank | M |
| GET | `…/periods` | Which months/years have data (for pickers) | M |
| POST | `…/members` | `{ userId }` adds a group member; `{ name, avatarKey? }` adds a guest without an account | M |
| DELETE | `…/members/:memberId` | Remove member (history kept) | E, A |
| PUT | `…/members/:memberId/score` | `{ score }` set (current period only) → monthly/yearly/total + history | E, A |
| POST | `…/members/:memberId/score/step` | `{ delta: 1 \| -1 }` one up or down in month, year and all time at once, never below zero; 409 `TIME_BOARD` on a time board | E, A |
| DELETE | `…/members/:memberId/score` | Clear current score (history row with new NULL) | E, A |
| GET | `…/history?page=&pageSize=` | Score history | M |

A private board (task 49) is a 404 on every route for anybody not on it, admins included; for the people on it **C, A** and **E, A** above read "everybody on it". `POST …/members` on a full private board is a 409 `FULL`; taking off the last member with an account is a 409 `LAST_MEMBER`. A private board is never a dashboard widget (422 `TARGET_NOT_FOUND`).

### Dashboard
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/groups/:groupId/widgets` | Ordered widget list with config (no data; widgets fetch their own) | M |
| POST | `/groups/:groupId/widgets` | `{ type, config }` appended at the end | A |
| PATCH | `/groups/:groupId/widgets/:widgetId` | `{ config }` | A |
| DELETE | `/groups/:groupId/widgets/:widgetId` | Remove | A |
| PUT | `/groups/:groupId/widgets/order` | `{ widgetIds[] }` full order; 422 unless it is a permutation of the group's widgets | A |
| POST | `/groups/:groupId/widgets/restore-defaults` | Appends any default widget type that is missing | A |

## Tournaments (M4)
| Method | Path | Purpose | Perm |
|---|---|---|---|
| GET | `/groups/:groupId/tournaments?status=&activityId=` | List. No status: running, then drafts, newest first; `status=finished` is the archive. With `activityId` and no status: that activity's tournaments, any status | M |
| POST | `/groups/:groupId/tournaments` | Create (draft; optional `activityId` of a `tournament`-category activity) | M |
| GET | `…/:tournamentId` | Detail: settings, entries with members, matches (with `isBye` and the viewer's `canReport`), group standings (`qualifies`), winner, and `canManage`, `myEntryIds`, `startProblem` (draft), `canAdvance`, `canFinish`. A knockout draft also has `preview`: every match as the start would draw it from the seeds now, byes through to round 2 | M |
| PATCH | `…/:tournamentId` | Settings. Name and description any time, the rest while a draft (409 `NOT_DRAFT`); settings that do not apply are cleared (players have no team size, a knockout no groups); a new group count deals the groups again by seed | C, A |
| DELETE | `…/:tournamentId` | Delete | C, A |
| POST | `…/entries` | Add an entry: `{ userId }`, `{ name }` (guest) or `{ name?, members: [{ userId } or { name }] }` (team). In a team tournament a single person is a team of one (the people random teams are dealt from). Next seed; in a group stage the group that seed is dealt. Nobody in two entries (409 `ALREADY_IN`) | C, A (draft) |
| POST | `…/entries/:entryId/swap` | `{ withEntryId }`: the two entries trade seed and group, which is what dragging one name onto another in the preview does | C, A (draft) |
| PATCH | `…/entries/:entryId` | Name, members (a player's name follows), seed (moves it; the others shift), group | C, A (draft) |
| DELETE | `…/entries/:entryId` | Remove; the seeds behind it close up | C, A (draft) |
| POST | `…/draw` | `{ teams?: boolean }`, body optional: shuffle the seeds and deal the groups again; with `teams`, first deal everybody into random teams, as many as the team size needs, sizes differing by one at most (422 `TOO_FEW_PEOPLE` under two teams) | C, A (draft) |
| POST | `…/start` | Generate matches (knockout: the bracket with byes through; group stage: every group's round robin), status `running`. 422 with the `startProblem` when it cannot | C, A |
| PUT | `…/matches/:matchId/result` | `{ homeScore, awayScore }`; a side's member while the match has no result, C/A always (also correcting). A knockout winner goes on, a semi-final loser to third place; a knockout cannot end level (422 `DRAW_IN_KNOCKOUT`); a correction that changes the winner after the next match was played is 409 `LATER_PLAYED` | side, C, A |
| DELETE | `…/matches/:matchId/result` | Clear a result (and what followed from it, if nothing later was played) | C, A |
| POST | `…/advance` | Group stage complete → knockout from the standings | C, A |
| POST | `…/finish` | Final played → status `finished`, winner set (an unplayed third-place match does not hold it up) | C, A |

Tournament refusals carry `details.problem`: 409 for timing (`NOT_DRAFT`, `NOT_RUNNING`, `FULL`, `ALREADY_IN`, `NOT_READY`, `LATER_PLAYED`, `NOT_GROUPS`, `GROUPS_UNFINISHED`, `ALREADY_ADVANCED`, `FINAL_UNPLAYED`), 422 for input (`TEAM_SIZE`, `GROUPS`, `POINTS`, `ACTIVITY`, `NOT_A_GROUP_MEMBER`, `TOO_FEW_ENTRIES`, `ADVANCE`, `TOO_FEW_PEOPLE`, `DRAW_IN_KNOCKOUT`), 403 `FORBIDDEN` when somebody other than the organiser or an admin changes, runs or deletes a tournament, or enters a result that is not theirs to enter. Another group's tournament is a 404, like an unknown one.

## Worker (cron) & internal
| Method | Path | Purpose | Perm |
|---|---|---|---|
| POST | `/worker/calendar-sync` | Sync all active calendar connections (M2) | `X-Worker-Token` |
| POST | `/worker/cleanup` | Nightly cleanup (old events, tokens, states, blocks) | `X-Worker-Token` |
| POST | `/worker/occurrence-reminders` | Day-before reminders: every participant of tomorrow's planned occurrences, once (`reminded_at`), type `activity_reminder` on both channels | `X-Worker-Token` |
| GET | `/health` | DB check | public |
| GET | `/me/push-subscriptions` | `{ publicKey, subscriptions }`: the VAPID public key (null when the server has none) and this person's devices | S |
| POST | `/me/push-subscriptions` | `{ endpoint, keys: { p256dh, auth } }` from `PushSubscription.toJSON()`; upsert by endpoint, a shared browser moves to whoever subscribed last | S |
| DELETE | `/me/push-subscriptions/:subscriptionId` | Forget a device (own only) | S |

Pagination contract: every list endpoint shown with `page=` accepts `page` (1-based) and `pageSize` (default 50, max 100); response `{ items, page, pageSize, total, hasMore }`. Leaderboard scores: `total = min(count, 500)`, pages beyond 500 return empty, and the body adds `me: { rank, score } | null`, where `rank` is a string: the position, or `"500+"` when more than `RANK_LIMIT` rows order ahead (the count stops there). Range endpoints (`from`/`to`) are capped at 93 days (422 beyond).

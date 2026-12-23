# Notes for Claude

- UI text is Hungarian; code and comments are English.
- `src/fit/fit.ts` is copied from rumpleristvan/swim-fit-merger; keep fixes in sync between the repos.
- Plans live only in `src/plan/plans.ts`; no other code may depend on a specific plan. The current plan is Hal Higdon – Novice 1, more may follow.
- The stored state and the backup file share one format (`src/plan/state.ts`). Raise its version and convert old data when it changes: users have months of workouts in it.
- The race is never part of the training totals.
- No personal data in the repo: FIT files, backups (`training-plan-tracker-*.json`) and tests/fixtures/personal/ are git-ignored. Tests use synthetic files (tests/helpers/synth.ts).
- Run `npm run typecheck && npm test && npm run build` before pushing; bump the cache name in public/sw.js for UI releases. sw.js may only delete this app's own caches (shared origin).

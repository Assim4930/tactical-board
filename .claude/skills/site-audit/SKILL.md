---
name: site-audit
description: Full periodic security and code check of the Tactical Board app - runs the automatic checks, an OWASP security audit of what changed, and a code review. Use when the user asks for a site check, security scan or periodic review.
---

# Site audit

1. Run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\security-check.ps1 -Quiet` and read
   `storage\logs\security-check-latest.txt` plus the dated log. Any failure is the first finding.
2. Find what changed since the last audit: `git log --oneline` and `git diff <last "Audit:" commit>..HEAD`
   (if there is no such commit, use the first commit). Commit pending work first if the tree is dirty and the user agrees.
3. Security: use the `laravel-owasp-security` skill in audit mode on the changed files. Every new route needs
   `auth` + a policy check (boards answer 404 to non-owners), a throttle on writes, and validation;
   user text must only reach the page through `{{ }}` / `textContent`. Prove a suspected hole with a Pest test
   in `tests/Feature/SecurityTest.php` (in-memory DB, never the real `database/database.sqlite`).
4. Code review: use the `code-review` skill on the same range.
5. Fix what the user approves, run `php artisan test` and `npx vitest run`, then commit with a message
   starting `Audit: <date>` so the next audit knows where to start.
6. Report in Arabic: confirmed issues by severity, hardening ideas, what was checked and found clean.

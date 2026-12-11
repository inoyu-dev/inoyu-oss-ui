# Agent instructions

<!-- local-ci:github-first:start (Local CI Developer Kit 2026-11-29) -->
## CI workflow: GitHub-first with local Studio CI

GitHub repository: `inoyu-dev/inoyu-oss-ui`. GitHub is the source of truth for branches, pull requests, reviews and merging.

- Work on a feature branch. When publication is authorized, push it to a writable GitHub branch or fork and open or update the GitHub PR. Never force-push, and never push directly to the default branch.
- The Mac Studio polls GitHub (about every two minutes) and runs this repository's checks on the exact PR head commit in its local Gitea. No separate Gitea push or local PR is needed, and a `gitea` remote must not become the default push destination.
- Results arrive as a "Local Gitea CI" PR comment and, where permitted, a `local-ci/gitea` commit status. Confirm the reported full SHA equals the current PR head. A missing status is not a pass.
- The Studio manager (GitHub CI page) shows discovery, approvals and the queue, and the Studio's Gitea holds the run logs. Both need NordVPN Meshnet. Check in the manager that discovery is enabled for this repository before relying on CI.
- Revisions from authors who are not owner, member or collaborator need explicit approval of each exact SHA in the manager. Never bypass approval or resource holds.
- On failure, read the linked logs, fix the real cause and push new commits to GitHub. Do not skip checks, and do not edit Gitea's managed `github-ci/**` or `github-ci-base/**` refs or the CI controller repositories.
- CI tests the PR head, not a merge with the latest base; update against the target branch and rerun when that matters. A source-validation-only profile is not a full build and test pass.
- Merge on GitHub only when explicitly authorized, the current head has passed, and GitHub reviews and protections are satisfied. Nothing merges or deploys automatically.
- Never copy Studio credentials to this machine or into this repository.
<!-- local-ci:github-first:end -->

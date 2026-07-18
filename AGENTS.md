# Nearby Agent Collaboration Guide

This file applies to the entire `Nearby` project tree.

## Shared project context

All project planning and technical contracts are stored in `docs/` and are shared by every agent working in this workspace.

Before making project changes, read:

1. `docs/README.md` — project scope, document index, ownership, and collaboration rules.
2. `docs/Architecture.md` — architecture, technology choices, module boundaries, and security requirements.
3. The document relevant to the assigned work:
   - Database work: `docs/Database Design.md`
   - Backend/API work: `docs/API Design.md`
   - Planning, task assignment, or delivery work: `docs/Development Roadmap.md`

## Source of truth

- Architecture decisions: `docs/Architecture.md`
- Database schema, indexes, RLS, and spatial RPCs: `docs/Database Design.md`
- HTTP contracts and error codes: `docs/API Design.md`
- Milestones, dependencies, and task ownership: `docs/Development Roadmap.md`
- Overall scope and document navigation: `docs/README.md`

Do not create competing architecture, database, API, or roadmap documents elsewhere in the project.

## Change rules

- Keep implementation consistent with the shared documents.
- When a task intentionally changes an agreed contract, update the corresponding document in the same change.
- Do not silently rename API fields, database columns, enums, routes, or error codes.
- Database changes must include a migration and relevant RLS/index updates.
- API changes must include validation, authorization, error handling, and tests.
- New scope outside MVP must be added to the roadmap before implementation.
- Never commit secrets, tokens, service-role keys, or real user data.

## Handoff requirements

When handing work to another agent, report:

- Files changed.
- Contract or migration changes.
- Tests and verification completed.
- Remaining risks, blockers, or follow-up work.


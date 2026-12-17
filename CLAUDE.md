# modular_house Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-07-14

## Active Technologies
- TypeScript 5.6, React 18.3 + recharts (admin charts), @radix-ui/react-select, @radix-ui/react-tabs; Express 4 + Prisma 5 + isbot (first-party analytics ingest) (013-panel-phase-2)
- TypeScript 5.6, React 18.3 + react-router-dom 6.28, react-helmet-async 2.0.5, Vite 6.0, @modular-house/ui (shared component library) (008-garden-room-redesign)
- N/A (static content, no database) (008-garden-room-redesign)

- TypeScript 5.6, React 18.3 + `react-helmet-async ^2.0.5`, `react-router-dom ^6.28`, Vite 6.0, pnpm monorepo (007-seo-improvement)

## Project Structure

```text
backend/
frontend/
tests/
```

## Commands

npm test; npm run lint

## Code Style

TypeScript 5.6, React 18.3: Follow standard conventions

## Recent Changes
- 013-panel-phase-2: Cookie notice + first-party analytics pipeline + admin analytics dashboard
- 012-panel-phase-1: Admin panel foundation — design-system port, shell, 2FA login, password reset
- 011-sales-discount: PromoBanner + strikethrough pricing primitives
- 010-house-extensions-redesign: House Extensions marketing page redesign
- 009-about-page: About page content + layout
- 008-garden-room-redesign: Added TypeScript 5.6, React 18.3 + react-router-dom 6.28, react-helmet-async 2.0.5, Vite 6.0, @modular-house/ui (shared component library)

- 007-seo-improvement: Added TypeScript 5.6, React 18.3 + `react-helmet-async ^2.0.5`, `react-router-dom ^6.28`, Vite 6.0, pnpm monorepo
- 006-admin-panel-redesign: Admin panel UX refresh
- 005-seo-maximization: Site-wide SEO metadata + structured data
- 003-ssl-traefik: Traefik reverse proxy with SSL termination
- 002-template-skeleton-integration: Template skeleton integration (iteration 2)
- 001-web-app-skeleton: Initial web app skeleton scaffolding
- 001-template-skeleton-integration: Template skeleton integration (iteration 1)

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

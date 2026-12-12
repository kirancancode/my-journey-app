# Component design proposal

**Status:** Initial proposal; Journey create/list screens implemented

Candidate shared UI components: form field/error summary, date/time input, journey card, empty state, offline/status indicator, confirmation dialog, and accessible loading/error state. Feature screens call use cases through view models/hooks and do not execute SQL. Design tokens and component library are undecided; do not add a UI framework before an approved implementation plan establishes need.

The first slice implements the journey create form, mode selector, journey card, offline status notice, empty state, and loading/error/retry states in `src/features/journeys/`. These are feature-local components; a shared component system is deferred until reuse is demonstrated.

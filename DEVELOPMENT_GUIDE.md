# Development guide

## Before implementation

1. Read the applicable product and architecture specifications.
2. Confirm the feature specification has explicit approval.
3. Resolve open questions that affect the feature or record their bounded assumptions.
4. Follow its task list, interfaces, and acceptance criteria.

## During and after implementation

Keep business logic independent of UI and device services. Persist essential operations locally and transactionally. Add migrations for schema evolution, preserve user data, and validate behavior against the named test scenarios. Update specifications, task status, and the changelog with implementation evidence.

No framework, package manager, or test runner has been selected yet. The initial Journey Management proposal deliberately leaves those implementation choices for the post-approval technical plan.

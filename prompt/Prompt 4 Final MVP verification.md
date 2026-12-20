Perform the final MVP validation for AMANHARINI Workforce OS.

Test the complete user journey:

1. User signs in.
2. User creates a content request.
3. The system creates a structured job.
4. Job is dispatched through the configured orchestration layer.
5. Scriptwriter generates a draft.
6. Draft is saved as a content version.
7. Philosophy Guardian evaluates the draft.
8. Human receives a review request.
9. Human requests a revision.
10. A new content version is created.
11. Human approves the appropriate version.
12. The system records the decision and audit trail.

Verify that:

- Previous content versions are preserved.
- Unapproved content cannot be published.
- AI cannot approve on behalf of humans.
- Failed executions are visible.
- Duplicate events do not corrupt data.
- Product journal data remains inaccessible.
- All required permissions are enforced server-side.

Run available tests and inspect the actual results.

Fix detected problems.

Provide a clear report explaining which scenarios passed, which failed, and which require external services.

Do not report simulated scenarios as successful live integration tests.
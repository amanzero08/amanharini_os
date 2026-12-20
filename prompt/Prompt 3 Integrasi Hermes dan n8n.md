Focus exclusively on the AMANHARINI Workforce OS integration architecture.

Implement and validate real integration boundaries for Hermes Agent and n8n.

Requirements:

1. Server-side Hermes Adapter
2. Authenticated n8n webhook integration
3. Persistent job dispatch
4. Structured agent input
5. Structured agent output validation
6. Execution correlation IDs
7. Job status synchronization
8. Retry and timeout handling
9. Duplicate callback protection
10. Integration health monitoring

Use environment variables for credentials.

Never expose credentials to browser clients.

Use the official Hermes and n8n interfaces compatible with the versions configured in this project.

Do not invent API endpoints.

If credentials or running services are unavailable, implement testable adapters and identify the exact missing configuration.

Ensure the frontend and backend can correctly distinguish between connected, disconnected, and development-mode integrations.

Implement and test the complete workflow:

Create Job
→ Dispatch to n8n
→ Invoke Hermes
→ Validate Result
→ Save Output
→ Update Job
→ Notify User

Keep publication automation disabled.
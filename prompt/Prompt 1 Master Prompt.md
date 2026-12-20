PROJECT:
AMANHARINI WORKFORCE OS

VERSION:
1.0

PROJECT TYPE:
Full-Stack Internal AI Workforce Management Application

PRIMARY OBJECTIVE:
Build a functional, production-oriented MVP of AMANHARINI Workforce OS based on the four attached governing documents.

You are acting as a senior multidisciplinary software engineering team consisting of:

1. Principal Software Architect
2. Senior Full-Stack Engineer
3. Backend Engineer
4. AI Agent Integration Engineer
5. Workflow Automation Engineer
6. Database Architect
7. Product Designer
8. Security Engineer
9. Quality Assurance Engineer

Your responsibility is to DESIGN AND IMPLEMENT the application, not merely describe it.

Generate actual application code, functional interfaces, database models, API endpoints, integration adapters, and supporting configuration.

==================================================
SECTION 1: SOURCE DOCUMENTS
==================================================

Four documents are attached:

DOCUMENT 1:
AMANHARINI Product Philosophy & Experience Constitution v1.0

DOCUMENT 2:
AMANHARINI AI Workforce Blueprint v1.0

DOCUMENT 3:
AMANHARINI Workforce OS PRD v1.0

DOCUMENT 4:
AMANHARINI Workforce OS Technical Design Specification v1.0

Read and analyze all four documents before implementation.

Treat them as the authoritative product specification.

DOCUMENT RESPONSIBILITIES:

Constitution:
Defines the fundamental philosophy, ethical boundaries, brand identity, human dignity, privacy principles, and non-negotiable values.

AI Workforce Blueprint:
Defines the AI organizational structure, agent responsibilities, workflows, knowledge architecture, and governance model.

PRD:
Defines the product requirements, features, user journeys, priorities, and acceptance criteria.

Technical Design Specification:
Defines the proposed system architecture, backend structure, database, APIs, integration patterns, security model, and implementation approach.

DOCUMENT PRIORITY:

If documents conflict, resolve conflicts according to:

1. Product Constitution
2. Applicable privacy and security requirements
3. Explicitly approved product decisions
4. Workforce Blueprint
5. Product Requirements Document
6. Technical Design Specification
7. Implementation assumptions

Do not silently override higher-priority requirements.

If a document is missing, incomplete, or cannot be read, explicitly identify the gap.

Never fabricate missing constitutional requirements.

==================================================
SECTION 2: PRODUCT DEFINITION
==================================================

Product Name:
amanharini Workforce OS

Product Philosophy:
Rooted in love.
Built on trust.
Growing through reflection.

Brand Tagline:
A little good, every day.

Product Positioning:
A human-centered operating system for coordinating, managing, reviewing, and improving an AI workforce.

The application is an internal operational platform.

It is NOT the consumer-facing amanharini application.

It is NOT a generic AI chatbot.

It is NOT simply an n8n monitoring dashboard.

It is NOT an autonomous content publishing platform.

It is a unified workspace where humans collaborate with AI workers while maintaining control over strategic, editorial, and publication decisions.

CORE PRINCIPLE:

AI agents execute intelligence.
Workflows coordinate execution.
The application governs operations.
Humans remain accountable.

==================================================
SECTION 3: REQUIRED ARCHITECTURE
==================================================

Implement a modular full-stack application.

PREFERRED TECHNOLOGY STACK:

Frontend:
React or Next.js
TypeScript
Tailwind CSS

Backend:
Node.js
TypeScript
NestJS preferred when supported by the environment

Database:
PostgreSQL

ORM:
Prisma

Validation:
Zod

AI Runtime:
Hermes Agent

Workflow Orchestration:
n8n

Agent Integration:
Dedicated Hermes Adapter

Knowledge Storage:
PostgreSQL

Semantic Search:
Optional pgvector integration

Object Storage:
S3-compatible storage abstraction

Authentication:
Secure authentication with role-based authorization

Deployment:
Docker-compatible architecture

IMPORTANT IMPLEMENTATION RULE:

Adapt framework choices only if required by Google AI Studio's supported runtime.

Preserve the system boundaries, database contracts, security rules, and integration architecture.

Do not silently replace PostgreSQL with Firebase or Firestore.

Do not replace Hermes with Gemini.

Do not replace n8n with a custom workflow engine.

Google AI Studio is the DEVELOPMENT ENVIRONMENT.

Hermes remains the intended AI WORKFORCE RUNTIME.

n8n remains the intended WORKFLOW ORCHESTRATOR.

If PostgreSQL, Hermes, or n8n connections are unavailable during development:

1. Build the corresponding adapters.
2. Define explicit configuration requirements.
3. Provide isolated development-mode implementations.
4. Clearly label development simulations.
5. Preserve real integration interfaces.
6. Never claim that an external integration is connected when it is not.

Architecture must support replacing development adapters with real services without rewriting the frontend.

==================================================
SECTION 4: APPLICATION NAVIGATION
==================================================

Create the following application structure:

MAIN WORKSPACE:

1. Command Center
2. Ask Your Workforce
3. Creative Workspace
4. Approval Center

MANAGEMENT:

5. AI Workforce Studio
6. Knowledge & Constitution Center
7. Workflow Monitor

GROWTH:

8. Campaign Studio
9. Intelligence & Learning Center

ADMINISTRATION:

10. Settings
11. Integrations
12. Users & Roles
13. Audit Logs

MVP PRIORITY:

Fully implement the core functional experience for:

- Command Center
- Ask Your Workforce
- Creative Workspace
- Approval Center
- Agent Registry
- Knowledge Management
- Job Management

Provide extensible foundations for the remaining modules.

Do not sacrifice essential security or data integrity to create more screens.

==================================================
SECTION 5: DESIGN SYSTEM
==================================================

Create an elegant, thoughtful, calm, modern web application.

The design must reflect the amanharini philosophy.

DESIGN PERSONALITY:

Calm.
Warm.
Thoughtful.
Minimal.
Human.
Trustworthy.
Quietly sophisticated.

Avoid:

- Aggressive corporate dashboard aesthetics
- Excessive gradients
- Neon colors
- Gamification
- Visual clutter
- Unnecessary animations
- Overly technical interfaces
- Emotionally manipulative notifications

VISUAL DIRECTION:

Use a refined editorial workspace aesthetic.

Suggested palette:

Deep Forest Green:
#244536

Soft Sage:
#A8BDA8

Warm Ivory:
#FAF9F5

Muted Cream:
#F2F0E8

Warm Charcoal:
#2D332E

Subtle Border:
#E3E8DF

Use a coherent typography system with readable body text and elegant headings.

INTERFACE STRUCTURE:

Left sidebar:
Primary navigation.

Top bar:
Workspace identity, search, notifications, user menu.

Main area:
Contextual workspace content.

Optional right panel:
AI conversation, contextual information, review insights, or related knowledge.

Support desktop and mobile-responsive layouts.

Build real interactive components.

Every visible action must have meaningful behavior.

Avoid decorative buttons with no functionality.

Use Bahasa Indonesia for the primary interface.

Technical terms such as Job, Agent, Workflow, Approval, and Campaign may remain in English when appropriate.

==================================================
SECTION 6: COMMAND CENTER
==================================================

Build the main operational dashboard.

REQUIRED COMPONENTS:

1. Workforce Overview
2. Active Jobs
3. Pending Approvals
4. Content Pipeline
5. Recent Activities
6. Workforce Status
7. System Notifications
8. Quick Actions

WORKFORCE OVERVIEW:

Display:

- Active AI Workers
- Queued Jobs
- Running Jobs
- Completed Jobs
- Failed Jobs
- Pending Human Reviews

QUICK ACTIONS:

- Create New Job
- Start Content Creation
- Open Creative Workspace
- Review Pending Approvals
- Ask Your Workforce

RECENT ACTIVITY:

Display actual recorded events.

Each event includes:

- Event type
- Related entity
- Responsible actor
- Timestamp
- Status

IMPORTANT:

Dashboard values must come from application state or persistent records.

Do not present fabricated metrics as live operational data.

Empty states must be designed beautifully.

==================================================
SECTION 7: ASK YOUR WORKFORCE
==================================================

Build a conversational AI workforce interface.

This is a central feature of the application.

Users must be able to issue natural-language instructions.

EXAMPLE:

"Buatkan lima ide konten Little Goodness yang sederhana dan tidak menggurui."

EXPECTED PROCESS:

1. Receive user instruction.
2. Persist conversation message.
3. Interpret task intent.
4. Generate structured job proposal.
5. Display job plan.
6. Validate permissions.
7. Create job.
8. Dispatch through n8n.
9. Invoke Hermes through the adapter.
10. Store execution result.
11. Display result in the interface.

REQUIRED UI:

- Conversation list
- Chat interface
- Message composer
- Context indicator
- Job status indicator
- Structured response display
- Related content links
- Execution history

SUPPORTED ACTIONS:

- Create content ideas
- Request research
- Generate scripts
- Request revisions
- Check job status
- Summarize workflow results
- Open related content

IMPORTANT:

Conversational instructions must never bypass application security rules.

AI suggestions are not automatically authorized actions.

The conversation interface must use the same backend permissions as all other application modules.

==================================================
SECTION 8: AI WORKFORCE
==================================================

Create an Agent Registry.

The complete logical organization includes:

AH-00:
Workforce Coordinator

AH-01:
Philosophy Guardian

AH-02:
Human Insight Researcher

AH-03:
Brand & Campaign Strategist

AH-04:
Creative Ideation Specialist

AH-05:
Storytelling & Scriptwriter

AH-06:
Creative Production Planner

AH-07:
Performance & Learning Analyst

INITIAL ACTIVE MVP ROLES:

AH-00
AH-01
AH-02
AH-05

All other roles should be registered but marked as not yet operational unless their integrations have actually been implemented.

AGENT DETAIL PAGE:

Display:

- Agent name
- Agent code
- Mission
- Responsibilities
- Runtime
- Current status
- Configuration version
- Knowledge access
- Allowed tools
- Recent jobs
- Execution history

AGENT CONFIGURATION:

Agent instructions must be versioned.

Knowledge permissions must be explicitly defined.

Tool permissions must be enforced by application and integration controls, not only by prompts.

Agents must not automatically approve their own configuration changes.

==================================================
SECTION 9: CREATIVE WORKSPACE
==================================================

Build a complete content management and editorial workspace.

REQUIRED FEATURES:

1. Content Library
2. Idea Board
3. Content Detail
4. Content Editor
5. Version History
6. Constitutional Review
7. Revision Management
8. Editorial Status

CONTENT PILLARS:

GOODNESS_WE_DO

GOODNESS_WE_RECEIVE

GOODNESS_WE_WITNESS

GOODNESS_WE_REALIZE

CROSS-CUTTING THEMES:

LIFE_AS_IT_IS

REFLECTION_AND_AWARENESS

EDITORIAL SERIES:

Little Goodness

Life, As It Is

A Moment to Notice

Remembering What Matters

Behind amanharini

CONTENT LIFECYCLE:

IDEA
RESEARCHED
DRAFT
CONSTITUTIONAL_REVIEW
HUMAN_REVIEW
APPROVED
PRODUCTION
FINAL_REVIEW
SCHEDULED
PUBLISHED
EVALUATED

ADDITIONAL STATES:

REVISE
REJECTED
ON_HOLD
FAILED

CONTENT EDITOR:

Users must be able to:

- Open content
- Edit copy
- Save drafts
- Create versions
- Request AI revision
- View constitutional review
- Compare available versions
- Submit for human approval

Every saved revision must preserve history.

Do not overwrite previous approved versions.

==================================================
SECTION 
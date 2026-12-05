# New Feature Request Workflow

Read this file at the start of every new feature request, including requests in an existing conversation. Follow it alongside [AGENTS.md](AGENTS.md), [AGENT_RULES.md](AGENT_RULES.md), and applicable scoped rules.

Every new feature MUST go through clarification, UI agreement where applicable, and explicit approval before code changes. This applies to small features as well as large ones. Bug fixes, copy changes, styling adjustments, and maintenance continue to follow the existing task rules; do not use those labels to bypass this workflow when the request introduces new functionality.

## 1. Inspect the Project

- Begin with read-only exploration. Read applicable rules and inspect similar features, available components, data structures, routes, permissions, and relevant tests.
- Follow the project's code discovery, skill activation, installed-version checks, and documentation requirements.
- Discover repository facts yourself rather than asking the user to locate or explain existing code.
- Existing implementations are candidates for reuse, not automatically approved functional or visual references.
- Do not change application code, dependencies, configuration, or database state during clarification and planning.

## 2. Clarify the Feature

- Ask questions before implementation for every new feature request. If the request already provides a complete specification, confirm your understanding rather than inventing additional questions.
- Ask in small, focused groups. Do not repeat questions the user has already answered or ask about facts available in the repository.
- Offer recommendations based on project conventions where they help the user decide. Identify recommendations as proposals until the user accepts them.
- Clarify the following topics when relevant:
    - **Purpose and scope:** the problem, intended users, main workflow, and what is excluded.
    - **Navigation:** Indonesian menu name, menu position or group, Hugeicons icon, page titles, and breadcrumbs.
    - **Data listing:** columns and their order, searchable fields, filter types and options, initial filter values, default sorting, pagination, row actions, and bulk actions.
    - **Forms:** fields, Indonesian labels, input types, required and optional values, defaults, option sources, business validation, and create/edit behavior.
    - **Access:** who may view the feature and perform each action, following the project's permission system.
    - **Important actions:** detail views, deletion, activation, confirmations, and treatment of related records.
    - **Interaction outcomes:** navigation after saving, notifications, empty states, and failure behavior that requires a user decision.
    - **Special capabilities:** uploads, imports, exports, integrations, and background processing only when relevant to the request.
- This checklist guides clarification; it does not require adding every listed capability. Do not invent requirements or expand scope to complete the checklist.
- Do not leave important business decisions as unconfirmed assumptions. Routine technical choices should follow established project conventions.

## 3. Agree on the UI

For features with a user interface, complete this stage before requesting final implementation approval. For features without a UI, explicitly mark this stage as not applicable.

### Reference and Layout

- Read [DESIGN.md](DESIGN.md) and follow the component reuse order in `AGENT_RULES.md`.
- Propose an existing page or component as a reference when suitable, and identify the exact parts to reuse. Obtain the user's agreement; an existing page is not automatically the desired design.
- Agree on the page structure: header, toolbar, search, filter placement, table, pagination, field grouping and order, form width, and primary and secondary action placement.
- Agree on interaction containers and behavior: separate pages, dialogs, or sheets for create/edit/detail; applying and clearing filters; confirmations; and behavior after saving.
- Explain desktop and mobile arrangements, including controls that move or collapse, wide-table handling, and action placement.

### Component Selection

- Identify the application components to reuse, local shadcn primitives to compose, and missing shadcn components that need installation and project customization.
- Explain why any custom primitive is necessary before including it in the proposed UI.
- Follow the project's Base UI, Hugeicons, token, typography, sizing, focus, and no-dark-mode rules. UI approval does not waive those rules.
- Do not ask the user to choose implementation details that project conventions already determine. Ask about the visible behavior and arrangement when a meaningful choice remains.

### Visual Evidence Before Implementation

- **Following an approved reference:** show a screenshot or inspectable preview of the reference and list the proposed differences for the new feature.
- **Introducing a new arrangement:** present desktop and mobile wireframes for approval.
- Present wireframes in the conversation without changing application code. Clearly label them as wireframes, not finished or tested interfaces.
- If the proposed reference cannot be shown, provide desktop and mobile wireframes instead. Do not silently replace visual agreement with prose alone.
- Explain the relevant populated, empty, loading, validation, and error states. Include visual examples when their arrangement differs materially from the agreed reference.
- Functional agreement does not automatically establish UI agreement. Include both in the final specification.

## 4. Present the Final Specification and Plan

Before implementation, present a consolidated summary containing:

- Agreed behavior, navigation, fields, filters, actions, permissions, and scope boundaries.
- Approved UI reference or wireframes, layout decisions, component choices, and responsive behavior.
- Relevant database, backend, frontend, and permission changes, including compatibility or migration considerations when needed.
- Observable acceptance criteria and the tests or checks that will verify the main workflow, validation, and denied access.

Keep the detail proportional to the feature while leaving no important business or UI decisions unresolved. Present the specification in the conversation; this workflow does not require creating an additional specification file for every feature.

## 5. Obtain Explicit Approval

- Ask the user to approve the consolidated specification and implementation plan, including the UI agreement, before changing code.
- Answers to clarification questions, approval of an individual reference, silence, and elapsed time are not final implementation approval.
- Wait for explicit approval. Continue only read-only investigation that does not depend on an unresolved decision while waiting.
- After approval, implement the agreed work through completion without requesting permission again for routine steps already covered by that approval.
- If a new business decision, material scope change, or significant change to the approved layout, component type, or interaction flow becomes necessary, update the affected specification and obtain approval before implementing that change. Unaffected approved work may continue.
- Feature approval does not authorize dependency changes, design-token changes, destructive actions, or unrelated work that requires separate approval under existing project rules.

## 6. Implement and Verify

- Implement the complete approved workflow using existing project conventions, shared components, validation patterns, and permissions.
- Follow the test placement and verification requirements in `AGENT_RULES.md`. Cover the relevant main behavior, validation failures, and access restrictions without weakening existing tests.
- For UI features, inspect the running interface in a browser at desktop and mobile sizes. Compare it with the approved reference or wireframes, including component choices, field and action order, layout, and responsive behavior.
- Check relevant populated, empty, loading, validation, and failure states, as well as keyboard navigation and visible focus.
- Correct deviations from the approved specification before declaring completion. Do not silently substitute a different design because it is easier to implement.
- If browser inspection or another required check cannot run, state what could not be verified and why. Do not claim that visual agreement or full verification has been confirmed without evidence.
- Report the implemented result, checks and outcomes, and remaining limitations according to `AGENT_RULES.md`.

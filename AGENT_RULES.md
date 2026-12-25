# Agent Working Rules

Read this file at the start of every task in this repository, before planning, implementation, review, or verification. These rules supplement `AGENTS.md` and applicable scoped rules; they do not replace them. Apply domain-specific requirements only when the task involves that domain.

## Frontend Test Organization

- All Vitest test files MUST live under `resources/js/tests`.
- Mirror the source directory structure inside the test directory:
    - `resources/js/components/confirm-action.tsx` → `resources/js/tests/components/confirm-action.test.tsx`.
    - `resources/js/components/ui/button.tsx` → `resources/js/tests/components/ui/button.test.tsx`.
    - `resources/js/hooks/use-valibot-form.ts` → `resources/js/tests/hooks/use-valibot-form.test.ts`.
    - `resources/js/schemas/forms.ts` → `resources/js/tests/schemas/forms.test.ts`.
- Do not create colocated `.test.*` or `.spec.*` files, or `__tests__` directories, outside `resources/js/tests`.
- New tests MUST use TypeScript: `.test.ts` for tests without JSX and `.test.tsx` for tests containing JSX.
- Store test-only setup, helpers, mocks, and fixtures under `resources/js/tests`, using dedicated subdirectories when needed. Keep test-only utilities out of production modules.
- Prefer the project's configured import aliases for source imports.
- Before moving existing tests, inspect the test configuration and record which tests are currently discovered.
- When moving tests, update affected imports, discovery patterns, setup paths, and other references. Preserve existing coverage and verify that every moved test is still discovered and passes.
- Do not delete, skip, or weaken tests to make a relocation pass.
- Do not relocate unrelated existing tests during feature work. Treat a full test-directory migration as a separate task unless explicitly included in the request.

## UI Component Selection and Reuse

- For menu icons and destination illustrations, also read `.ai/guidelines/menu-icons.md` and follow its project-specific usage guidance.
- Before creating or modifying any TSX component or page, read `DESIGN.md`, the applicable project rules, and relevant existing components.
- Follow this selection order:
    1. Reuse an existing application component that meets the need.
    2. Compose the interface using local shadcn components imported from `@/components/ui`.
    3. If a suitable shadcn component is missing, add it using the project's established installation process and complete all required project customizations before using it.
    4. Build a custom component only when existing components and their composition cannot reasonably satisfy the requirement.
- Do not manually recreate buttons, inputs, dialogs, selects, dropdowns, or other UI primitives when suitable local components already exist.
- Semantic HTML elements such as `main`, `section`, `form`, and layout containers may be used directly. They do not require shadcn wrappers.
- A custom component should compose existing primitives wherever possible. Briefly explain any necessary custom primitive in the implementation summary.
- Keep the project's Base UI foundation and Hugeicons icon system. Do not introduce another UI primitive library or icon library without approval.
- Follow the existing rules for Base UI's `render` prop and `nativeButton`; do not introduce `asChild`.
- Adding a missing shadcn component does not authorize dependency changes or overwriting customized components. Follow the project's existing approval requirements.

## Design System Compliance

- `DESIGN.md` remains the source of truth for visual specifications, and `resources/css/app.css` remains the source of design tokens.
- Every reused, installed, composed, or custom component MUST follow the project's color, typography, spacing, radius, size, focus, shadow, and interaction rules.
- Default shadcn styles do not override the project's design rules.
- Use existing tokens and typography utilities. Do not introduce hardcoded colors, default Tailwind palette colors, arbitrary font sizes, or new design tokens.
- Do not add dark mode styles, theme providers, or theme controls. Follow the existing approval rule for removing leftover theme code.
- Complete the required component checks, linting, and type checking after adding or changing UI components.

## Composition and Shared Component Boundaries

- Prefer composition over copying components or introducing speculative abstractions.
- Keep page-specific behavior in the page or a feature component.
- Do not add page-specific conditions to shared UI primitives when composition can express the same behavior.
- Extend a shared component only when the requirement belongs to its reusable responsibility. Preserve existing callers and accessibility behavior.
- Extract shared components when there is a concrete reuse need or a clear responsibility boundary, rather than for hypothetical future use.

## Choices for New or Modified Inputs

- Use a simple choice control for fixed sets with at most five options.
- Use a combobox with local search for fixed sets with more than five options, such as religion and relationship.
- Use a remote combobox for data sourced from the database, such as job positions, roles, and accounts. Perform searches on the server with pagination, loading, empty results, failure feedback, and a retry action.
- Preserve the saved option's label even when it is absent from the current search results page. Apply the same pattern to related filters.
- Use Wayfinder and Valibot validation before search requests, including debounced requests. Keep permission checks, data existence checks, and business restrictions on the server.
- Apply these rules to new inputs and inputs being modified. Do not migrate existing forms outside the task's scope.

## Task Scope and Change Discipline

- Keep changes focused on the requested outcome and the supporting work necessary to make it function correctly.
- Do not bundle unrelated refactors, file moves, dependency changes, formatting sweeps, or visual redesigns into the task.
- Follow existing directory structure, naming, and implementation conventions.
- Inspect existing work before editing and preserve unrelated user changes.
- Ask for clarification when an unresolved requirement materially affects behavior, architecture, or compatibility. Resolve routine implementation choices using established project conventions.

## UI States and Interaction Behavior

- Implement the states relevant to the feature: loading or pending, empty results, success feedback, failure feedback, and disabled or unavailable actions.
- Prevent duplicate submissions while a mutation is pending.
- Preserve entered form data after validation or request failures, and allow the user to retry when appropriate.
- Follow the existing Valibot, FormRequest, field-error, and first-invalid-field focus requirements.
- Preserve keyboard access, visible focus, accessible names, and responsive interaction targets.
- Reuse existing project patterns for these behaviors.

## Verification and Completion Reporting

- Run the narrowest meaningful tests covering changed behavior and its important failure modes.
- Styling, layout, and copy-only changes do not require new tests. Perform the relevant visual and static checks instead.
- After moving tests, verify discovery as well as execution.
- Use the verification commands defined by the project. Do not invent script names or claim checks were run without executing them.
- Before reporting completion, summarize what changed and why, which checks were run and their results, any checks that could not run and the reason, and any remaining limitations that affect the requested outcome.
- Do not describe work as fully verified when required checks remain incomplete.

## Release Notes for Every Commit

- Before every commit, including documentation, test, refactor, and tooling commits, resolve the current `app.version` with `php artisan config:show app.version`. Do not infer the version from Git tags, package versions, or the latest release filename. If an approved version change is part of the commit, use the resulting `app.version`.
- Read `resources/releases/{app.version}.md` before preparing the commit. Create the file if it does not exist; maintaining this file is required by this workflow.
- Record the actual additions, changes, and fixes included in that commit. For multiple commits, update the release notes separately for each commit's scope instead of recording all pending work in the first commit.
- Write release notes in Indonesian. Use `## Feature title` followed by bullet points for additions and changes. Put fixes under `### Perbaikan` within the related feature section, before the next `##` heading. Do not collect fixes in a standalone `## Perbaikan` section or add an empty corrections subsection. Follow the existing release format and do not add an introductory paragraph about development history or commit ranges.
- Preserve existing release notes and avoid duplicate entries. Extend an existing item when it already covers the same change, while keeping the new result clear.
- Stage the release-note update together with its related changes and include it in the same commit. Check the staged diff against the notes before committing; do not defer the notes to a later commit.
- Do not change `app.version` solely to write release notes. Version changes require the user's instruction or approval.

## Rule Ownership and Consistency

- Keep each rule in its authoritative location:
    - Visual specifications belong in `DESIGN.md`.
    - Design token definitions belong in `resources/css/app.css`.
    - Agent workflow and code organization rules belong in this file, linked from `AGENTS.md`, or the project's established scoped rule system.
- Reference authoritative rules instead of copying their detailed specifications into multiple files.
- Before adding a rule, check for existing requirements covering the same behavior. Extend the existing rule when appropriate.
- Do not silently resolve conflicting project rules by introducing another competing rule. Identify the conflict and seek clarification when instruction precedence does not resolve it.

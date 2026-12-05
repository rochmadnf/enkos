## Required Reading for Every Task

Before planning, implementing, reviewing, or verifying any task in this repository, read and follow [AGENT_RULES.md](AGENT_RULES.md). Re-read it at the start of each new task, including tasks in an existing conversation. Apply the sections relevant to the task alongside the instructions in this file and any applicable scoped rules. Reading these rules does not authorize unrelated cleanup or migration work.

For every new feature request, also read and follow [FEATURE_WORKFLOW.md](FEATURE_WORKFLOW.md). Complete its clarification and UI agreement stages, then obtain explicit approval of the final specification and implementation plan before changing code.

Before every commit, follow the release-note requirements in [AGENT_RULES.md](AGENT_RULES.md#release-notes-for-every-commit), including reading and updating the release file matching `app.version`.

<laravel-boost-guidelines>
=== foundation rules ===

# Laravel Boost Guidelines

## Foundational Context

This application is a Laravel application running on PHP 8.4. Always use the APIs that match the installed major version of each package — do not assume a version.

Before relying on a package's API, confirm its installed version:

- PHP packages: run `composer show --direct` to list direct dependencies with versions, or `composer show <vendor/package>` for a single package.
- JS packages: check `package.json` for the installed versions.

## Skills Activation

This project has domain-specific skills available in `**/skills/**`. You MUST activate the relevant skill whenever you work in that domain—don't wait until you're stuck.

## Conventions

- You must follow all existing code conventions used in this application. When creating or editing a file, check sibling files for the correct structure, approach, and naming.
- Use descriptive names for variables and methods. For example, `isRegisteredForDiscounts`, not `discount()`.
- Check for existing components to reuse before writing a new one.

## Verification Scripts

- Do not create verification scripts or tinker when tests cover that functionality and prove they work. Unit and feature tests are more important.

## Application Structure & Architecture

- Stick to existing directory structure; don't create new base folders without approval.
- Do not change the application's dependencies without approval.

## Frontend Bundling

- If a frontend change doesn't show in the UI or you get a "Unable to locate file in Vite manifest" error, run `pnpm run build` or ask the user to run `pnpm run dev` or `composer run dev`.

## Documentation Files

- You must only create documentation files if explicitly requested by the user.

=== boost rules ===

# Laravel Boost

## Tools

- Laravel Boost is an MCP server with tools designed specifically for this application. Prefer Boost tools over manual alternatives like shell commands or file reads.
- Use `database-query` to run read-only queries against the database instead of writing raw SQL in tinker.
- Use `database-schema` to inspect table structure before writing migrations or models.
- Use `get-absolute-url` to resolve the correct scheme, domain, and port for project URLs. Always use this before sharing a URL with the user.
- Use `browser-logs` to read browser logs, errors, and exceptions. Only recent logs are useful, ignore old entries.

## Searching Documentation (IMPORTANT)

- Use `search-docs` before changes that depend on Laravel ecosystem APIs, behavior, configuration, or version-specific syntax. Skip it for copy-only edits and other changes where package documentation is irrelevant. Reuse sufficient results already in context instead of searching again.
- Pass a `packages` array to scope results when you know which packages are relevant.
- Use multiple broad, topic-based queries: `['rate limiting', 'routing rate limiting', 'routing']`. Expect the most relevant results first.
- Do not add package names to queries because package info is already shared. Use `test resource table`, not `filament 4 test resource table`.

### Search Syntax

1. Use words for auto-stemmed AND logic: `rate limit` matches both "rate" AND "limit".
2. Use `"quoted phrases"` for exact position matching: `"infinite scroll"` requires adjacent words in order.
3. Combine words and phrases for mixed queries: `middleware "rate limit"`.
4. Use multiple queries for OR logic: `queries=["authentication", "middleware"]`.

## Project Rules

- This project contains committed, area-grouped rules in `.ai/rules` when that directory exists, including path-scoped framework guidelines under `.ai/rules/boost`. Before you enter plan mode or create/edit any file, you MUST first: open @.ai/rules/index.md (it maps file globs to rule files), read every rule file whose globs cover the path(s) in scope, and run `grep -rin 'keyword' .ai/rules` to catch what a path match alone misses. Do not write code until you have read and are following every matching rule. If `.ai/rules` does not exist, continue without it.

## Artisan

- Run Artisan commands directly via the command line (e.g., `php artisan route:list`). Use `php artisan list` to discover available commands and `php artisan [command] --help` to check parameters.
- Inspect routes with `php artisan route:list`. Filter with: `--method=GET`, `--name=users`, `--path=api`, `--except-vendor`, `--only-vendor`.
- Read configuration values using dot notation: `php artisan config:show app.name`, `php artisan config:show database.default`. Or read config files directly from the `config/` directory.

## Tinker

- Execute PHP in app context for debugging and testing code. Do not create models without user approval, prefer tests with factories instead. Prefer existing Artisan commands over custom tinker code.
- Always use single quotes to prevent shell expansion: `php artisan tinker --execute 'Your::code();'`
    - Double quotes for PHP strings inside: `php artisan tinker --execute 'User::where("active", true)->count();'`

=== php rules ===

# PHP

- Always use curly braces for control structures, even for single-line bodies.
- Use PHP 8 constructor property promotion: `public function __construct(public GitHub $github) { }`. Do not leave empty zero-parameter `__construct()` methods unless the constructor is private.
- Use explicit return type declarations and type hints for all method parameters: `function isAccessible(User $user, ?string $path = null): bool`
- Use TitleCase for Enum keys: `FavoritePerson`, `BestLake`, `Monthly`.
- Prefer PHPDoc blocks over inline comments. Only add inline comments for exceptionally complex logic.
- Use array shape type definitions in PHPDoc blocks.

=== deployments rules ===

# Deployment

- Laravel can be deployed using [Laravel Cloud](https://cloud.laravel.com/), which is the fastest way to deploy and scale production Laravel applications.

=== tests rules ===

# Test Enforcement

- Add or update tests for behavior and logic changes when a test provides meaningful regression coverage.
- Pure copy, styling, and layout-only changes do not require new or updated tests.
- When test coverage applies, run the affected tests and ensure they pass.
- Test the changed behavior and its important failure modes, but do not add tests beyond them.
- Read the `testing-best-practices` skill before writing tests.

=== inertia-laravel/core rules ===

# Inertia

- Inertia creates fully client-side rendered SPAs without modern SPA complexity, leveraging existing server-side patterns.
- Components live in `resources/js/pages` (unless specified in `vite.config.js`). Use `Inertia::render()` for server-side routing instead of Blade views.
- ALWAYS use `search-docs` tool for version-specific Inertia documentation and updated code examples.
- IMPORTANT: Activate `inertia-react-development` when working with Inertia client-side patterns.

# Inertia v3

- Use all Inertia features from v1, v2, and v3. Check the documentation before making changes to ensure the correct approach.
- New v3 features: standalone HTTP requests (`useHttp` hook), optimistic updates with automatic rollback, layout props (`useLayoutProps` hook), instant visits, simplified SSR via `@inertiajs/vite` plugin, custom exception handling for error pages.
- Carried over from v2: deferred props, infinite scroll, merging props, polling, prefetching, once props, flash data.
- When using deferred props, add an empty state with a pulsing or animated skeleton.
- Axios has been removed. Use the built-in XHR client with interceptors, or install Axios separately if needed.
- `Inertia::lazy()` / `LazyProp` has been removed. Use `Inertia::optional()` instead.
- Prop types (`Inertia::optional()`, `Inertia::defer()`, `Inertia::merge()`) work inside nested arrays with dot-notation paths.
- SSR works automatically in Vite dev mode with `@inertiajs/vite` - no separate Node.js server needed during development.
- Event renames: `invalid` is now `httpException`, `exception` is now `networkError`.
- `router.cancel()` replaced by `router.cancelAll()`.
- The `future` configuration namespace has been removed - all v2 future options are now always enabled.

=== laravel/core rules ===

# Do Things the Laravel Way

- Use `php artisan make:` commands to create new files (i.e. migrations, controllers, models, etc.). You can list available Artisan commands using `php artisan list` and check their parameters with `php artisan [command] --help`.
- If you're creating a generic PHP class, use `php artisan make:class`.
- Pass `--no-interaction` to all Artisan commands to ensure they work without user input. You should also pass the correct `--options` to ensure correct behavior.

### Model Creation

- When creating new models, create useful factories and seeders for them too. Ask the user if they need any other things, using `php artisan make:model --help` to check the available options.

## APIs & Eloquent Resources

- For APIs, default to using Eloquent API Resources and API versioning unless existing API routes do not, then you should follow existing application convention.

## URL Generation

- When generating links to other pages, prefer named routes and the `route()` function.

## Testing

- When creating models for tests, use the factories for the models. Check if the factory has custom states that can be used before manually setting up the model.
- Faker: Use methods such as `$this->faker->word()` or `fake()->randomDigit()`. Follow existing conventions whether to use `$this->faker` or `fake()`.
- When creating tests, make use of `php artisan make:test [options] {name}` to create a feature test, and pass `--unit` to create a unit test. Most tests should be feature tests.

=== wayfinder/core rules ===

# Laravel Wayfinder

Use Wayfinder to generate TypeScript functions for Laravel routes. Import from `@/actions/` (controllers) or `@/routes/` (named routes).

=== pint/core rules ===

# Laravel Pint Code Formatter

- If you have modified any PHP files, you must run `vendor/bin/pint --dirty --format agent` before finalizing changes to ensure your code matches the project's expected style.
- Do not run `vendor/bin/pint --test --format agent`, simply run `vendor/bin/pint --format agent` to fix any formatting issues.

=== pest/core rules ===

# Pest

- This project uses Pest. Create tests with `php artisan make:test --pest {name}`.
- Do not include the test suite directory in `{name}`. Use `SomeFeatureTest`, not `Feature/SomeFeatureTest`.
- Read the `testing-best-practices` skill for guidance on coverage, naming, structure, dependency isolation, and review.
- Do not delete tests or test files without approval. They are part of the application.

## Running Tests

- Run the narrowest set of tests that covers the change. Pass a file path or `--filter=testName` to `php artisan test --compact`.
- Rerun a test after each change to it.
- Run `vendor/bin/pest` to call the test runner directly. It accepts the same file path and `--filter=testName` arguments.

=== inertia-react/core rules ===

# Inertia + React

- IMPORTANT: Activate `inertia-react-development` when working with Inertia React client-side patterns.

=== sandermuller/laravel-fluent-validation/core rules ===

## FluentRule Validation

- This project uses `sandermuller/laravel-fluent-validation` for type-safe validation rules. Use `FluentRule::` instead of string rules or `Rule::` where possible.
- Add the `HasFluentRules` trait to FormRequests and the `HasFluentValidation` trait to Livewire components.
- Use the native FluentRule method instead of `->rule('string_rule')` when one exists. The skill references list them.
- Available types: `FluentRule::string()`, `integer()`, `numeric()`, `email()`, `date()`, `dateTime()`, `boolean()`, `array()`, `file()`, `image()`, `password()`, `field()`.
- Convenience shortcuts: `FluentRule::url()`, `uuid()`, `ulid()`, `ip()` — shorthand for `FluentRule::string()->url()`, etc.
- `email()` and `password()` use app defaults (`Email::default()`, `Password::default()`). Pass `defaults: false` to opt out.
- `requiredIf`, `requiredUnless`, `excludeIf`, `excludeUnless`, `prohibitedIf` and `prohibitedUnless` accept both `(string $field, ...$values)` and `(Closure|bool)`, so pass the closure directly instead of wrapping it in `Rule::requiredIf()`. The other conditional modifiers have no closure or bool form.
- For converting validation rules, activate the `fluent-validation-optimize` skill which has a complete method reference.
- For Livewire-specific guidance, activate the `fluent-validation-livewire` skill.

</laravel-boost-guidelines>

<!-- DESIGN_RULES_START -->

## Design Rules

### Design system

- `DESIGN.md` (repo root) is the single source of truth for colors, typography, radius, spacing, and component specs. Read it before writing any JSX, CSS, or Tailwind classes.
- `resources/css/app.css` holds all design tokens. Do not rename or remove tokens, and do not add new ones without asking the user.
- Never hardcode hex, `rgb()`, `px` font sizes, or default Tailwind palette colors (`bg-blue-500`, `text-gray-600`, ...). Use tokens only.
- The app has **no dark mode**. Never write `dark:` classes, create a `.dark` block, or add a theme toggle. If leftover theme code already exists (an appearance hook or settings tab, or an inline script that sets the `dark` class in `resources/views/app.blade.php`), tell the user and remove it only with their approval.

#### Tokens available

- Colors (shadcn): `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `muted-foreground`, `accent`, `destructive`, `success`, `warning`, `info`, `border`, `input`, `ring`, `sidebar-*`, `chart-1..5` (each with `-foreground` where applicable).
- Colors (Airbnb extras): `primary-active`, `primary-disabled`, `luxe`, `plus`, `body`, `muted-soft`, `hairline-soft`, `border-strong`, `legal-link`.
- Typography: one utility per DESIGN.md style: `type-rating`, `type-display-xl|lg|md|sm`, `type-title-md|sm`, `type-body-md|sm`, `type-caption`, `type-caption-sm`, `type-badge`, `type-micro-label`, `type-uppercase-tag`, `type-button-md|sm`, `type-link`, `type-nav-link`.
- Shadow: `shadow-float` (the only shadow tier).
- Radius: `rounded-md` = 8px (buttons, inputs), `rounded-xl` = 14px (cards, dialogs), `rounded-full` (pills, orbs, avatars). Never use `rounded-[..px]`.
- Spacing: Tailwind's default 4px scale (`p-1`=4px, `p-2`=8px, `p-4`=16px, `p-6`=24px, `p-8`=32px, `p-12`=48px, `p-16`=64px). No custom spacing tokens.

### Adding shadcn components

Every component added with `pnpm dlx shadcn@latest add <component>` MUST be adjusted to the rules below BEFORE it is used on any page. Components live in `resources/js/components/ui` (alias `@/components/ui`).

#### Required steps after `add`

1. Remove all `dark:` classes (rule 1).
2. Apply sizes, radius, focus, shadow, and typography (rules 2-6).
3. Run the checks in "Verification". Every command must print nothing.
4. Run the lint and typecheck scripts defined in `package.json`.

Do not run `shadcn apply`, or `shadcn add --overwrite` on an already customized component, without the user's approval. Both overwrite customizations. If a component gets overwritten, redo every step above.

#### Project configuration (from `components.json`)

- Style `base-vega` uses **Base UI**, not Radix. Never use `asChild`. Use the `render` prop instead, and add `nativeButton={false}` when the rendered element is not a `<button>`.
  Example with Inertia and Wayfinder (never hardcode URLs; use named routes):
  `<Button render={<Link href={index()} />} nativeButton={false}>View rooms</Button>`
  with `import { Link } from '@inertiajs/react'` and `import { index } from '@/routes/rooms'`.
- Icons: **hugeicons only**. Do not add `lucide-react`. If an added component imports lucide, replace it with the equivalent hugeicons icon. If the hugeicons packages are not installed yet, ask the user before adding them (dependency changes need approval).
- Menus (Dropdown, Select, Popover) use a white `popover` surface with an `accent` (`#f7f7f7`) highlight. Keep this as is; it already matches DESIGN.md.
- Sizes for Select triggers, Tabs, and similar are often written as `data-[size=default]:h-9` / `data-[size=sm]:h-8`. Change the numbers there; do not add a separate `h-*` class.

#### 1. No dark mode

- Delete every `dark:*` token from components (e.g. `dark:bg-input/30`, `dark:border-input`, `dark:hover:bg-accent/50`). Remove only the token; keep the other classes on the same attribute.
- Never create `.dark`, a ThemeProvider, or a theme toggle. Never add `dark:` to new code.
- Keep `@custom-variant dark` in `resources/css/app.css` (it stops `dark:` from following the OS setting).

#### 2. Sizes and radius

| Component                       | Rule                                                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Button default                  | `h-10 px-4 rounded-md type-button-sm` (40px desktop; 44px minimum and `type-button-md` on mobile/touch)        |
| Button sm (pill)                | `h-9 px-3 rounded-full type-button-sm`; 44px minimum on mobile/touch                                           |
| Button icon                     | `size-9 rounded-full` (36px); icon-sm: `size-8 rounded-full` (32px); 44px minimum on mobile/touch              |
| Input, Textarea, Select trigger | `h-11 px-3 rounded-md type-body-md` (44px); Textarea has no fixed height                                       |
| Card, Dialog, Sheet, Popover    | `rounded-xl`; form/card/dialog padding `p-4 md:p-5` (16px mobile, 20px desktop); compact popovers retain `p-4` |
| Badge                           | `rounded-full px-2.5 py-1 type-badge`                                                                          |
| Avatar, orb, circular buttons   | `rounded-full`                                                                                                 |

Primary CTAs use 40px height on desktop, including icon-only create actions (40x40px). Below 768px or on `pointer: coarse` devices, interactive targets must be at least 44x44px; checkbox labels supply the target around the small mark. Input text stays `type-body-md` (16px).
Group spacing is 16px (`gap-4`), table cell padding is 12px (`px-3 py-3`), and both the app header and sidebar header are 64px (`h-16`).
If a component is not in the table and DESIGN.md does not specify its size, keep the shadcn default and mention it in your summary. Do not invent sizes.

#### 3. Color: tokens only

- Use `bg-primary`, `text-primary-foreground`, `text-foreground`, `text-muted-foreground`, `bg-muted`, `border-border`, `bg-destructive`, `bg-luxe`, `bg-plus`, `bg-primary-active`, `bg-primary-disabled`.
- Button variants:
    - default: `bg-primary text-primary-foreground hover:bg-primary-active active:bg-primary-active disabled:bg-primary-disabled disabled:opacity-100`
    - outline: `bg-background text-foreground border border-foreground`, accent background on hover/active, no underline.
    - secondary: `bg-secondary text-secondary-foreground`, transparent border, accent background on hover/active, no underline.
    - semantic variants: `success`, `warning`, `info`, `destructive`; use `appearance="soft"` (default) or `appearance="solid"`. Soft uses a 10% tinted background, 15% on hover/active, and semantic text mixed with 20% foreground for contrast. Solid uses the semantic background, background-token white text, and mixes 15% foreground into the background on hover/active. Warning overrides these defaults: vivid yellow base, foreground-token dark text, solid appearance by default, 15% soft fill (25% on hover/active) when explicitly selected; solid uses full warning fill with 10% foreground mixed into hover/active. Keep text contrast at least 4.5:1.
    - Tooltips are for icon-only buttons. Disable responsive button tooltips whenever their label is visible; observe the inline-block label with ResizeObserver to follow container changes. Do not add duplicate tooltips to text breadcrumb links.
    - Use semantic Button variants instead of repeating color classes in action wrappers. Table edit uses warning, password reset info, delete destructive; activation confirmations use success, deactivation warning. Confirmation submit actions use solid appearance.
    - ghost / link: `text-foreground`, underline on hover, no background
- DESIGN.md does not document hover colors, so hover may reuse the active color.

#### 4. Focus

Focus is a thick ink outline with no glow. Replace every `focus-visible:ring-*` and `focus-visible:border-ring` with:
`focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground`
(1px border + 1px ring = 2px without layout shift).

#### 5. Shadow

- There is exactly one shadow tier: `shadow-float`.
- Use it only on floating surfaces: Popover, DropdownMenu, Select content, HoverCard, and the reservation card.
- Remove every other `shadow-xs|sm|md|lg|xl`. A regular Card is flat with a `border`.
- The modal overlay stays `bg-black/50`.

#### 6. Typography

Replace combinations like `text-sm font-medium` with the `type-*` utilities:

| Role                                                      | Class                               |
| --------------------------------------------------------- | ----------------------------------- |
| Field labels, medium small text                           | `type-caption`                      |
| Small body text, descriptions (`+ text-muted-foreground`) | `type-body-sm`                      |
| Main body text                                            | `type-body-md`                      |
| CardTitle                                                 | `type-title-md`                     |
| DialogTitle, SheetTitle                                   | `type-display-sm`                   |
| Button labels                                             | `type-button-md` / `type-button-sm` |
| Badge                                                     | `type-badge`                        |
| Nav links                                                 | `type-nav-link`                     |

Never use `text-[..px]` or `font-[..]`. The font family comes from the global `font-sans`.

#### Verification (every command must print nothing)

```bash
grep -rn "dark:" resources/js/components/ui
grep -rnE "shadow-(xs|sm|md|lg|xl|2xl)" resources/js/components/ui
grep -rnE "#[0-9a-fA-F]{3,8}\b|(bg|text|border)-(red|blue|gray|slate|zinc|neutral|green|yellow|orange|purple|pink)-[0-9]" resources/js/components/ui
grep -rnE "focus-visible:ring-(2|3)|ring-ring" resources/js/components/ui
grep -rn "lucide-react\|asChild" resources/js/components/ui
```

<!-- DESIGN_RULES_END -->

<!-- CODEGRAPH_START -->

## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.
<!-- CODEGRAPH_END -->

## Form validation and language

- Every form that accepts user input must validate with Valibot before sending a request. Use the shared `useValibotForm` hook for data forms and the shared validation helper for search/filter flows, including debounced requests. Actions without editable input do not require an empty schema.
- Keep server validation in FormRequests using Fluent Validation. Database uniqueness, current data existence, authentication, and authorization remain server checks.
- All user-facing attribute names must use consistent Bahasa Indonesia in labels, placeholders, table headers, tooltips, validation messages, and notifications. Translate Laravel attributes, including wildcard attributes and cross-field comparisons. Keep technical field names, routes, and permission identifiers unchanged.
- Display validation errors beside their fields, focus the first invalid field on submission, and preserve entered data on errors. Use `noValidate` so Valibot controls client-side messages.

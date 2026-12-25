# Enkos Application Menu Icon and Illustration Guidelines

Use these guidelines to choose and apply menu icons and **Soft 3D Skeuomorphic Vector Illustrations** for Enkos transactions, deliveries, inventory, partners, and finance. Follow [DESIGN.md](../../DESIGN.md) and the [application tokens](../../resources/css/app.css) for visual specifications.

## Scope and current implementation

Enkos uses authenticated application navigation configured in `resources/js/navigation.ts`. Its home page is the authenticated Dashboard. These guidelines cover application navigation and cards. An illustration collection in `public/assets/icons/` is not yet available.

- Keep Hugeicons **Free Stroke Rounded** for the sidebar, header, buttons, tables, inputs, and functional controls. Use the installed `@hugeicons/core-free-icons` and `@hugeicons/react` packages.
- Use soft 3D as the direction for destination or category card illustrations when a request specifically includes illustrations. These guidelines do not automatically replace application navigation icons.
- Follow the Hugeicons-only rule in `AGENTS.md`. If an illustration request requires a custom SVG exception, agree on that exception with the user before creating or integrating it.
- Preserve existing Indonesian labels, menu order, Wayfinder routes, permission checks, and active states. Illustration changes must not expand menu access.
- Logos, product photos, employee photos, location photos, payment evidence, and map markers have separate purposes. Replace them only when explicitly included in the task.

For new features or UI changes, follow [FEATURE_WORKFLOW.md](../../FEATURE_WORKFLOW.md), including approval of the specification and implementation plan before changing code.

## Menu meaning map

The icon column records the application configuration when these guidelines were written. `resources/js/navigation.ts` remains the source of truth for active configuration. Illustration concepts are proposals for requests that include approved illustrations; the product statistic assets are documented separately. Menu labels remain in Indonesian to match the UI.

| Current menu label   | Current Hugeicons icon | Destination illustration concept              |
| -------------------- | ---------------------- | --------------------------------------------- |
| Dashboard            | `CircleGaugeIcon`      | Summary panel with a simple chart             |
| Kasir                | `Wallet01Icon`         | Cash register and receipt                     |
| Pengiriman           | `DeliveryTruck01Icon`  | Delivery truck with one package               |
| Tugas saya           | `DeliveryTruck01Icon`  | Task clipboard with a checkmark               |
| Tagihan pengiriman   | `DeliveryTruck01Icon`  | Invoice sheet and small package               |
| Pembelian            | `DeliveryTruck01Icon`  | Goods box and purchase document               |
| Koreksi stok         | `PackageIcon`          | Box with a quantity adjustment marker         |
| Pegawai              | `FileUserIcon`         | Employee identification card                  |
| Mitra                | `HandshakeIcon`        | Simple handshake                              |
| Pengguna             | `UserGroup02Icon`      | Two account profiles                          |
| Peran dan Hak Akses  | `UserKeyIcon`          | Account card and key                          |
| Jabatan              | `Briefcase01Icon`      | Briefcase                                     |
| Lokasi               | `MapsIcon`             | Folded map with a pin                         |
| Produk               | `PackageIcon`          | Product box                                   |
| Pembayaran Mitra     | `Wallet01Icon`         | Wallet and payment checkmark                  |
| Keuangan & Cash Flow | `Wallet01Icon`         | Cash ledger with incoming and outgoing arrows |
| Kas & rekening       | `Wallet01Icon`         | Wallet and bank account card                  |
| Pengaturan           | `Settings02Icon`       | Simple gear                                   |

Some menus currently share icons. This map documents that configuration; assigning distinct icons to every menu is a separate UI change. For new concepts, study the destination and distinguish its main object from neighboring items. Reuse the same illustration for the same meaning, even when its label or display size differs.

When an asset is added, record its filename, meaning, and placements here. Do not list proposed filenames as available assets.

## Product statistic illustrations

Custom soft 3D illustrations are approved for product detail statistics, movement history and opening stock summaries. This is a limited exception to the Hugeicons-only rule. Keep Hugeicons for navigation and functional controls.

The seven illustrations were designed and previewed in VectorCraft. Their editable SVG files live in `resources/js/components/illustrations/product-stats/`, with filenames matching the variants below. The shared `ProductStatIllustration` component in `resources/js/components/product-stat-illustration.tsx` imports those files as static source and renders them inline so their gradients inherit application tokens. Each instance has unique gradient IDs and is decorative to assistive technology. Import this component on other pages when the meaning matches; its `className` prop can adjust the rendered size.

| Card label          | Variant    | Artwork                                 |
| ------------------- | ---------- | --------------------------------------- |
| Isi                 | `filled`   | Pink cylinder                           |
| Kosong              | `empty`    | Silver cylinder                         |
| Bocor               | `damaged`  | Silver cylinder with escaping gas       |
| Dalam perjalanan    | `transit`  | Truck carrying a pink cylinder          |
| Dipinjam dari Mitra | `borrowed` | Cylinder with an incoming arrow (↙)     |
| Dipinjam Mitra      | `lent`     | Cylinder with an outgoing arrow (↗)     |
| Total modal         | `capital`  | Stacked Rausch banknotes and gold coins |

Draw a straight-sided cylinder with rounded shoulders, a wide valve guard on two supports, a small valve in the opening and a flared foot ring. Use photos only for the silhouette. Keep the cylinder generic across product sizes and types. Omit lettering, capacities, weight units, brands and logos. Use thick, rounded, softly shaded diagonal arrows at the lower right.

Use `StockIllustration` to center the 32 × 32 artwork in a 40 × 40 `IconTile`. Use a soft tint for each card in table order (`primary/15`, `foreground/10`, `destructive/15`, `info/15`, `success/15`, `luxe/10`, `warning/20`). Map movement history and opening stock conditions to `filled`, `empty` and `damaged`. Opening stock uses `borrowed` and `lent` on the loan cards and `capital` for total capital. Keep the SVG itself transparent for reuse. The public asset path below applies to standalone illustrations.

Keep a visible Indonesian label alongside the illustration. For another approved placement, pass an existing sizing utility through `className`, such as `size-16`. The component only accepts the seven bundled variants; it does not accept arbitrary SVG markup or URLs.

## Illustration direction

Choose one recognizable main object. Add only the supporting detail needed to distinguish its meaning. Check the silhouette at 32 px before adding fine detail.

- Use rounded forms, natural proportions, a subtle three-quarter view, and lighting from the upper left.
- Create depth with slightly darker side faces and restrained highlights. Avoid glossy plastic reflections, heavy outlines, decorative frames, emoji, and tiny lettering.
- Favor light, neutral surfaces with restrained Rausch accents to match Enkos.
- Keep objects recognizable without relying on color. Do not use warning symbols for ordinary invoices or locks to indicate successful transactions.
- Avoid new decorative shadows. Follow the project's restrictions on `shadow-float` rather than introducing a separate illustration shadow treatment.

### Color roles

Use existing tokens for all materials, including gradient stops and side faces. Transparent token mixtures may provide lighting variation without introducing new tokens or literal colors.

| Illustration part                      | Tokens                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| Brand accents                          | `primary`, `primary-active`, `primary-disabled`                                   |
| Paper and light surfaces               | `background`, `card`, `muted`, `secondary`                                        |
| Dark details and side faces            | `foreground`, `body`, `muted-foreground`                                          |
| Surface separation                     | `border`, `hairline-soft`, `border-strong`                                        |
| Information, warning, success, failure | `info`, `warning`, `success`, `destructive`, only for the matching status meaning |

Do not use semantic colors as arbitrary decoration. Keep `luxe` and `plus` within the contexts defined in `DESIGN.md`. Do not add palettes, tokens, dark mode, or default Tailwind palette classes.

## Start with existing components

| Need                          | Source to inspect                          |
| ----------------------------- | ------------------------------------------ |
| Menu configuration and icons  | `resources/js/navigation.ts`               |
| Desktop and mobile navigation | `resources/js/components/app-sidebar.tsx`  |
| Page heading icon             | `resources/js/components/app-header.tsx`   |
| Sidebar and tooltip behavior  | `resources/js/components/ui/sidebar.tsx`   |
| Summary icon tiles            | `resources/js/components/ui/icon-tile.tsx` |
| Buttons and semantic variants | `resources/js/components/ui/button.tsx`    |

Reuse a suitable component before creating a wrapper. `IconTile` is the existing summary icon container; do not apply illustration styling to all its callers. Do not enlarge every sidebar icon to card illustration size.

Verify new icon names through the Hugeicons MCP server or the installed package exports. Do not guess names, redraw Hugeicons paths, introduce another icon library, or change dependencies without approval.

## SVG assets when approved

Once custom illustrations are approved, save editable assets as `public/assets/icons/<descriptive-kebab-case-name>.svg`. Create that directory when the first asset is needed.

- Use a transparent `viewBox="0 0 128 128"`. Keep the entire object and its strokes inside the canvas.
- Use native paths, shapes, gradients, and transforms. Exclude embedded raster images, fonts, scripts, external references, editor metadata, and unused definitions.
- Render SVGs that use `var(--primary)` or other application tokens inline through a component following project conventions. External SVGs loaded with `<img>` do not inherit the page's CSS variables.
- If an asset must use `<img>`, agree on a token-based export mechanism first. Do not work around the inheritance limit by manually copying hex colors into assets.
- Inspect exported markup and compare illustrations at the same size. Do not replace editable artwork with raster output.

## UI integration

The sizes below describe existing patterns or illustration preview checkpoints. Agree on new application card sizes during the related feature's UI stage.

| Placement                    | Integration                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| Desktop and mobile sidebar   | Preserve Hugeicons `size-5 shrink-0` and the sidebar component's target sizes                          |
| Active menu                  | Preserve `text-primary`, the active surface, and the sidebar's `aria-current` behavior                 |
| Summary tile                 | Reuse `IconTile`: `size-10` container and `size-5` icon                                                |
| Functional controls          | Use Hugeicons in local components; follow `DESIGN.md` for button sizes and variants                    |
| New destination illustration | Check readability at 32, 64, 112, and 128 px; agree on rendered size and spacing before implementation |

The navigation renderer currently reads `item.icon`. Adding an `illustration` property requires a corresponding renderer change and verification of its callers.

Use Wayfinder for links and Base UI's `render` pattern when composing buttons with Inertia Link. Preserve menu permissions on desktop and mobile, including when the sidebar is collapsed.

Icons or illustrations next to visible labels are decorative: use `aria-hidden="true"` for inline SVGs or `alt=""` for images. Icon-only buttons still need Indonesian accessible names. Follow existing tooltip behavior and avoid duplicating visible labels.

Image size does not define the interaction target. Follow `DESIGN.md` and `AGENTS.md` for button dimensions, focus indicators, and minimum touch targets. Respect reduced motion when adding animation.

## Verification appropriate to the change

- [ ] Confirm that each concept matches the destination's purpose, not just its menu label.
- [ ] Compare neighboring icons or illustrations at their actual rendered size. Check visual weight, silhouette, clipping, and color consistency.
- [ ] For new SVG assets, confirm that the artwork remains vector and contains no literal colors or external references.
- [ ] For UI changes, inspect expanded and collapsed desktop navigation and the mobile sidebar. Test long labels, keyboard focus, tooltips, active states, and permission-based access.
- [ ] Confirm that labels, link destinations, menu order, logos, and content outside the task remain consistent with the request.
- [ ] After frontend changes, run `pnpm run lint`, `pnpm run types:check`, Prettier checks on changed files, and `pnpm run build`. Run the component checks in `AGENTS.md` when UI components change.
- [ ] Add or update tests when navigation behavior, permissions, or renderers change, following the `testing-best-practices` skill. Documentation-only or styling-only changes do not require new tests.
- [ ] Run `git diff --check`. For documentation-only changes, check formatting, file references, and consistency with the current implementation.

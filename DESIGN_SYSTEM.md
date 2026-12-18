# Elysium — design conventions

## Shared experience
- Dark, restrained rose-accented shell; monospace navigation and metadata, generous spacing. Each app should have a distinct personality and appropriate typography.
- Home contains pinned shortcuts; Apps is the complete directory. Status is derived from the configured connection. Keep management controls and pinned state consistent.
- Use consistent return-to-Elysium controls on desktop, tablet and mobile. Preserve established route-opening behaviour across device types; external links use separate tabs.
- Prefer ordinary visible tabs, grids and controls over expanding accordion menus. Avoid unnecessary decorative labels and duplicate headings.
- Test touch target sizes, viewport overflow, long labels, empty states and keyboard focus.

- Installed realms use distinct sculpted celestial glass emblems with luminous specular edges and fine orbital motifs on opaque full-bleed dark square icons; browsers use corresponding transparent favicons. The operating system applies icon masks and appearance effects.

## Realm direction
- **Zion** — lunar lavender and Haruki illustrations, production queue, seven-day preview, calendar, creator directory and quick links.
- **Arcadia** — dark green landscape, compact daily check-ins, tracker history strips and a shared Monday-first monthly calendar and compact annual dot grids. Keep missed, unrecorded and numeric zero distinct.
- **Asphodel:** quiet botanical journal, serif writing area, lavender/rose accents, mood dots and selected date. Year sidebar on desktop; dedicated Year view on mobile. No flashlight or partial-text typing effect.
- **Eden:** image-first gallery, uncategorised inbox and boards, accessible viewer with copy/download and easy zoom/drag. Private collections stay private.
- **Asmodeus:** wardrobe, dressing room and identity as separate tabs. Live preview is read-only. Status beside avatar; names below; bio underneath. Visual looks change colours/images only; shared identity changes solely on explicit identity save. Discord import changes appearance only. Keep interface distinct from Discord itself.
- **Chronos:** petrol and brass dial, monthly grid, weekly list, day timeline, clock and agenda with separate Layers controls.
- **Mammon:** compact, precise finance dashboard; separate overview, credit, income/expenses, wallets and audit views. Privacy and clear labels matter more than ornament.
- **Avalon:** reading-focused catalogue with legible covers/titles, stable card alignment and private personal records.

Check the current app for exact implementation; preserve user-approved layout decisions unless the task explicitly changes them.

# Modelens — Mongoose schema visualizer

**Understand the data architecture behind the code your agents write.**

Modelens is a local **Mongoose schema visualizer and MongoDB model explorer** for developers building with coding agents. Turn JavaScript and TypeScript model definitions into an interactive map of collections, fields, and relationships.

**[Try the live demo →](https://modelens.abayoss.workers.dev)**

![Modelens Mongoose schema visualizer showing orders, customers, payments, and relationships](docs/images/modelens-preview.png)

## Why data architecture matters when coding with agents

An agent can work on one feature while its data dependencies span the backend. A new reference, an embedded schema, or a change in model ownership can affect more than the file being edited. Understanding those connections helps you give the agent a better plan and review its work in context.

Modelens makes that context visible. Explore the models around a feature, organize the backend into domains, and inspect the relationships before deciding what to change. After an agent updates your models, restart Modelens to review the resulting architecture.

## Use Modelens in your agent workflow

1. **Map the feature before prompting.** Find the relevant collections, inspect their fields, and follow their references.
2. **Give the agent specific context.** Use the model names, source paths, and relationships you inspected to write a more precise task. Export a focused SVG for architecture discussions.
3. **Review the result across models.** Restart the explorer after code changes, inspect the affected neighbourhood, and check unresolved references alongside the code diff and tests.

## What you can explore

- **Interactive schema diagrams** from Mongoose model source in JavaScript and TypeScript.
- **Collection relationships** derived from `ref` fields, with source and target details.
- **Nested domain groups** to make large backends easier to navigate.
- **Focused neighbourhoods** around a collection, with optional external references, embedded schemas, and enums.
- **SVG exports** for documentation, planning, and review.

Modelens reads source locally without database credentials, a MongoDB connection, or backend execution.

## Browser demo

[Open the live demo](https://modelens.abayoss.workers.dev) to explore the interface in your browser. The [demo source](demo/) is included in this repository.

## Quick start

Requires Node.js 22.13+ and pnpm 11.25+.

```sh
git clone https://github.com/abayoss/Modelens.git
cd Modelens
pnpm install
pnpm dev -- --root /path/to/backend
```

For a backend in a neighbouring folder:

```sh
pnpm dev -- --root ../backend
```

Open the URL printed in the terminal (port 5173 by default). The server binds only to `127.0.0.1`; remote access and non-local Host headers are rejected. `dev` builds the UI before starting. No database connection, Mongoose upgrade, or backend dependency changes are needed. Parsing reads TypeScript/JavaScript source without importing or executing your backend.

Optional flags:

```sh
pnpm dev -- --root ../backend --port 5174
```

Schemas load once at startup. Restart to reload model definitions. There are no file watchers or WebSocket connections. Grouping edits always apply immediately through the local configuration API.

For a prebuilt launch:

```sh
pnpm build
pnpm start -- --root ../backend
```

## Explore

- All collections is the initial view. Embedded definitions and enums are optional layers.
- Click a group to explore it; use its small selection button to combine groups.
- Focus a collection to inspect its neighbourhood. External references can be expanded into the view.
- Hover never hides other cards. Selecting a collection accents its connections.
- Drag to pan; select a collection before dragging to reposition its card. Snap to the grid, arrange, fit, or export the current view to SVG.
- Click a connection to inspect its reference field, target collection, and rules.
- Scope, focus, filters, open details, and camera position are stored in the URL for reloads and sharing.
- Positions are stored separately per project/view in the browser. The default All layout is also stored in the backend's `.modelens/layout.json`.

## Edit the hierarchy

Use **Manage hierarchy** to rename, add, move or delete groups, and bulk-assign collections. Up to three levels are supported. Stable group IDs preserve saved-view keys when labels change. Deleting a group moves its assignments to Ungrouped; it never deletes model files.

Configuration lives in the target backend's `.modelens/groups.json`. This file can be reviewed/shared through Git. Source paths are assignment keys, so embedded definitions inherit their owning model file's group. Newly loaded, unassigned files appear in Ungrouped. Direct JSON edits are picked up on page reload, window focus, or **Reload file** in the editor; no app rebuild is needed.

## Development

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm format
```

```text
src/
  core/       Schema types, Mongoose type normalization, grouping validation
  mongoose/   Static Mongoose source parser
  server/     Local CLI, server and configuration storage
  web/        React + Tailwind canvas and hierarchy editor
tests/        Retained Mongoose/core checks
```

SVG export lives with the canvas.

## Mongoose parser limits

This is an application-schema diagram: Mongoose refs are conventions, not database-enforced foreign keys. Imported/computed schema fragments cannot always be resolved statically. Nested definitions are simplified; unresolved refs remain clearly labelled cards. Custom fragments that cannot be interpreted retain their raw type and display an unknown normalized type. No model files are rewritten by the explorer; only `.modelens` configuration/layout files can be saved through the local app.

## Thanks and acknowledgments

Modelens began as a fork of [Schemat](https://github.com/alirezahamid/schemat) by Ali Reza Hamid. Thank you for the original Mongoose parser, schema representation, and interactive diagram foundation that made this project possible.

The original MIT copyright and permission notice are preserved in [LICENSE](LICENSE). Modelens builds on that foundation with a Mongoose-focused app, configurable grouping, relationship inspection, and its own interface and branding.

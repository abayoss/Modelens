# Modelens

**See how your data connects.**

![Modelens exploring a fictional commerce backend](docs/images/modelens-preview.png)

*Demo with realistic synthetic models; no production data.*

A local visual explorer for Mongoose models. Navigate collections, inspect reference fields and relationships, and organize a large backend into focused, shareable views. Modelens reads your source files without connecting to your database or running your backend.

## Run

Requires Node.js 22.12+ and pnpm 11.25+.

```sh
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

SVG export lives with the canvas. There is no separate rendering package, parser plugin system, snapshot/drift workflow or package-release setup.

## Parser limits

This is an application-schema diagram: Mongoose refs are conventions, not database-enforced foreign keys. Imported/computed schema fragments cannot always be resolved statically. Nested definitions are simplified; unresolved refs remain clearly labelled cards. Custom fragments that cannot be interpreted retain their raw type and display an unknown normalized type. No model files are rewritten by the explorer; only `.modelens` configuration/layout files can be saved through the local app.


## Thanks and acknowledgments

Modelens began as a fork of [Schemat](https://github.com/alirezahamid/schemat) by Ali Reza Hamid. Thank you for the original Mongoose parser, schema representation, and interactive diagram foundation that made this project possible.

The original MIT copyright and permission notice are preserved in [LICENSE](LICENSE). Modelens builds on that foundation with a Mongoose-focused app, configurable grouping, relationship inspection, and its own interface and branding.

# Static Modelens demo

This folder is a ready-to-serve browser demo of the real Modelens interface with 62 fictional collections. The HTML contains the UI, styling, and example models. It has no database connection or backend API. Grouping edits are held in memory; layout and theme preferences use browser storage. Reloading resets the example groups.

## Preview locally

From the repository root:

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory demo
```

Open http://127.0.0.1:8080. The page also works when opened directly as a local HTML file.

## Deploy to Cloudflare

Use this `demo/` folder as the static-assets directory. It is already built; no install command, build command, database, environment variables, or server functions are needed. Keep `_headers`, `THIRD_PARTY_NOTICES.txt`, and `dependency-licenses.json` alongside `index.html`.

An optional Wrangler configuration for Workers Static Assets is included in `demo/wrangler.jsonc`. From the repository root, deploy with:

```sh
npx wrangler deploy --config demo/wrangler.jsonc
```

Deployment and Cloudflare account setup are separate from adding this folder. This change does not deploy the site or change repository visibility.

## Licenses and maintenance

Full app and third-party notices are in `THIRD_PARTY_NOTICES.txt` and embedded in the HTML. `dependency-licenses.json` lists the included package versions and upstream source locations. The ELK source-availability statement and EPL-2.0 text are included; the rest of the included packages use MIT, ISC, or BSD-3-Clause licenses.

The demo bundle disables Zod JIT compilation through its supported `jitless` option so it works with the strict Content Security Policy in `_headers`.

The page is a committed static snapshot. Replacing the app bundle requires refreshing the dependency inventory and notices. Keep the demo restricted to fictional models and keep the notices with every deployed or downloaded copy.

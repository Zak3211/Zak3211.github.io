# Zak3211.github.io

My personal site: a map of my projects, with live, interactive versions of the ones that move.

```sh
npm install
npm run dev
```

## Layout

- `src/content.ts`: every word on the site (areas, projects, links). Edit this to change content.
- `src/graph.ts`: the force-directed map on the home page.
- `src/demos/`: interactive demos. Each one exports a `DemoModule` (see `types.ts`) and is registered in `registry.ts`; it's loaded only when opened, paused when off screen, and can store shareable state in the URL.
- `src/ui/controls.ts`: the small shared control kit used by demo lab panels.

## Adding a demo

1. Create `src/demos/<name>.ts` exporting a default `DemoModule` with `mount(host, opts)`.
2. Add it to `loaders` in `src/demos/registry.ts`.
3. Set `demo: '<name>'` on the project in `src/content.ts`.

Deploys to GitHub Pages on every push to `main`.

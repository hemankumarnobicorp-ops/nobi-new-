# Nobi Corporation website

One-page site with a curved, scroll-driven type animation. Vite, React, TypeScript, GSAP ScrollTrigger and Lenis.

## Run

```
npm install
npm run dev
```

`npm run build` writes the production site to `dist`.

## Where things are

- `src/scenes.ts`: all copy, scroll lengths and motion settings
- `src/warp.ts`: the curve each letter follows
- `src/components/ZoomStage.tsx`: sticky stage and master timeline
- `src/components/Scene.tsx`: one scene
- `src/components/ContactSection.tsx`: contact form. The sending endpoint is still a TODO.

The `.jsx` files in `src` belong to the previous site and are not used.

## Deploy

Import the repository in Vercel. `vercel.json` already holds the build settings.

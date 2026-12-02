# Contributing to DIASHOW

Thanks for your interest in contributing to **DIASHOW**! Whether you want to fix a bug, tune the WebGL optics, or add another iconic 1970s slide projector to the catalog, pull requests are very welcome.

## Local Development

```bash
npm install
npm run dev
```

Before opening a pull request, please make sure typechecking, tests, and the production build pass:

```bash
npm run typecheck
npm test
npm run build
```

## Adding a Classic Projector Model

DIASHOW's projector catalog is modular and designed to grow:

1. **Define the model** in [`src/projectors/models.ts`](./src/projectors/models.ts) following the `ProjectorModel` interface in [`src/projectors/types.ts`](./src/projectors/types.ts) (optics color temperature, lens vignette/aberration, transition profile, mechanical audio timings, and fan character).
2. **Add its silhouette illustration** in [`src/projectors/illustrations.ts`](./src/projectors/illustrations.ts).
3. **Use a tribute name**: To respect trademarks, all built-in projectors use fictionalized tribute names inspired by their hometown and era (for example, `WETZLAR P-250` or `ROCHESTER C-80`).

## Design Philosophy

- **100% local & privacy-first:** No user photos are ever uploaded to a cloud server, and no analytics or tracking cookies are used.
- **Tactile analog feel:** UI controls should feel like Bakelite, brushed aluminum, and warm tungsten glass rather than generic web widgets.

## License

By contributing, you agree that your contributions will be licensed under the [GNU GPLv3](./LICENSE).

# Changesets

This folder is managed by [changesets](https://github.com/changesets/changesets).
`@postrun/js` and `@postrun/react` share one version (see `fixed` in `config.json`).

## Releasing

1. In your pull request, run `pnpm changeset` and pick the bump: `major` for a breaking
   change, `minor` for a new feature, `patch` for a fix. CI fails a pull request that
   changes a package without a changeset. For a change that needs no release, run
   `pnpm changeset --empty`.
2. After the merge to `main`, CI opens a "chore: version packages" pull request with the
   new version and changelog.
3. Merging that pull request publishes both packages to npm.

Never bump a version or run `pnpm release` by hand.

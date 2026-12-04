@AGENTS.md

## Commit and push after every change

After every change, commit and push to `origin` right away, without asking. Commit everything that is pending in the working tree, not only your own edits, split into logical commits by the rules below. Never commit secrets or anything `.gitignore` excludes (such as personal data in `data/`).

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org), written in English:

```
<type>(<module>): <summary>

<optional body: what changed and why>
```

- **type**: one of
  - `feat`: a new feature
  - `fix`: a bug fix
  - `refactor`: a code change that neither fixes a bug nor adds a feature
  - `perf`: a performance improvement
  - `style`: formatting only, no change in behavior
  - `docs`: documentation only
  - `test`: adding or fixing tests
  - `build`: dependencies, package.json, build config
  - `ci`: CI configuration
  - `chore`: maintenance that fits no other type (gitignore, tooling)
  - `data`: refreshed or added research data (`data/`, `sources/`)
  - `revert`: reverts an earlier commit
- **module**: the area touched, such as `forecast`, `salary`, `skill-gap`, `opportunities`, `sources`, `profile`, `ui`, `api`, `schemas`, `deps`. Leave out `(<module>)` only when a change spans the whole app.
- **summary**: imperative mood ("add", not "added"), lowercase, no trailing period, at most 72 characters.
- Add `!` after the module for breaking changes, e.g. `refactor(schemas)!: rename salary fields`, and explain the break in the body.
- One logical change per commit: split unrelated changes into separate commits.

Examples:

```
feat(salary): add take-home calculator with tax brackets
fix(forecast): handle missing quarter in demand trend
data(opportunities): refresh scholarships for sg and tw
chore: ignore personal profile data
build(deps): add zod for schema validation
```

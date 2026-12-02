# Code Style

ESLint enforces the code style, using `@stylistic/eslint-plugin`. The config is in `eslint.config.js` and uses the same rules as `../gimme-frontend`, minus the React ones.

## Rules

| Rule | ✅ Good | ❌ Bad |
|---|---|---|
| Single quotes | `'express'` | `"express"` |
| No semicolons | `const a = 1` | `const a = 1;` |
| 2-space indent | `··return x` | `····return x` |
| Spaces inside braces | `{ nickname }` | `{nickname}` |
| No spaces inside template `${}` | `` `port ${port}` `` | `` `port ${ port }` `` |
| No double spaces | `} else {` | `} else  {` |
| `else` / `catch` on the same line as `}` | `} catch (e) {` | `}`<br>`catch (e) {` |
| Trailing commas in multiline lists | `a,`<br>`b,` | `a,`<br>`b` |

Plus `@eslint/js` and `typescript-eslint` recommended rules (unused variables, `any` misuse, etc.).

## Commands

```bash
npm run lint       # show problems
npm run lint:fix   # auto-fix everything that can be fixed
```

## WebStorm setup (one time)

1. **Ctrl+Alt+S** → Languages & Frameworks → JavaScript → Code Quality Tools → **ESLint**
2. Select **Automatic ESLint configuration**
3. Check **Run eslint --fix on save**

Once this is set up, saving a file (**Ctrl+S**) fixes its style automatically.

⚠️ Avoid WebStorm's own reformat (~~Ctrl+Alt+L~~): it doesn't follow the ESLint rules. See `../gimme-frontend/CODE_STYLE.md` for more hotkeys.

## Note on TypeScript version

`typescript-eslint` supports TypeScript only up to 6.0, so both projects pin `typescript ~6.0.3`. Upgrade both together once `typescript-eslint` supports TS 7.

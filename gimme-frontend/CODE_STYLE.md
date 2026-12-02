# Code Style

ESLint enforces the code style, using `@stylistic/eslint-plugin`. The config is in `eslint.config.js`.

## Rules

| Rule | ✅ Good | ❌ Bad |
|---|---|---|
| Single quotes (JS and JSX attributes) | `'react'`, `path='/'` | `"react"`, `path="/"` |
| No semicolons | `const a = 1` | `const a = 1;` |
| 2-space indent | `··return x` | `····return x` |
| Spaces inside braces | `{ nickname }` | `{nickname}` |
| No double spaces | `} else {` | `} else  {` |
| `else` / `catch` on the same line as `}` | `} catch (e) {` | `}`<br>`catch (e) {` |
| Trailing commas in multiline lists | `a,`<br>`b,` | `a,`<br>`b` |
| Space before `/>` in JSX | `<Layout />` | `<Layout/>` |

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

## WebStorm hotkeys

| Action | Hotkey |
|---|---|
| Fix ESLint problems (on a red/yellow squiggle) | **Alt+Enter** → *Fix ESLint Problems* |
| Next / previous error | **F2** / **Shift+F2** |
| Problems tool window | **Alt+6** |
| Find any action (type "Fix ESLint") | **Ctrl+Shift+A** |
| Optimize imports | **Ctrl+Alt+O** |
| Save all (runs fix on save) | **Ctrl+S** |
| Open terminal (`npm run lint:fix`) | **Alt+F12** |
| Settings | **Ctrl+Alt+S** |
| ⚠️ Avoid: WebStorm's own reformat, which doesn't follow the ESLint rules | ~~Ctrl+Alt+L~~ |

Fix a whole folder: right-click it in the Project tree → **Fix ESLint Problems**.

Tip: to give "Fix ESLint Problems" its own shortcut, go to **Ctrl+Alt+S** → Keymap, search for "Fix ESLint Problems", then right-click → *Add Keyboard Shortcut*.

# Frontend Phase 3 Plan: Shared UI

**Goal:** Give colors, notifications, confirmations and form fields one shared implementation each, without changing how the app looks.

## Global Constraints

- The rendered look does not change. Color tokens keep the exact hex values in use today.
- New files are TypeScript and follow `.cursor/rules/frontend-typescript.mdc`: no `any`, an explicit props interface per component, no `React.FC`, annotated return types.
- Shared code goes to `src/shared/ui`, `src/shared/hooks` and `src/shared/lib`.
- Components are accessible: labels are linked to inputs, errors are linked with `aria-describedby` and `aria-invalid`, and dialogs move focus in and return it on close.
- Lint reports nothing, and tests, typecheck and build pass after every task.

### Task 1: Color tokens and `cn`

**Files:** `tailwind.config.js`, `src/shared/lib/cn.ts` and test, every file with a mapped hex class

**Token map** (literal hex values in the Tailwind config, so that opacity modifiers such as `/50` keep working):

| Token | Hex |
|---|---|
| `surface` | `#1a1a1a` |
| `surface-raised` | `#1f1f1f` |
| `surface-input` | `#262626` |
| `surface-hover` | `#2a2a2a` |
| `line` | `#343434` |
| `line-strong` | `#3a3a3a` |
| `content` | `#f5f5f5` |
| `content-muted` | `#ababab` |
| `content-subtle` | `#6a6a6a` |
| `accent` | `#4ecdc4` |

- [ ] Install `clsx@^2.1` and `tailwind-merge@^2.6`. Add `cn(...inputs)` with a test that a later class overrides an earlier one, including token classes.
- [ ] Replace `[#hex]` arbitrary values with the token in every utility and variant (`bg`, `text`, `border`, `divide`, `placeholder`, `from`, `to`, `ring`, `hover:`, `focus:` and so on), case-insensitively, using a one-off script that is not committed. The token depends only on the hex value, not on the property.
- [ ] Prove that nothing changed: build before and after, and compare the generated CSS declarations with class names mapped through the token table. Explain every difference.
- [ ] Leave rarer hex values alone. Hex values in chart options, inline styles and data stay.
- [ ] Commit: `refactor(frontend): use Tailwind tokens for the shared palette`.

### Task 2: `useNotify` and `useConfirm`

**Files:** `src/shared/lib/apiError.ts`, `src/shared/hooks/useNotify.ts`, `src/shared/ui/ConfirmProvider.tsx`, `src/shared/hooks/useConfirm.ts`, tests, `src/main.jsx`, all callers

**Interfaces:**
- `getErrorMessage(error: unknown, fallback?: string): string`. Handles a string, an RTK Query error (`data` as a string or as an object with `message`), an axios error, an `Error`, and anything else (fallback). It never returns `[object Object]`.
- `useNotify(): { success, error, info, warning }`. `success`, `info` and `warning` take a message; `error(error, fallback?)` uses `getErrorMessage`. The returned object is stable, so it is safe in dependency arrays.
- `useConfirm(): (options: { title, message, confirmText?, cancelText?, tone?: "danger" | "default" }) => Promise<boolean>`. Closing by backdrop, close button or Escape resolves to `false`. A second request while one is open resolves the first to `false`.

- [ ] Tests first, for each interface above.
- [ ] Replace every `enqueueSnackbar` call and every local error-message helper. Message text and variant stay the same where the old call showed readable text.
- [ ] Replace all 19 `window.confirm` calls. Keep the existing message text and give each a short title. Guard against double submission where the action is now asynchronous.
- [ ] `rg "window\.confirm|enqueueSnackbar" src` lists only the shared hook.
- [ ] Commits: `refactor(frontend): shared notifications` and `refactor(frontend): shared confirmation dialog`.

### Task 3: Form fields and `FormSheet`

**Files:** `src/shared/ui/form/*`, `src/shared/ui/Button.tsx` and the other `components/ui` files, `src/components/spending/VendorModal`

**Interfaces:**
- `TextField`, `NumberField`, `SelectField`, `TextareaField`, `DateField`, `CheckboxField`. Props: `name`, `label`, optional `hint`, plus native input props. `SelectField` also takes `options` and an optional `placeholder`. They read `control` from `FormProvider`.
- `FormSheet<Input, Output>`. Props: `form` (the `useForm` result), `onSubmit`, `isOpen`, `onClose`, `title`, `submitText`, `isSubmitting`, optional `size` and `children`. It wraps `BottomSheet`, provides the form context, and renders the Cancel and Save footer. Save submits the form, and Enter in a text input also does. A double click submits once.
- `useZodForm(schema, options)`: `useForm` with `zodResolver`, typed with `z.input` and `z.output`.

- [ ] Install `zod@^4.3`, `react-hook-form@^7` and the latest `@hookform/resolvers` that supports both.
- [ ] `NumberField` keeps the raw string while typing; the schema parses it. An empty value is distinct from zero.
- [ ] Move the `components/ui` files to `src/shared/ui` as TypeScript, along with `BottomSheet`, `DeleteConfirmationModal` and `Modal`. Merge the two `Modal` components if their output allows it. Build the new fields on the existing field markup so that the look is unchanged.
- [ ] Tests with Testing Library: label and error links, submit with parsed output, no submit when invalid, focus on the first invalid field, reset when the edited record changes.
- [ ] Convert `VendorModal` as the reference form, with its schema and schema tests beside it. Later forms copy its shape.
- [ ] Commits: `refactor(frontend): move shared UI to TypeScript`, `feat(frontend): form fields built on React Hook Form and Zod`, `refactor(spending): convert the vendor form`.

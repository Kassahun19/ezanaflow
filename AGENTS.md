<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (EzanaFlow)

- Stack is TanStack Start + the user's own Supabase project (not Lovable Cloud), not the Next.js/Express/Prisma/Redis stack the brief names. Why: the user chose their own Supabase; map brief concepts onto server functions and Supabase tables. The `drizzle/` folder is a leftover and is not the schema source.
- Social sign-in calls `supabase.auth.signInWithOAuth` directly, never the Lovable broker. Why: the broker does not serve user-managed Supabase.
- Public pages wrap their content in `SiteLayout` (src/components/site/site-layout.tsx); no pathless layout for them. Why: `index.tsx` must stay the only file claiming `/`.
- Plan prices and limits live only in `src/lib/plans.ts` until billing moves them to a table; never repeat the numbers in page copy. Why: one source for prices.
- Colors, gradients, shadows and fonts are tokens in `src/styles.css`; the navy hero/footer use the `navy-*` tokens. Why: light and dark themes must both hold.
- Theme is the `dark` class on `<html>`, stored under `ezanaflow-theme` and applied by the inline script in `__root.tsx`. Why: avoids a flash of the wrong theme.
- Dashboard figures come from database rows only; no sample numbers. Why: brief forbids mock data.
- Every table carrying tenant data has an `organization_id` and policies checked through a security-definer membership function kept in the `private` schema. Why: strict tenant isolation without recursive policies, and the helpers must not be callable through the API.

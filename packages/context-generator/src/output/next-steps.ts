import type { IModel } from "../model/model.ts";

export function nextSteps({ context, plural, web }: IModel): string {
  return `Created the context "${context.kebab}". Next:

1. Create its migration, read it and apply it:
     pnpm --filter @repo/api db:migration:create
     pnpm --filter @repo/api db:migrate
2. Start the apps: pnpm dev
${
  web === undefined
    ? ""
    : `3. Translate the names of the entity and of its fields, which are as you wrote
   them, in apps/web/src/contexts/${context.kebab}/i18n/es.json
4. Open http://localhost:5173/${plural.kebab}
`
}`;
}

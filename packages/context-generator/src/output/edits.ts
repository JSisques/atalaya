import { GeneratorError, type IEdit } from "../model/model.ts";

/** Adds the import after the last one, or before everything. */
function addImport(content: string, statement: string): string {
  const imports = [
    ...content.matchAll(/^import\s[^;]*?from\s+["'][^"']+["'];\n/gm),
  ];
  const last = imports.at(-1);
  if (last === undefined) return `${statement}\n\n${content}`;
  const end = last.index + last[0].length;
  return `${content.slice(0, end)}${statement}\n${content.slice(end)}`;
}

/** Adds an item at the end of the list or object that `opening` starts. */
function addItem(
  content: string,
  path: string,
  opening: RegExp,
  close: "]" | "}",
  item: string,
): string {
  const start = opening.exec(content);
  const end = start
    ? content.indexOf(`${close};`, start.index + start[0].length)
    : -1;
  if (start === null || end === -1) {
    throw new GeneratorError(
      `Cannot edit ${path}: its list is not where it was`,
    );
  }
  const before = content.slice(0, end).trimEnd();
  // A comment or the opening takes no comma.
  const lastLine = before.slice(before.lastIndexOf("\n") + 1);
  const comma = /(^|[[{,])\s*(\/\/.*)?$/.test(lastLine) ? "" : ",";
  return `${before}${comma}\n  ${item},\n${content.slice(end)}`;
}

/** Imports the module of a context in `contexts.module.ts`. */
export function contextsModuleEdit(context: {
  kebab: string;
  pascal: string;
}): IEdit {
  const path = "apps/api/src/contexts/contexts.module.ts";
  const name = `${context.pascal}Module`;
  return {
    path,
    apply: (content) =>
      addImport(
        addItem(
          content,
          path,
          /const CONTEXT_MODULES(?:: Type\[\])?\s*=\s*\[/,
          "]",
          name,
        ),
        `import { ${name} } from "./${context.kebab}/${context.kebab}.module";`,
      ),
  };
}

/** Adds the router of a context to the ones that tRPC serves. */
export function appRouterEdit(
  key: string,
  router: string,
  module: string,
): IEdit {
  const path = "apps/api/src/app-router.constants.ts";
  return {
    path,
    apply: (content) =>
      addImport(
        addItem(
          content,
          path,
          /const APP_ROUTER\s*=\s*\{/,
          "}",
          `${key}: ${router}`,
        ),
        `import { ${router} } from "${module}";`,
      ),
  };
}

/** Adds the route of a screen inside the layout of the web app. */
export function appRouteEdit(
  route: string,
  screen: string,
  module: string,
): IEdit {
  const path = "apps/web/src/app.tsx";
  return {
    path,
    apply: (content) => {
      // Without the example, the layout can be left without routes.
      const layout = /<Route element=\{<RootLayout \/>\}\s*(\/?)>/;
      const match = layout.exec(content);
      if (match === null) {
        throw new GeneratorError(
          `Cannot edit ${path}: it has no route of RootLayout`,
        );
      }
      const [tag, closed] = match;
      const added = `<Route element={<RootLayout />}>
<Route path="${route}" element={<${screen} />} />${closed ? "\n</Route>" : ""}`;
      return addImport(
        content.replace(tag, () => added),
        `import { ${screen} } from "${module}";`,
      );
    },
  };
}

/** Joins the texts of a context in `i18n.ts`, under its name. */
export function i18nEdit(context: { kebab: string; camel: string }): IEdit {
  const path = "apps/web/src/i18n.ts";
  return {
    path,
    apply: (content) =>
      ["en", "es"].reduce((edited, language) => {
        const name = `${context.camel}${language === "en" ? "En" : "Es"}`;
        return addImport(
          addItem(
            edited,
            path,
            new RegExp(`const ${language}\\s*=\\s*\\{`),
            "}",
            `${context.camel}: ${name}`,
          ),
          `import ${name} from "@/contexts/${context.kebab}/i18n/${language}.json";`,
        );
      }, content),
  };
}

/** The text of the error of an id without a row, in each language. */
export function notFoundEdits(constant: string, words: string): IEdit[] {
  const texts = {
    en: `This ${words} no longer exists.`,
    // Without the name of the entity, whose gender is not known.
    es: "Este elemento ya no existe.",
  };
  return Object.entries(texts).map(([language, text]) => {
    const path = `apps/web/src/shared/i18n/${language}.json`;
    const wrong = () =>
      new GeneratorError(`Cannot edit ${path}: it has no "errors"`);
    return {
      path,
      apply: (content) => {
        let shared: { errors?: Record<string, string> };
        try {
          shared = JSON.parse(content) as typeof shared;
        } catch {
          throw wrong();
        }
        if (typeof shared.errors !== "object") throw wrong();
        const errors = { ...shared.errors, [`${constant}_NOT_FOUND`]: text };
        shared.errors = Object.fromEntries(
          Object.entries(errors).sort(([a], [b]) => (a < b ? -1 : 1)),
        );
        return `${JSON.stringify(shared, null, 2)}\n`;
      },
    };
  });
}

import { sequence, defineMiddleware } from "astro:middleware";

// Required by `i18n.routing: "manual"` in astro.config.mjs: the build fails without a middleware file.

const i18nMiddleware = defineMiddleware(async (_context, next) => {
  return next();
});

export const onRequest = sequence(i18nMiddleware);

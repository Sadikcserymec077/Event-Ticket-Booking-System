import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';

function parseWithSchema(
  schema: ZodTypeAny,
  input: unknown,
  onSuccess: (parsed: unknown) => void,
  next: NextFunction
): void {
  void schema
    .parseAsync(input)
    .then((parsed) => {
      onSuccess(parsed);
      next();
    })
    .catch(next);
}

/**
 * Validates `req.body` against the supplied Zod schema, replaces `req.body`
 * with the sanitized parsed output (trimmed/normalized fields, unknown keys
 * stripped), and forwards validation failures to `errorHandler`.
 */
export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    parseWithSchema(
      schema,
      req.body,
      (parsed) => {
        req.body = parsed;
      },
      next
    );
  };
}

/**
 * Validates `req.query` against the supplied Zod schema and stores the typed,
 * parsed output on `req.validatedQuery` without mutating `req.query`.
 */
export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    parseWithSchema(
      schema,
      req.query,
      (parsed) => {
        req.validatedQuery = parsed;
      },
      next
    );
  };
}

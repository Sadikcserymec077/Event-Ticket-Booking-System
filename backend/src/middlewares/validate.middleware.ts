import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';

/**
 * Validates `req.body` against the supplied Zod schema, replaces `req.body`
 * with the sanitized parsed output (trimmed/normalized fields, unknown keys
 * stripped), and forwards validation failures to `errorHandler`.
 */
export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    void schema
      .parseAsync(req.body)
      .then((parsedBody) => {
        req.body = parsedBody;
        next();
      })
      .catch(next);
  };
}

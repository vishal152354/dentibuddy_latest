import type { VercelRequest, VercelResponse } from '@vercel/node';
import app from '../server/index.js';

// A single catch-all function that forwards every /api/* request to the same Express app
// used in local/Docker dev (server/index.ts), so the two never drift apart. This also keeps
// the project within the Hobby plan's 12-function limit regardless of how many routes exist.
export default function handler(req: VercelRequest, res: VercelResponse) {
  app(req as any, res as any);
}

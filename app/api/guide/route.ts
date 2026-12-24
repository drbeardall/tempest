import { createGuideHandler } from '../../../core/server-guide';

// Server configuration is intentionally read only by this route, never a NEXT_PUBLIC variable.
export const runtime = 'nodejs';
export const POST = createGuideHandler(() => ({
  apiKey: process.env.ANTHROPIC_API_KEY,
  model: process.env.ANTHROPIC_MODEL,
  accessToken: process.env.VEYENTRA_GUIDE_ACCESS_TOKEN,
  apiVersion: process.env.ANTHROPIC_API_VERSION,
  workspaceId: process.env.ANTHROPIC_WORKSPACE_ID,
}));

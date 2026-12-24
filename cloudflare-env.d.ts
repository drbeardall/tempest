/** Optional deployment binding. The app never writes health records to D1. */
declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
  }
}

// OpenNext adapter config for Cloudflare Workers.
// Docs: https://opennext.js.org/cloudflare/caching
//
// - incrementalCache (R2): stores ISR pages (/, /about/price, /about/reports
//   use `revalidate`) and the fetch() data cache (`next: { revalidate }`).
// - queue (Durable Object): required for time-based revalidation (`revalidate`).
// No tag cache: the app never calls revalidateTag()/revalidatePath() at runtime.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";

export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
});

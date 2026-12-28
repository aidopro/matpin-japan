declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    COMMUNITY_SECRET?: string;
    SOURCE_SHEET_URL?: string;
    MATPIN_ORIGIN?: string;
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    MODERATOR_EMAIL?: string;
    BUCKET?: R2Bucket;
  }
}

import { NextRequest, NextResponse } from "next/server";

/**
 * Newsletter signup → Firebase Realtime Database `biweekly-report/email-list`.
 *
 * Uses the Realtime Database REST API (a plain `fetch` POST — the REST
 * equivalent of the SDK's `push()`), unauthenticated exactly like the previous
 * client-SDK call, so the database security rules see the same request.
 *
 * Why not the `firebase` SDK: it keeps a WebSocket open and reuses it across
 * requests. Cloudflare Workers tie I/O to the request that created it, so a
 * shared connection is unreliable there (workerd warns about cross-request
 * promises). A stateless fetch works the same on Vercel and Workers.
 * https://firebase.google.com/docs/reference/rest/database
 */
const DB_PATH = "biweekly-report/email-list";

function getEmailListUrl(): URL {
  const databaseURL = process.env.NEXT_FIREBASE_DATABASE_URL;
  if (!databaseURL) {
    throw new Error(
      "Firebase configuration is incomplete. Please check NEXT_FIREBASE_DATABASE_URL."
    );
  }
  // Keep any query string (the local emulator needs `?ns=<namespace>`).
  const url = new URL(databaseURL);
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/${DB_PATH}.json`;
  return url;
}

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json(
        { success: false, error: "Email is required" },
        { status: 400 }
      );
    }

    const res = await fetch(getEmailListUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email,
        subscribedAt: new Date().toISOString(),
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Firebase REST ${res.status}: ${await res.text()}`);
    }

    return NextResponse.json({
      success: true,
      message: "Newsletter subscription completed successfully!",
    });
  } catch (error) {
    console.error("Newsletter subscription error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "An error occurred while processing your subscription.",
      },
      { status: 500 }
    );
  }
}

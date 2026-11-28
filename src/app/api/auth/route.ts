import { NextRequest, NextResponse } from "next/server";
import { extractBearerToken, getAuthenticatedUser, getSupabaseConfig } from "@/lib/services/supabase";

type AuthMode = "signin" | "signup" | "refresh" | "signout";

export async function GET(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json({ configured: false, user: null }, { headers: { "Cache-Control": "no-store" } });
  }
  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json({ configured: true, user: null }, { headers: { "Cache-Control": "no-store" } });
  }
  const user = await getAuthenticatedUser(config, token);
  if (!user) {
    return NextResponse.json(
      { configured: true, user: null, error: "Session expired or invalid." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json({ configured: true, user }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json(
      {
        error:
          "Cloud account persistence is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Request body is required." }, { status: 400 });
  }

  const payload = body as { mode?: unknown; email?: unknown; password?: unknown; refreshToken?: unknown };
  const mode = payload.mode;
  if (!isAuthMode(mode)) {
    return NextResponse.json({ error: "mode must be 'signin', 'signup', 'refresh', or 'signout'." }, { status: 400 });
  }

  if (mode === "signout") {
    const token = extractBearerToken(request);
    if (token) {
      await fetch(`${config.url}/auth/v1/logout`, {
        method: "POST",
        headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }).catch(() => undefined);
    }
    return NextResponse.json({ signedOut: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (mode === "refresh") {
    if (typeof payload.refreshToken !== "string" || !payload.refreshToken.trim()) {
      return NextResponse.json({ error: "refreshToken is required." }, { status: 400 });
    }
    try {
      const response = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: config.anonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: payload.refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      const result = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (!response.ok || typeof result?.access_token !== "string") {
        return NextResponse.json({ error: "Session refresh failed. Please sign in again." }, { status: 401 });
      }
      const userObj = (result.user ?? {}) as { id?: unknown; email?: unknown };
      return NextResponse.json(
        {
          accessToken: result.access_token,
          refreshToken: typeof result.refresh_token === "string" ? result.refresh_token : null,
          user: {
            id: typeof userObj.id === "string" ? userObj.id : "",
            email: typeof userObj.email === "string" ? userObj.email : "",
          },
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    } catch {
      return NextResponse.json({ error: "Authentication service is temporarily unavailable." }, { status: 503 });
    }
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 6 || password.length > 128) {
    return NextResponse.json({ error: "Password must be between 6 and 128 characters." }, { status: 400 });
  }

  const endpoint =
    mode === "signup"
      ? `${config.url}/auth/v1/signup`
      : `${config.url}/auth/v1/token?grant_type=password`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { apikey: config.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const result = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) {
      const msg =
        typeof result?.error_description === "string"
          ? result.error_description
          : typeof result?.msg === "string"
            ? result.msg
            : typeof result?.message === "string"
              ? result.message
              : "Authentication failed.";
      return NextResponse.json({ error: msg }, { status: response.status >= 500 ? 503 : 401 });
    }

    const accessToken = typeof result?.access_token === "string" ? result.access_token : null;
    const refreshToken = typeof result?.refresh_token === "string" ? result.refresh_token : null;
    const userObj = (result?.user ?? result ?? {}) as { id?: unknown; email?: unknown };

    return NextResponse.json(
      {
        accessToken,
        refreshToken,
        confirmationRequired: mode === "signup" && !accessToken,
        user: {
          id: typeof userObj.id === "string" ? userObj.id : "",
          email: typeof userObj.email === "string" ? userObj.email : email,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Authentication service is temporarily unavailable." }, { status: 503 });
  }
}

function isAuthMode(value: unknown): value is AuthMode {
  return value === "signin" || value === "signup" || value === "refresh" || value === "signout";
}

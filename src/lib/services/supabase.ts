import type { NextRequest } from "next/server";
import type { AuthUser, HouseholdProfile } from "@/lib/types";

export type SupabaseConfig = {
  url: string;
  anonKey: string;
};

export type HouseholdRow = {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  house_type: HouseholdProfile["houseType"];
  cooking_fuel: HouseholdProfile["cookingFuel"];
  commute_mode: HouseholdProfile["commuteMode"];
  language: HouseholdProfile["language"];
  members?: {
    id: string;
    age_group: HouseholdProfile["members"][number]["ageGroup"];
    vulnerability_flags: HouseholdProfile["members"][number]["vulnerabilities"];
  }[];
};

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  return { url, anonKey };
}

export function extractBearerToken(request: NextRequest): string | null {
  const value = request.headers.get("authorization");
  const token = value?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;
  if (!token) return null;
  const config = getSupabaseConfig();
  if (config && token === config.anonKey) return null;
  return token;
}

export async function getAuthenticatedUser(config: SupabaseConfig, token: string): Promise<AuthUser | null> {
  try {
    const response = await fetch(`${config.url}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const user = (await response.json()) as { id?: unknown; email?: unknown };
    if (typeof user.id !== "string" || !user.id) return null;
    return { id: user.id, email: typeof user.email === "string" ? user.email : "" };
  } catch {
    return null;
  }
}

export function mapHouseholdRow(row: HouseholdRow): HouseholdProfile {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    houseType: row.house_type,
    cookingFuel: row.cooking_fuel,
    commuteMode: row.commute_mode,
    language: row.language,
    members: (row.members ?? []).map((member) => ({
      id: member.id,
      ageGroup: member.age_group,
      vulnerabilities: member.vulnerability_flags ?? [],
    })),
  };
}

export async function fetchUserHousehold(
  config: SupabaseConfig,
  token: string,
  userId: string
): Promise<{ ok: true; profile: HouseholdProfile | null } | { ok: false; status: number }> {
  const query = new URLSearchParams({
    select: "id,name,city,latitude,longitude,house_type,cooking_fuel,commute_mode,language,members(id,age_group,vulnerability_flags)",
    owner_id: `eq.${userId}`,
    limit: "1",
  });
  const response = await fetch(`${config.url}/rest/v1/households?${query}`, {
    headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return { ok: false, status: response.status };
  const rows = (await response.json()) as HouseholdRow[];
  return { ok: true, profile: rows[0] ? mapHouseholdRow(rows[0]) : null };
}

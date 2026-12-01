import { NextResponse } from "next/server";
import type { z } from "zod";
import { getCurrentUser, type PublicUser } from "./session";

export function jsonError(
  error: string,
  status: number,
  extra?: Record<string, unknown>
): NextResponse {
  return NextResponse.json({ error, ...extra }, { status });
}

export async function requireUser(): Promise<
  { user: PublicUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: jsonError("Authentication required.", 401),
    };
  }
  return { user, error: null };
}

export async function requireRole(
  roles: Array<PublicUser["role"]>
): Promise<
  { user: PublicUser; error: null } | { user: null; error: NextResponse }
> {
  const auth = await requireUser();
  if (auth.error) return auth;

  if (!roles.includes(auth.user.role)) {
    return {
      user: null,
      error: jsonError("Insufficient permissions for this action.", 403),
    };
  }
  return { user: auth.user, error: null };
}

export async function requireAdmin(): Promise<
  { user: PublicUser; error: null } | { user: null; error: NextResponse }
> {
  return requireRole(["ADMIN"]);
}

export function assertOwnership(
  ownerId: string,
  user: PublicUser
): NextResponse | null {
  if (user.role === "ADMIN" || ownerId === user.id) {
    return null;
  }
  return jsonError("Forbidden: you do not own this resource.", 403);
}

export async function parseBody<
  TOut,
  TDef extends z.ZodTypeDef = z.ZodTypeDef,
  TIn = unknown,
>(
  request: Request,
  schema: z.ZodType<TOut, TDef, TIn>
): Promise<{ data: TOut; error: null } | { data: null; error: NextResponse }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      data: null,
      error: jsonError("Invalid JSON request body.", 400),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      data: null,
      error: jsonError(
        parsed.error.issues[0]?.message || "Invalid request payload.",
        400,
        {
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        }
      ),
    };
  }

  return { data: parsed.data, error: null };
}

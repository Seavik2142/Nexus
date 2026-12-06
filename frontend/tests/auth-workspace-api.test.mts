import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import {
  ApiError,
  authApi,
  getAuthToken,
  resetApiBaseUrl,
  setApiBaseUrl,
  setAuthToken,
  setUnauthorizedHandler,
  workspacesApi,
} from "../src/lib/api.ts";

interface SessionRecord {
  id: number;
  token: string;
  userId: number;
  revoked: boolean;
  expired: boolean;
}

interface WorkspaceRecord {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  owner_id: number;
  memberIds: Set<number>;
}

let server: http.Server;
let sessions: Map<string, SessionRecord>;
let workspaces: Map<number, WorkspaceRecord>;
let nextSessionId = 1;
let nextWorkspaceId = 1;

function sendJson(
  res: http.ServerResponse,
  status: number,
  body: unknown,
): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

async function readJsonBody(
  req: http.IncomingMessage,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function authenticate(
  req: http.IncomingMessage,
  res: http.ServerResponse,
): SessionRecord | null {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";

  if (!token) {
    sendJson(res, 401, {
      message: "Authentication required.",
      code: "unauthenticated",
    });
    return null;
  }

  const session = sessions.get(token);
  if (!session) {
    sendJson(res, 401, {
      message: "Invalid session token.",
      code: "invalid_session",
    });
    return null;
  }

  if (session.revoked) {
    sendJson(res, 401, {
      message: "Session has been revoked.",
      code: "session_revoked",
    });
    return null;
  }

  if (session.expired) {
    sendJson(res, 401, {
      message: "Session has expired.",
      code: "session_expired",
    });
    return null;
  }

  return session;
}

describe("Frontend auth & workspace API client integration", () => {
  before(async () => {
    sessions = new Map();
    workspaces = new Map();

    server = http.createServer(async (req, res) => {
      const method = req.method ?? "GET";
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const path = url.pathname;

      if (method === "POST" && path === "/api/v1/auth/login") {
        const body = await readJsonBody(req);
        if (
          body.email !== "seavik@nexus.dev" ||
          body.password !== "secret-pass"
        ) {
          sendJson(res, 401, {
            message: "Invalid email or password.",
            code: "invalid_credentials",
          });
          return;
        }
        const token = `nxs_test_token_${nextSessionId}_${"a".repeat(32)}`;
        const record: SessionRecord = {
          id: nextSessionId++,
          token,
          userId: 1,
          revoked: false,
          expired: false,
        };
        sessions.set(token, record);
        sendJson(res, 200, {
          data: {
            user: { id: 1, name: "Mao Seavik", email: "seavik@nexus.dev" },
            token,
            session: {
              id: record.id,
              name: "web",
              ip_address: "127.0.0.1",
              user_agent: "node-test",
              is_current: true,
              is_active: true,
              last_used_at: new Date().toISOString(),
              expires_at: new Date(Date.now() + 86_400_000).toISOString(),
              revoked_at: null,
              created_at: new Date().toISOString(),
            },
          },
        });
        return;
      }

      const active = authenticate(req, res);
      if (!active) return;

      if (method === "GET" && path === "/api/v1/auth/me") {
        sendJson(res, 200, {
          data: {
            user: {
              id: active.userId,
              name: "Mao Seavik",
              email: "seavik@nexus.dev",
            },
            session: {
              id: active.id,
              name: "web",
              ip_address: "127.0.0.1",
              user_agent: "node-test",
              is_current: true,
              is_active: true,
              last_used_at: new Date().toISOString(),
              expires_at: new Date(Date.now() + 86_400_000).toISOString(),
              revoked_at: null,
              created_at: new Date().toISOString(),
            },
            workspaces: [],
          },
        });
        return;
      }

      if (method === "POST" && path === "/api/v1/auth/refresh") {
        active.revoked = true;
        const rotated = `nxs_rotated_${nextSessionId}_${"b".repeat(32)}`;
        const nextRecord: SessionRecord = {
          id: nextSessionId++,
          token: rotated,
          userId: active.userId,
          revoked: false,
          expired: false,
        };
        sessions.set(rotated, nextRecord);
        sendJson(res, 200, {
          data: {
            user: {
              id: active.userId,
              name: "Mao Seavik",
              email: "seavik@nexus.dev",
            },
            token: rotated,
            session: {
              id: nextRecord.id,
              name: "web",
              ip_address: "127.0.0.1",
              user_agent: "node-test",
              is_current: true,
              is_active: true,
              last_used_at: new Date().toISOString(),
              expires_at: new Date(Date.now() + 86_400_000).toISOString(),
              revoked_at: null,
              created_at: new Date().toISOString(),
            },
          },
        });
        return;
      }

      if (method === "POST" && path === "/api/v1/auth/logout") {
        active.revoked = true;
        res.writeHead(204);
        res.end();
        return;
      }

      if (method === "POST" && path === "/api/v1/workspaces") {
        const body = await readJsonBody(req);
        const id = nextWorkspaceId++;
        const name = String(body.name ?? "Untitled");
        const ws: WorkspaceRecord = {
          id,
          name,
          slug: name.toLowerCase().replace(/\s+/g, "-"),
          description: body.description ? String(body.description) : null,
          owner_id: active.userId,
          memberIds: new Set([active.userId]),
        };
        workspaces.set(id, ws);
        sendJson(res, 201, {
          data: {
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            description: ws.description,
            owner_id: ws.owner_id,
            role: "owner",
            members_count: ws.memberIds.size,
            issues_count: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        });
        return;
      }

      if (method === "GET" && path === "/api/v1/workspaces") {
        const visible = [...workspaces.values()]
          .filter((ws) => ws.memberIds.has(active.userId))
          .map((ws) => ({
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            description: ws.description,
            owner_id: ws.owner_id,
            role: "owner",
            members_count: ws.memberIds.size,
            issues_count: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));
        sendJson(res, 200, { data: visible });
        return;
      }

      const wsMatch = path.match(/^\/api\/v1\/workspaces\/(\d+)$/);
      if (method === "GET" && wsMatch) {
        const ws = workspaces.get(Number(wsMatch[1]));
        if (!ws) {
          sendJson(res, 404, { message: "Workspace not found." });
          return;
        }
        if (!ws.memberIds.has(active.userId)) {
          sendJson(res, 403, {
            message: "You do not have access to this workspace.",
            code: "workspace_forbidden",
          });
          return;
        }
        sendJson(res, 200, {
          data: {
            id: ws.id,
            name: ws.name,
            slug: ws.slug,
            description: ws.description,
            owner_id: ws.owner_id,
            role: "owner",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        });
        return;
      }

      sendJson(res, 404, { message: "Not found" });
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });

    const address = server.address() as AddressInfo;
    setApiBaseUrl(`http://127.0.0.1:${address.port}/api/v1`);
  });

  after(async () => {
    resetApiBaseUrl();
    setAuthToken(null);
    setUnauthorizedHandler(null);
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  beforeEach(() => {
    sessions.clear();
    workspaces.clear();
    setAuthToken(null);
    setUnauthorizedHandler(null);
  });

  it("authenticates, manages workspaces, rotates sessions, and denies revoked tokens", async () => {
    const unauthorizedEvents: ApiError[] = [];
    setUnauthorizedHandler((err) => unauthorizedEvents.push(err));

    const login = await authApi.login({
      email: "seavik@nexus.dev",
      password: "secret-pass",
    });

    assert.equal(login.user.email, "seavik@nexus.dev");
    assert.equal(getAuthToken(), login.token);

    const createdWorkspace = await workspacesApi.create({
      name: "Product Eng",
      description: "Core workspace",
    });
    assert.equal(createdWorkspace.slug, "product-eng");
    assert.equal(createdWorkspace.role, "owner");

    const listed = await workspacesApi.list();
    assert.equal(listed.length, 1);

    // Rotate session token and prove previous token is immediately revoked.
    const previousToken = login.token;
    const rotated = await authApi.refresh();
    assert.notEqual(rotated.token, previousToken);
    assert.equal(getAuthToken(), rotated.token);

    setAuthToken(previousToken);
    await assert.rejects(
      () => workspacesApi.list(),
      (err: unknown) => {
        assert(err instanceof ApiError);
        assert.equal(err.status, 401);
        assert.equal(err.code, "session_revoked");
        return true;
      },
    );
    assert.equal(getAuthToken(), null);
    assert.equal(unauthorizedEvents.length, 1);

    // Rotated token remains valid until logout.
    setAuthToken(rotated.token);
    const me = await authApi.me();
    assert.equal(me.user.email, "seavik@nexus.dev");

    await authApi.logout();
    assert.equal(getAuthToken(), null);

    // Replaying logged-out token is denied.
    setAuthToken(rotated.token);
    await assert.rejects(
      () => authApi.me(),
      (err: unknown) => {
        assert(err instanceof ApiError);
        assert.equal(err.status, 401);
        assert.equal(err.code, "session_revoked");
        return true;
      },
    );
  });

  it("denies invalid/expired sessions and preserves valid token on 403 workspace denial", async () => {
    const unauthorizedCodes: Array<string | null> = [];
    setUnauthorizedHandler((err) => unauthorizedCodes.push(err.code));

    setAuthToken("nxs_unknown_token_0000000000000000000000");
    await assert.rejects(
      () => workspacesApi.list(),
      (err: unknown) => {
        assert(err instanceof ApiError);
        assert.equal(err.status, 401);
        assert.equal(err.code, "invalid_session");
        return true;
      },
    );
    assert.deepEqual(unauthorizedCodes, ["invalid_session"]);

    // Seed an expired session.
    const expiredToken = `nxs_expired_${"c".repeat(40)}`;
    sessions.set(expiredToken, {
      id: 99,
      token: expiredToken,
      userId: 1,
      revoked: false,
      expired: true,
    });
    setAuthToken(expiredToken);
    await assert.rejects(
      () => authApi.me(),
      (err: unknown) => {
        assert(err instanceof ApiError);
        assert.equal(err.status, 401);
        assert.equal(err.code, "session_expired");
        return true;
      },
    );
    assert.deepEqual(unauthorizedCodes, ["invalid_session", "session_expired"]);

    // Authenticated user requesting a forbidden workspace receives 403 without clearing their session.
    const login = await authApi.login({
      email: "seavik@nexus.dev",
      password: "secret-pass",
    });
    workspaces.set(777, {
      id: 777,
      name: "Private Org",
      slug: "private-org",
      description: null,
      owner_id: 2,
      memberIds: new Set([2]),
    });

    await assert.rejects(
      () => workspacesApi.get(777),
      (err: unknown) => {
        assert(err instanceof ApiError);
        assert.equal(err.status, 403);
        assert.equal(err.code, "workspace_forbidden");
        return true;
      },
    );
    assert.equal(getAuthToken(), login.token);
  });
});

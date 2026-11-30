const pool = require("../config/db");
const { successResponse, errorResponse } = require("../utils/apiResponse");

const OWNER_EMAIL = "saampark.official@gmail.com";

function getSupabaseConfig() {
  const url = (
    process.env.WHATSAPP_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/+$/, "");
  const serviceKey =
    process.env.WHATSAPP_SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  return { url, serviceKey };
}

async function hasWhatsAppPanelAdminPermission(reqUser) {
  const roleId = Number(reqUser?.role_id);
  const roleStr = String(reqUser?.role || reqUser?.role_name || "")
    .toLowerCase()
    .trim();
  if (roleId === 1 || roleStr === "super admin" || roleStr === "superadmin") {
    return true;
  }
  if (roleId !== 2 && roleStr !== "admin") {
    return false;
  }

  const checkMatrix = (matrix) => {
    if (!matrix || typeof matrix !== "object") return null;
    const key = Object.keys(matrix).find(
      (k) => k.toLowerCase().trim() === "whatsapp panel"
    );
    if (!key) return null;
    return Boolean(matrix[key]?.view);
  };

  try {
    const [uRows] = await pool.execute(
      "SELECT permissions FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1",
      [reqUser.id]
    );
    if (uRows.length > 0 && uRows[0].permissions) {
      const parsed =
        typeof uRows[0].permissions === "string"
          ? JSON.parse(uRows[0].permissions)
          : uRows[0].permissions;
      const fromMatrix = checkMatrix(parsed?.actionMatrix);
      if (fromMatrix !== null) return fromMatrix;
      if (Array.isArray(parsed?.allowedModules)) {
        return parsed.allowedModules.some(
          (m) => String(m).toLowerCase().trim() === "whatsapp panel"
        );
      }
    }
  } catch {}

  try {
    const emailNorm = String(reqUser.email || "")
      .toLowerCase()
      .trim();
    const keys = [
      `user_permissions_matrix_${reqUser.id}`,
      emailNorm ? `user_permissions_matrix_${emailNorm}` : null,
      "role_permissions_matrix_admin",
    ].filter(Boolean);

    for (const k of keys) {
      const [rows] = await pool.execute(
        "SELECT data_json FROM app_data WHERE module_key = ? LIMIT 1",
        [k]
      );
      if (rows.length > 0 && rows[0].data_json) {
        const parsed = JSON.parse(rows[0].data_json);
        const res = checkMatrix(parsed);
        if (res !== null) return res;
      }
    }
  } catch {}

  return false;
}

async function supabaseFetch(url, serviceKey, path, options = {}) {
  const res = await fetch(`${url}${path}`, {
    ...options,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, data: json };
}

async function findSupabaseUserByEmail(url, serviceKey, email) {
  const norm = String(email || "").toLowerCase().trim();
  const r = await supabaseFetch(
    url,
    serviceKey,
    `/auth/v1/admin/users?page=1&per_page=1000`
  );
  if (r.ok && Array.isArray(r.data?.users)) {
    return r.data.users.find(
      (u) => String(u.email || "").toLowerCase().trim() === norm
    );
  }
  return null;
}

async function ensureSupabaseUser(url, serviceKey, email, fullName) {
  let user = await findSupabaseUserByEmail(url, serviceKey, email);
  if (user) return user;

  const created = await supabaseFetch(url, serviceKey, `/auth/v1/admin/users`, {
    method: "POST",
    body: JSON.stringify({
      email: String(email).toLowerCase().trim(),
      email_confirm: true,
      user_metadata: { full_name: fullName || email },
    }),
  });
  if (created.ok && (created.data?.id || created.data?.user?.id)) {
    return created.data.user || created.data;
  }
  // Fallback re-fetch in case of race
  user = await findSupabaseUserByEmail(url, serviceKey, email);
  if (!user) {
    throw new Error(
      created.data?.msg ||
        created.data?.message ||
        "Failed to provision Supabase user"
    );
  }
  return user;
}

async function getProfileByUserId(url, serviceKey, userId) {
  const r = await supabaseFetch(
    url,
    serviceKey,
    `/rest/v1/profiles?user_id=eq.${encodeURIComponent(userId)}&select=user_id,account_id,account_role`
  );
  if (r.ok && Array.isArray(r.data) && r.data.length > 0) {
    return r.data[0];
  }
  return null;
}

const createWhatsAppSsoLink = async (req, res, next) => {
  try {
    const allowed = await hasWhatsAppPanelAdminPermission(req.user);
    if (!allowed) {
      return errorResponse(
        res,
        403,
        "Access denied: You do not have WhatsApp Panel permission."
      );
    }

    const { url, serviceKey } = getSupabaseConfig();
    if (!url || !serviceKey) {
      return errorResponse(
        res,
        500,
        "WhatsApp Panel Supabase credentials are not configured on backend."
      );
    }

    const roleId = Number(req.user?.role_id);
    const isSuper =
      roleId === 1 ||
      String(req.user?.role || req.user?.role_name || "")
        .toLowerCase()
        .includes("super");

    // 1. Ensure shared workspace owner exists and retrieve their account_id
    const ownerUser = await ensureSupabaseUser(
      url,
      serviceKey,
      OWNER_EMAIL,
      "Saampark Group"
    );
    const ownerProfile = await getProfileByUserId(url, serviceKey, ownerUser.id);
    const sharedAccountId = ownerProfile?.account_id || null;

    // 2. Determine target Supabase email (use user's email, or owner email if missing)
    const userEmail = String(req.user?.email || OWNER_EMAIL)
      .toLowerCase()
      .trim();
    const displayName =
      req.user?.full_name || req.user?.name || req.user?.email || "Admin";

    const targetUser =
      userEmail === OWNER_EMAIL
        ? ownerUser
        : await ensureSupabaseUser(url, serviceKey, userEmail, displayName);

    // 3. Link non-owner Super Admin / permitted Admin to the shared Saampark workspace
    if (sharedAccountId && targetUser.id !== ownerUser.id) {
      await supabaseFetch(
        url,
        serviceKey,
        `/rest/v1/profiles?user_id=eq.${encodeURIComponent(targetUser.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            account_id: sharedAccountId,
            account_role: "admin",
            full_name: displayName,
          }),
        }
      );
    }

    // 4. Generate 1-time Supabase magiclink hashed_token for passwordless SSO
    const linkRes = await supabaseFetch(
      url,
      serviceKey,
      `/auth/v1/admin/generate_link`,
      {
        method: "POST",
        body: JSON.stringify({
          type: "magiclink",
          email: userEmail,
        }),
      }
    );

    const hashedToken =
      linkRes.data?.hashed_token || linkRes.data?.properties?.hashed_token;
    if (!linkRes.ok || !hashedToken) {
      return errorResponse(
        res,
        502,
        linkRes.data?.msg ||
          linkRes.data?.message ||
          "Failed to generate WhatsApp Panel SSO session."
      );
    }

    const ssoUrl = `/whatsapp-panel/sso?token_hash=${encodeURIComponent(
      hashedToken
    )}&next=/dashboard`;

    return successResponse(res, 200, "WhatsApp Panel SSO link generated", {
      ssoUrl,
      email: userEmail,
      role: isSuper ? "Super Admin" : "Admin",
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { createWhatsAppSsoLink };

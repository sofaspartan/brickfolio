/**
 * Netlify Function: Brickset API proxy (avoids browser CORS).
 * Mirrors local serve.py at /api/brickset/{getSets|getAdditionalImages}
 *
 * Set BRICKSET_API_KEY in the Netlify site environment variables.
 * The function injects that key into upstream requests (client key optional).
 */

const BRICKSET_BASE = "https://brickset.com/api/v3.asmx";
const ALLOWED = new Set(["getSets", "getAdditionalImages"]);

function jsonResponse(statusCode, payload) {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body,
  };
}

function methodFromPath(path) {
  if (!path) return "";
  const cleaned = String(path).split("?")[0].replace(/\/+$/, "");
  const parts = cleaned.split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
}

function buildQuery(event) {
  const params = new URLSearchParams();
  const raw = event.rawQuery || "";
  if (raw) {
    const fromRaw = new URLSearchParams(raw);
    fromRaw.forEach((value, key) => {
      params.set(key, value);
    });
  } else if (event.queryStringParameters) {
    Object.keys(event.queryStringParameters).forEach((key) => {
      const value = event.queryStringParameters[key];
      if (value != null) params.set(key, value);
    });
  }

  const envKey = process.env.BRICKSET_API_KEY || process.env.bricksetApiKey || "";
  if (envKey) {
    params.set("apiKey", envKey);
  }

  return params;
}

exports.handler = async (event) => {
  if (event.httpMethod && event.httpMethod !== "GET" && event.httpMethod !== "HEAD") {
    return jsonResponse(405, { status: "error", message: "Method not allowed" });
  }

  const method = methodFromPath(event.path);
  if (!ALLOWED.has(method)) {
    return jsonResponse(404, { status: "error", message: "Unknown Brickset method" });
  }

  const params = buildQuery(event);
  if (!params.get("apiKey")) {
    return jsonResponse(500, {
      status: "error",
      message: "BRICKSET_API_KEY is not set in Netlify environment variables",
    });
  }

  // getSets requires userHash in the ASMX signature; omit => HTTP 500.
  if (method === "getSets" && !params.has("userHash")) {
    params.set("userHash", "");
  }

  const url = BRICKSET_BASE + "/" + method + "?" + params.toString();

  try {
    const upstream = await fetch(url, {
      headers: {
        "User-Agent": "lego-collection-site/1.0",
        Accept: "application/json",
      },
    });
    const text = await upstream.text();
    return {
      statusCode: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
      body: text,
    };
  } catch (err) {
    return jsonResponse(502, {
      status: "error",
      message: (err && err.message) || "Brickset proxy failed",
    });
  }
};

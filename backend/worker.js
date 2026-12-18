/* ============================================================
OMNISTUDIO AI
Universal Creative Operating System

Backend API Gateway
Version: 1.1.0

Runtime: Cloudflare Workers
Format: ES Modules

IMPLEMENTED:

- API gateway
- Health monitoring
- CORS management
- Security headers
- Request validation
- Capability reporting
- D1 database connectivity verification

PENDING:

- Authentication
- Project CRUD operations
- AI image generation
- AI video generation
- 3D generation
- Film production orchestration
- Payments
- Object storage

SECURITY:
Never expose API keys or secret credentials
in frontend files.
============================================================ */

/* ============================================================

1. CONFIGURATION
   ============================================================ */

const CONFIG = {
name: "OMNISTUDIO AI",
version: "1.1.0",
maxRequestSize: 100 * 1024,
maxPromptLength: 10000,

allowedMethods: [
"GET",
"POST",
"OPTIONS"
],

generationTypes: [
"image",
"video",
"3d",
"film"
],

requiredDatabaseTables: [
"users",
"projects",
"generations",
"assets",
"credit_accounts",
"credit_transactions"
],

allowedOrigins: [
"https://eddysparkle.github.io"
]
};

/* ============================================================
2. RESPONSE UTILITIES
============================================================ */

function jsonResponse(data, status = 200, extraHeaders = {}) {
return new Response(
JSON.stringify(data, null, 2),
{
status,
headers: {
"Content-Type": "application/json; charset=utf-8",
"Cache-Control": "no-store",
...extraHeaders
}
}
);
}

function successResponse(data, status = 200) {
return jsonResponse({
success: true,
data,
timestamp: new Date().toISOString()
}, status);
}

function errorResponse(
message,
status = 400,
code = "REQUEST_ERROR"
) {
return jsonResponse({
success: false,
error: {
code,
message
},
timestamp: new Date().toISOString()
}, status);
}

/* ============================================================
3. SECURITY HEADERS
============================================================ */

function applySecurityHeaders(response) {
const headers = new Headers(response.headers);

headers.set("X-Content-Type-Options", "nosniff");
headers.set("X-Frame-Options", "DENY");
headers.set(
"Referrer-Policy",
"strict-origin-when-cross-origin"
);

headers.set(
"Permissions-Policy",
"camera=(), microphone=(), geolocation=()"
);

headers.set("Cache-Control", "no-store");

return new Response(response.body, {
status: response.status,
statusText: response.statusText,
headers
});
}

/* ============================================================
4. CORS MANAGEMENT
============================================================ */

function getAllowedOrigins(env) {
if (env.ALLOWED_ORIGINS) {
return env.ALLOWED_ORIGINS
.split(",")
.map(origin => origin.trim())
.filter(Boolean);
}

return CONFIG.allowedOrigins;
}

function corsHeaders(request, env) {
const origin = request.headers.get("Origin");

const headers = {
"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
"Access-Control-Allow-Headers":
"Content-Type, Authorization",
"Access-Control-Max-Age": "86400",
"Vary": "Origin"
};

if (origin && getAllowedOrigins(env).includes(origin)) {
headers["Access-Control-Allow-Origin"] = origin;
}

return headers;
}

function isOriginAllowed(request, env) {
const origin = request.headers.get("Origin");

if (!origin) return true;

return getAllowedOrigins(env).includes(origin);
}

/* ============================================================
5. REQUEST VALIDATION
============================================================ */

function validateRequestSize(request) {
const contentLength = request.headers.get("Content-Length");

if (
contentLength &&
Number(contentLength) > CONFIG.maxRequestSize
) {
return false;
}

return true;
}

function validateContentType(request) {
if (
request.method !== "POST" &&
request.method !== "PUT" &&
request.method !== "PATCH"
) {
return true;
}

const contentType = request.headers.get("Content-Type");

return Boolean(
contentType &&
contentType.toLowerCase().includes("application/json")
);
}

async function readJSON(request) {
try {
const text = await request.text();

if (text.length > CONFIG.maxRequestSize) {
  return {
    success: false,
    error: "Request body exceeds the permitted size."
  };
}

const data = JSON.parse(text);

if (
  !data ||
  typeof data !== "object" ||
  Array.isArray(data)
) {
  return {
    success: false,
    error: "A valid JSON object is required."
  };
}

return {
  success: true,
  data
};

} catch {
return {
success: false,
error: "Invalid JSON request body."
};
}
}

/* ============================================================
6. DATABASE CONNECTIVITY
============================================================ */

async function inspectDatabase(env) {
if (!env.DB) {
return {
connected: false,
status: "not_configured",
tables: [],
missingTables: CONFIG.requiredDatabaseTables
};
}

try {
const result = await env.DB.prepare(
"SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE ? ORDER BY name"
)
.bind("table", "sqlite_%")
.all();

const existingTables = (result.results || [])
  .map(row => row.name);

const applicationTables = existingTables.filter(
  name => CONFIG.requiredDatabaseTables.includes(name)
);

const missingTables = CONFIG.requiredDatabaseTables.filter(
  name => !existingTables.includes(name)
);

return {
  connected: true,
  status: missingTables.length === 0
    ? "operational"
    : "partially_configured",
  tables: applicationTables,
  tableCount: applicationTables.length,
  missingTables
};

} catch (error) {
console.error("D1 DATABASE CHECK FAILED:", error);

return {
  connected: false,
  status: "connection_error",
  tables: [],
  missingTables: CONFIG.requiredDatabaseTables
};

}
}

/* ============================================================
7. HEALTH MONITORING
============================================================ */

async function healthHandler(env) {
const database = await inspectDatabase(env);

const bindings = {
database: Boolean(env.DB),
objectStorage: Boolean(env.STORAGE),
workersAI: Boolean(env.AI),
imageProvider: Boolean(env.IMAGE_PROVIDER_API_KEY),
videoProvider: Boolean(env.VIDEO_PROVIDER_API_KEY)
};

return successResponse({
application: CONFIG.name,
version: CONFIG.version,

status: "operational",

environment: env.ENVIRONMENT || "production",

services: {
  api: "operational",
  authentication: "not_configured",
  imageGeneration: "not_configured",
  videoGeneration: "not_configured",
  threeDGeneration: "not_configured",
  filmProduction: "not_configured",

  database: database.status,

  storage: bindings.objectStorage
    ? "binding_detected"
    : "not_configured"
},

databaseDetails: {
  connected: database.connected,
  tableCount: database.tableCount || 0,
  missingTables: database.missingTables
},

bindings,

security: {
  secretsExpectedInEnvironment: true,
  frontendCredentials: "not_required",
  authentication: "pending"
}

});
}

/* ============================================================
8. DATABASE STATUS ENDPOINT
============================================================ */

async function databaseStatusHandler(env) {
const database = await inspectDatabase(env);

if (!database.connected) {
return errorResponse(
"The application could not successfully query its D1 database.",
503,
"DATABASE_UNAVAILABLE"
);
}

return successResponse({
database: database.status,
connected: database.connected,
tableCount: database.tableCount,
requiredTableCount: CONFIG.requiredDatabaseTables.length,
tables: database.tables,
missingTables: database.missingTables
});
}

/* ============================================================
9. CAPABILITY REGISTRY
============================================================ */

async function capabilitiesHandler(env) {
const database = await inspectDatabase(env);

return successResponse({
platform: CONFIG.name,

tagline: "One Platform. Unlimited Possibilities.",

creationTypes: [
  {
    id: "image",
    name: "Image Studio",
    status: "planned"
  },
  {
    id: "video",
    name: "Video Studio",
    status: "planned"
  },
  {
    id: "3d",
    name: "3D Studio",
    status: "planned"
  },
  {
    id: "film",
    name: "Film Studio",
    status: "planned"
  },
  {
    id: "character",
    name: "Character Studio",
    status: "planned"
  },
  {
    id: "voice",
    name: "Voice Studio",
    status: "planned"
  },
  {
    id: "music",
    name: "Music Studio",
    status: "planned"
  },
  {
    id: "model-arena",
    name: "Model Arena",
    status: "planned"
  }
],

infrastructure: {
  apiGateway: "operational",
  authentication: "pending",

  projectDatabase: database.status,

  generationOrchestration: "pending",
  payments: "pending",
  objectStorage: "pending"
}

});
}

/* ============================================================
10. API DOCUMENTATION
============================================================ */

function apiDocumentation() {
return successResponse({
application: CONFIG.name,
version: CONFIG.version,

description:
  "Universal AI creative platform API.",

endpoints: [
  {
    method: "GET",
    path: "/",
    description: "API information"
  },
  {
    method: "GET",
    path: "/health",
    description: "Backend health monitoring"
  },
  {
    method: "GET",
    path: "/api/health",
    description: "API health monitoring"
  },
  {
    method: "GET",
    path: "/api/capabilities",
    description: "Platform capability reporting"
  },
  {
    method: "GET",
    path: "/api/db/status",
    description: "Live D1 connectivity and table verification"
  },
  {
    method: "POST",
    path: "/api/generate",
    description: "Future AI generation endpoint",
    status: "provider_integration_pending"
  }
]

});
}

/* ============================================================
11. CREATION REQUEST VALIDATION
============================================================ */

function validateCreationRequest(data) {
if (!data) {
return {
valid: false,
message: "Request data is required."
};
}

const type = String(data.type || "").toLowerCase();

if (!CONFIG.generationTypes.includes(type)) {
return {
valid: false,
message:
"Unsupported creation type. Use image, video, 3d or film."
};
}

if (
typeof data.prompt !== "string" ||
!data.prompt.trim()
) {
return {
valid: false,
message: "A creative prompt is required."
};
}

if (data.prompt.trim().length > CONFIG.maxPromptLength) {
return {
valid: false,
message:
"Your prompt exceeds the maximum permitted length."
};
}

return {
valid: true,
type,
prompt: data.prompt.trim()
};
}

/* ============================================================
12. GENERATION ENDPOINT
============================================================ */

async function generationHandler(request, env) {
if (request.method !== "POST") {
return errorResponse(
"This endpoint requires POST.",
405,
"METHOD_NOT_ALLOWED"
);
}

const parsed = await readJSON(request);

if (!parsed.success) {
return errorResponse(
parsed.error,
400,
"INVALID_JSON"
);
}

const validation = validateCreationRequest(parsed.data);

if (!validation.valid) {
return errorResponse(
validation.message,
400,
"INVALID_CREATION_REQUEST"
);
}

/*
REAL PROVIDER INTEGRATION WILL BE ADDED HERE.

Individual adapters will support image, video,
3D and other generation providers.

Provider API keys must remain in Cloudflare secrets.

No fake generation responses are permitted.

*/

return errorResponse(
"AI generation is not yet available. The selected generation provider must be integrated and configured before requests can be processed.",
503,
"GENERATION_PROVIDER_NOT_CONFIGURED"
);
}

/* ============================================================
13. API ROUTER
============================================================ */

async function routeRequest(request, env) {
const url = new URL(request.url);

const path = url.pathname.replace(/\/+$/, "") || "/";

const method = request.method.toUpperCase();

if (path === "/" && method === "GET") {
return apiDocumentation();
}

if (
(path === "/health" || path === "/api/health") &&
method === "GET"
) {
return healthHandler(env);
}

if (
path === "/api/capabilities" &&
method === "GET"
) {
return capabilitiesHandler(env);
}

if (
path === "/api/db/status" &&
method === "GET"
) {
return databaseStatusHandler(env);
}

if (
path === "/api/generate" &&
(method === "POST" || method === "GET")
) {
if (method === "GET") {
return errorResponse(
"Use POST to submit a generation request.",
405,
"METHOD_NOT_ALLOWED"
);
}

return generationHandler(request, env);

}

return errorResponse(
"The requested API endpoint does not exist.",
404,
"ENDPOINT_NOT_FOUND"
);
}

/* ============================================================
14. MAIN REQUEST HANDLER
============================================================ */

export default {
async fetch(request, env, ctx) {
try {
const method = request.method.toUpperCase();

  const cors = corsHeaders(request, env);

  // CORS preflight

  if (method === "OPTIONS") {
    if (!isOriginAllowed(request, env)) {
      return applySecurityHeaders(
        errorResponse(
          "Origin is not permitted.",
          403,
          "CORS_ORIGIN_DENIED"
        )
      );
    }

    return applySecurityHeaders(
      new Response(null, {
        status: 204,
        headers: cors
      })
    );
  }

  // Supported methods

  if (!CONFIG.allowedMethods.includes(method)) {
    return applySecurityHeaders(
      errorResponse(
        "HTTP method not supported.",
        405,
        "METHOD_NOT_ALLOWED"
      )
    );
  }

  // Origin validation

  if (!isOriginAllowed(request, env)) {
    return applySecurityHeaders(
      errorResponse(
        "Cross-origin request denied.",
        403,
        "CORS_ORIGIN_DENIED"
      )
    );
  }

  // Request size protection

  if (!validateRequestSize(request)) {
    return applySecurityHeaders(
      errorResponse(
        "Request body is too large.",
        413,
        "PAYLOAD_TOO_LARGE"
      )
    );
  }

  // JSON content validation

  if (!validateContentType(request)) {
    return applySecurityHeaders(
      errorResponse(
        "Requests must use application/json.",
        415,
        "UNSUPPORTED_MEDIA_TYPE"
      )
    );
  }

  // Route request

  const response = await routeRequest(request, env);

  // Attach CORS and security headers

  const headers = new Headers(response.headers);

  Object.entries(cors).forEach(([key, value]) => {
    if (value) {
      headers.set(key, value);
    }
  });

  return applySecurityHeaders(
    new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    })
  );

} catch (error) {
  console.error("OMNISTUDIO API ERROR:", error);

  return applySecurityHeaders(
    errorResponse(
      "An unexpected server error occurred.",
      500,
      "INTERNAL_SERVER_ERROR"
    )
  );
}

}
};

/* ============================================================
END OF OMNISTUDIO AI BACKEND
============================================================ */

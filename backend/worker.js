/* ============================================================
OMNISTUDIO AI
Universal Creative Operating System

Backend API Gateway
Version: 1.0.0

Runtime: Cloudflare Workers
Format: ES Modules

STATUS:

- API gateway: Implemented
- Health monitoring: Implemented
- CORS: Implemented
- Security headers: Implemented
- Request validation: Implemented
- Capability reporting: Implemented
- AI image generation: Pending provider integration
- AI video generation: Pending provider integration
- Database: Pending D1 configuration
- Authentication: Pending implementation
- Payments: Pending implementation

IMPORTANT:
Never put API keys or secret credentials in frontend files.
============================================================ */

/* ============================================================

1. CONFIGURATION
   ============================================================ */

const CONFIG = {
name: "OMNISTUDIO AI",

version: "1.0.0",

environment: "production",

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

headers.set(
"X-Content-Type-Options",
"nosniff"
);

headers.set(
"X-Frame-Options",
"DENY"
);

headers.set(
"Referrer-Policy",
"strict-origin-when-cross-origin"
);

headers.set(
"Permissions-Policy",
"camera=(), microphone=(), geolocation=()"
);

headers.set(
"Cache-Control",
"no-store"
);

return new Response(
response.body,
{
status: response.status,
statusText: response.statusText,
headers
}
);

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

const allowedOrigins = getAllowedOrigins(env);

const headers = {

"Access-Control-Allow-Methods":
  "GET, POST, OPTIONS",

"Access-Control-Allow-Headers":
  "Content-Type, Authorization",

"Access-Control-Max-Age":
  "86400",

"Vary":
  "Origin"

};

if (origin && allowedOrigins.includes(origin)) {

headers["Access-Control-Allow-Origin"] = origin;

}

return headers;

}

function isOriginAllowed(request, env) {

const origin = request.headers.get("Origin");

// Requests without an Origin header can be server-to-server.
if (!origin) return true;

return getAllowedOrigins(env).includes(origin);

}

/* ============================================================
5. REQUEST VALIDATION
============================================================ */

function validateRequestSize(request) {

const contentLength = request.headers.get(
"Content-Length"
);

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

const contentType = request.headers.get(
"Content-Type"
);

return Boolean(
contentType &&
contentType.includes("application/json")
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
6. HEALTH MONITORING
============================================================ */

async function healthHandler(env) {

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

  database: bindings.database
    ? "binding_detected"
    : "not_configured",

  storage: bindings.objectStorage
    ? "binding_detected"
    : "not_configured"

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
7. CAPABILITY REGISTRY
============================================================ */

function capabilitiesHandler() {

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

  generationOrchestration: "pending",

  projectDatabase: "pending",

  payments: "pending"

}

});

}

/* ============================================================
8. API DOCUMENTATION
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
    description: "Available platform capabilities"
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
9. CREATION REQUEST VALIDATION
============================================================ */

function validateCreationRequest(data) {

if (!data) {

return {
  valid: false,
  message: "Request data is required."
};

}

const type = String(
data.type || ""
).toLowerCase();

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

if (
data.prompt.trim().length >
CONFIG.maxPromptLength
) {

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
10. GENERATION ENDPOINT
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

const validation = validateCreationRequest(
parsed.data
);

if (!validation.valid) {

return errorResponse(
  validation.message,
  400,
  "INVALID_CREATION_REQUEST"
);

}

/*

* REAL PROVIDER INTEGRATION WILL BE ADDED HERE.
* 
* We will implement individual adapters for image,
* video, 3D and other generation providers.
* 
* Provider API keys must remain in Cloudflare secrets.
* 
* No fake generation responses are permitted.
  */

return errorResponse(

"AI generation is not yet available. The selected generation provider must be integrated and configured before requests can be processed.",

503,

"GENERATION_PROVIDER_NOT_CONFIGURED"

);

}

/* ============================================================
11. API ROUTER
============================================================ */

async function routeRequest(request, env) {

const url = new URL(request.url);

const path = url.pathname.replace(/\/+$/, "") || "/";

const method = request.method.toUpperCase();

// API information

if (path === "/" && method === "GET") {

return apiDocumentation();

}

// Health monitoring

if (
(
path === "/health" ||
path === "/api/health"
) &&
method === "GET"
) {

return healthHandler(env);

}

// Capability registry

if (
path === "/api/capabilities" &&
method === "GET"
) {

return capabilitiesHandler();

}

// Future generation engine

if (
path === "/api/generate" &&
(
method === "POST" ||
method === "GET"
)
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

// Unknown route

return errorResponse(

"The requested API endpoint does not exist.",

404,

"ENDPOINT_NOT_FOUND"

);

}

/* ============================================================
12. MAIN REQUEST HANDLER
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


  // Supported HTTP methods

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

  const response = await routeRequest(
    request,
    env
  );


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

  console.error(
    "OMNISTUDIO API ERROR:",
    error
  );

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

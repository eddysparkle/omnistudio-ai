/* ============================================================
   OMNISTUDIO AI
   Universal Creative Operating System
   Backend API Gateway
   Version: 1.2.1

   IMPLEMENTED:
   - API gateway
   - Health monitoring
   - CORS management
   - Security headers
   - Request validation
   - Capability reporting
   - D1 connectivity verification
   - Secured founder-only video generation
   - Alibaba Wan 3.0 integration
   - Clear AI Gateway billing error surface

   PENDING:
   - Full user authentication
   - Project CRUD
   - Image generation
   - 3D generation
   - Film orchestration
   - Payments
   - Object storage
============================================================ */

const CONFIG = {
  name: "OMNISTUDIO AI",
  version: "1.2.1",
  maxRequestSize: 100 * 1024,
  maxPromptLength: 2500,

  allowedMethods: ["GET", "POST", "OPTIONS"],

  generationTypes: ["image", "video", "3d", "film"],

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
  ],

  video: {
    model: "alibaba/wan-3.0",
    resolutions: ["480P", "720P", "1080P"],
    ratios: ["adaptive", "16:9", "9:16", "1:1", "4:3", "3:4"],
    minDuration: 1,
    maxDuration: 15
  }
};

/* ============================================================
   RESPONSE UTILITIES
============================================================ */

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

function successResponse(data, status = 200) {
  return jsonResponse({
    success: true,
    data,
    timestamp: new Date().toISOString()
  }, status);
}

function errorResponse(message, status = 400, code = "REQUEST_ERROR") {
  return jsonResponse({
    success: false,
    error: { code, message },
    timestamp: new Date().toISOString()
  }, status);
}

/* ============================================================
   SECURITY HEADERS
============================================================ */

function applySecurityHeaders(response) {
  const headers = new Headers(response.headers);

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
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
   CORS MANAGEMENT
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
      "Content-Type, Authorization, X-Founder-Test-Key",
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
   REQUEST VALIDATION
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

    return { success: true, data };

  } catch {
    return {
      success: false,
      error: "Invalid JSON request body."
    };
  }
}

/* ============================================================
   FOUNDER TEST AUTHORIZATION
============================================================ */

function constantTimeSecretMatch(provided, expected) {
  if (
    typeof provided !== "string" ||
    typeof expected !== "string" ||
    !provided ||
    !expected
  ) {
    return false;
  }

  let difference = provided.length ^ expected.length;
  const maxLength = Math.max(provided.length, expected.length);

  for (let i = 0; i < maxLength; i++) {
    difference |=
      (provided.charCodeAt(i) || 0) ^
      (expected.charCodeAt(i) || 0);
  }

  return difference === 0;
}

function authorizeFounder(request, env) {
  if (!env.FOUNDER_TEST_KEY) {
    return {
      authorized: false,
      response: errorResponse(
        "Founder test authorization is not configured.",
        503,
        "FOUNDER_AUTH_NOT_CONFIGURED"
      )
    };
  }

  const provided = request.headers.get("X-Founder-Test-Key");

  if (!constantTimeSecretMatch(provided, env.FOUNDER_TEST_KEY)) {
    return {
      authorized: false,
      response: errorResponse(
        "Founder authorization failed.",
        401,
        "FOUNDER_AUTH_FAILED"
      )
    };
  }

  return { authorized: true };
}

/* ============================================================
   DATABASE CONNECTIVITY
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
   HEALTH MONITORING
============================================================ */

async function healthHandler(env) {
  const database = await inspectDatabase(env);

  const bindings = {
    database: Boolean(env.DB),
    objectStorage: Boolean(env.STORAGE),
    workersAI: Boolean(env.AI),
    founderTestSecret: Boolean(env.FOUNDER_TEST_KEY),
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
      videoGeneration: bindings.workersAI
        ? "workers_ai_binding_detected"
        : "not_configured",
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

    videoModel: CONFIG.video.model,

    security: {
      secretsExpectedInEnvironment: true,
      frontendCredentials: "not_required",
      founderTestAuthorization: bindings.founderTestSecret
        ? "configured"
        : "not_configured",
      authentication: "pending"
    }
  });
}

/* ============================================================
   DATABASE STATUS ENDPOINT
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
   CAPABILITY REGISTRY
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
        status: env.AI ? "founder_test_available" : "not_configured",
        model: env.AI ? CONFIG.video.model : null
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

    videoOptions: {
      resolutions: CONFIG.video.resolutions,
      ratios: CONFIG.video.ratios,
      minimumDuration: CONFIG.video.minDuration,
      maximumDuration: CONFIG.video.maxDuration
    },

    infrastructure: {
      apiGateway: "operational",
      authentication: "pending",
      projectDatabase: database.status,
      generationOrchestration: "in_progress",
      payments: "pending",
      objectStorage: "pending"
    }
  });
}

/* ============================================================
   API DOCUMENTATION
============================================================ */

function apiDocumentation() {
  return successResponse({
    application: CONFIG.name,
    version: CONFIG.version,
    description: "Universal AI creative platform API.",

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
        description: "Founder-authorized AI video generation",
        authentication: "X-Founder-Test-Key header",
        model: CONFIG.video.model
      }
    ]
  });
}

/* ============================================================
   CREATION REQUEST VALIDATION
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
      message: "Unsupported creation type. Use image, video, 3d or film."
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
      message: "Your prompt exceeds the maximum permitted length."
    };
  }

  return {
    valid: true,
    type,
    prompt: data.prompt.trim()
  };
}

/* ============================================================
   WAN 3.0 VIDEO GENERATION
============================================================ */

async function generateVideo(data, env) {
  if (!env.AI) {
    return errorResponse(
      "Cloudflare Workers AI is not available.",
      503,
      "WORKERS_AI_NOT_CONFIGURED"
    );
  }

  const resolution = data.resolution || "480P";
  const ratio = data.ratio || "adaptive";
  const duration = data.duration === undefined
    ? 5
    : Number(data.duration);

  if (!CONFIG.video.resolutions.includes(resolution)) {
    return errorResponse(
      "Unsupported video resolution. Choose 480P, 720P or 1080P.",
      400,
      "INVALID_VIDEO_RESOLUTION"
    );
  }

  if (!CONFIG.video.ratios.includes(ratio)) {
    return errorResponse(
      "Unsupported aspect ratio.",
      400,
      "INVALID_VIDEO_RATIO"
    );
  }

  if (
    !Number.isInteger(duration) ||
    duration < CONFIG.video.minDuration ||
    duration > CONFIG.video.maxDuration
  ) {
    return errorResponse(
      "Video duration must be an integer between 1 and 15 seconds.",
      400,
      "INVALID_VIDEO_DURATION"
    );
  }

  try {
    // Explicitly route through the default AI Gateway so Unified Billing
    // and gateway logs are deterministic for third-party models.
    const result = await env.AI.run(
      CONFIG.video.model,
      {
        prompt: data.prompt.trim(),
        resolution,
        ratio,
        duration
      },
      {
        gateway: { id: "default" }
      }
    );

    const videoUrl =
      result?.result?.video ||
      result?.video ||
      null;

    if (
      !videoUrl ||
      typeof videoUrl !== "string"
    ) {
      console.error(
        "WAN 3.0 RESPONSE DID NOT CONTAIN A VIDEO URL:",
        JSON.stringify(result)
      );

      return errorResponse(
        "The video provider returned no playable video URL.",
        502,
        "VIDEO_RESULT_UNAVAILABLE"
      );
    }

    return successResponse({
      type: "video",
      status: "completed",
      provider: "Cloudflare Workers AI",
      model: CONFIG.video.model,
      prompt: data.prompt.trim(),
      resolution,
      ratio,
      duration,
      videoUrl
    });

  } catch (error) {
    const msg = String(error?.message || error || "");
    const status = error?.status || error?.statusCode || null;

    console.error("WAN 3.0 GENERATION FAILED:", {
      name: error?.name || "UnknownError",
      message: msg,
      code: error?.code || null,
      status,
      cause: error?.cause?.message || null,
      stack: error?.stack || null
    });

    // Surface billing failures clearly so the frontend can guide the operator.
    if (
      status === 402 ||
      /payment_defaulted|insufficient.*balance|unified billing|payment error|payment_required/i.test(msg)
    ) {
      return errorResponse(
        "Video generation blocked: AI Gateway Unified Billing has no usable prepaid credits. Load credits in the Cloudflare AI Gateway dashboard (Credits Available → Manage → Top-up), then retry.",
        402,
        "AI_GATEWAY_PAYMENT_REQUIRED"
      );
    }

    return errorResponse(
      "Video generation failed. Please check the provider response and try again.",
      502,
      "VIDEO_GENERATION_FAILED"
    );
  }
}

/* ============================================================
   GENERATION ENDPOINT
============================================================ */

async function generationHandler(request, env) {
  if (request.method !== "POST") {
    return errorResponse(
      "This endpoint requires POST.",
      405,
      "METHOD_NOT_ALLOWED"
    );
  }

  // Authorize before processing a paid generation request.
  const authorization = authorizeFounder(request, env);

  if (!authorization.authorized) {
    return authorization.response;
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

  // Only video generation is connected in this release.
  if (validation.type !== "video") {
    return errorResponse(
      "This generation type is not connected yet. Video Studio is currently available for founder testing.",
      501,
      "GENERATION_TYPE_NOT_IMPLEMENTED"
    );
  }

  return generateVideo(parsed.data, env);
}

/* ============================================================
   API ROUTER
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
   MAIN REQUEST HANDLER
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

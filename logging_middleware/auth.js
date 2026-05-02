const path = require("path");

const axios = require(
  require.resolve("axios", {
    paths: [process.cwd(), __dirname, path.join(__dirname, "..", "vehicle_maintenance_scheduler"), path.join(__dirname, "..", "notification_app_be")]
  })
);

const BASE_URL = process.env.EVALUATION_BASE_URL || "http://20.207.122.201/evaluation-service";
const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;
const EPOCH_THRESHOLD_SECONDS = 1000000000;
const DEFAULT_EVALUATION_CONFIG = {
  email: "hg6496@srmist.edu.in",
  name: "hritik gupta",
  rollNo: "ra2311003010767",
  accessCode: "QkbpxH",
  clientID: "e1d16b2a-d897-4f68-b6ae-4972e3fe448f",
  clientSecret: "hYPVmCrGTFmewwtQ"
};

let cachedToken = null;
let tokenExpiryTime = 0;
let clientIdCache = process.env.EVALUATION_CLIENT_ID || DEFAULT_EVALUATION_CONFIG.clientID;
let clientSecretCache = process.env.EVALUATION_CLIENT_SECRET || DEFAULT_EVALUATION_CONFIG.clientSecret;
let tokenRequestPromise = null;

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function readEnv(field) {
  const value = process.env[field];
  return nonEmpty(value) ? value.trim() : "";
}

function readConfig(primaryField, fallbackValue) {
  const envValue = readEnv(primaryField);
  if (nonEmpty(envValue)) {
    return envValue;
  }

  return nonEmpty(String(fallbackValue ?? "")) ? String(fallbackValue).trim() : "";
}

function getRegistrationPayload() {
  return {
    email: readConfig("EVALUATION_EMAIL", DEFAULT_EVALUATION_CONFIG.email),
    name: readConfig("EVALUATION_NAME", DEFAULT_EVALUATION_CONFIG.name),
    rollNo: readConfig("EVALUATION_ROLL_NO", DEFAULT_EVALUATION_CONFIG.rollNo),
    mobileNo: readEnv("EVALUATION_MOBILE_NO"),
    githubUsername: readEnv("EVALUATION_GITHUB_USERNAME"),
    accessCode: readConfig("EVALUATION_ACCESS_CODE", DEFAULT_EVALUATION_CONFIG.accessCode)
  };
}

function getAuthPayload() {
  return {
    email: readConfig("EVALUATION_EMAIL", DEFAULT_EVALUATION_CONFIG.email),
    name: readConfig("EVALUATION_NAME", DEFAULT_EVALUATION_CONFIG.name),
    rollNo: readConfig("EVALUATION_ROLL_NO", DEFAULT_EVALUATION_CONFIG.rollNo),
    accessCode: readConfig("EVALUATION_ACCESS_CODE", DEFAULT_EVALUATION_CONFIG.accessCode),
    clientID: clientIdCache || readConfig("EVALUATION_CLIENT_ID", DEFAULT_EVALUATION_CONFIG.clientID),
    clientSecret: clientSecretCache || readConfig("EVALUATION_CLIENT_SECRET", DEFAULT_EVALUATION_CONFIG.clientSecret)
  };
}

function getMissingFields(payload, fields) {
  return fields.filter((field) => !nonEmpty(String(payload[field] ?? "")));
}

function parseToken(data) {
  if (!data || typeof data !== "object") {
    return "";
  }

  const candidate =
    data.access_token ??
    data.accessToken ??
    data.token ??
    data.authToken ??
    "";

  return nonEmpty(String(candidate)) ? String(candidate).trim() : "";
}

function parseExpiryTime(data) {
  if (!data || typeof data !== "object") {
    return 0;
  }

  const candidate = Number(data.expires_in ?? data.expiresIn ?? 0);
  if (!Number.isFinite(candidate) || candidate <= 0) {
    return 0;
  }

  if (candidate >= EPOCH_THRESHOLD_SECONDS) {
    return (candidate * 1000) - TOKEN_REFRESH_BUFFER_MS;
  }

  return Date.now() + (candidate * 1000) - TOKEN_REFRESH_BUFFER_MS;
}

async function registerClientIfNeeded() {
  if (nonEmpty(clientIdCache) && nonEmpty(clientSecretCache)) {
    return;
  }

  const registrationPayload = getRegistrationPayload();
  const requiredFields = ["email", "name", "rollNo", "mobileNo", "githubUsername", "accessCode"];
  const missingRegistrationFields = getMissingFields(registrationPayload, requiredFields);

  if (missingRegistrationFields.length > 0) {
    return;
  }

  const response = await axios.post(`${BASE_URL}/register`, registrationPayload, {
    timeout: 10000
  });

  const responseData = response.data || {};
  const responseClientId = responseData.clientID ?? responseData.clientId ?? "";
  const responseClientSecret = responseData.clientSecret ?? responseData.client_secret ?? "";

  if (nonEmpty(String(responseClientId))) {
    clientIdCache = String(responseClientId).trim();
  }

  if (nonEmpty(String(responseClientSecret))) {
    clientSecretCache = String(responseClientSecret).trim();
  }
}

async function requestNewToken() {
  await registerClientIfNeeded();

  const authPayload = getAuthPayload();
  const requiredFields = ["email", "name", "rollNo", "accessCode", "clientID", "clientSecret"];
  const missingAuthFields = getMissingFields(authPayload, requiredFields);

  if (missingAuthFields.length > 0) {
    const error = new Error(
      `Missing evaluation auth configuration: ${missingAuthFields.join(", ")}`
    );
    error.statusCode = 500;
    throw error;
  }

  const response = await axios.post(`${BASE_URL}/auth`, authPayload, {
    timeout: 10000
  });

  const token = parseToken(response.data);
  if (!token) {
    const error = new Error("Unable to parse access token from /auth response");
    error.statusCode = 500;
    throw error;
  }

  const expiryTime = parseExpiryTime(response.data);
  cachedToken = token;

  if (expiryTime > 0) {
    tokenExpiryTime = expiryTime;
  } else {
    tokenExpiryTime = Date.now() + (5 * 60 * 1000);
  }

  return token;
}

async function getAccessToken(forceRefresh) {
  const staticToken = readEnv("EVALUATION_AUTH_TOKEN");
  if (nonEmpty(staticToken)) {
    return staticToken;
  }

  const needsRefresh =
    forceRefresh ||
    !nonEmpty(cachedToken || "") ||
    Date.now() >= tokenExpiryTime;

  if (!needsRefresh) {
    return cachedToken;
  }

  if (!tokenRequestPromise) {
    tokenRequestPromise = requestNewToken()
      .finally(() => {
        tokenRequestPromise = null;
      });
  }

  return tokenRequestPromise;
}

async function buildAuthHeaders(additionalHeaders, forceRefresh) {
  const token = await getAccessToken(Boolean(forceRefresh));
  return {
    ...(additionalHeaders || {}),
    Authorization: `Bearer ${token}`
  };
}

async function authorizedRequest(config) {
  const baseConfig = {
    timeout: 10000,
    ...config
  };

  const firstHeaders = await buildAuthHeaders(baseConfig.headers, false);

  try {
    return await axios({
      ...baseConfig,
      headers: firstHeaders
    });
  } catch (error) {
    if (error && error.response && error.response.status === 401) {
      const retryHeaders = await buildAuthHeaders(baseConfig.headers, true);
      return axios({
        ...baseConfig,
        headers: retryHeaders
      });
    }

    throw error;
  }
}

module.exports = {
  authorizedRequest,
  getAccessToken,
  buildAuthHeaders
};

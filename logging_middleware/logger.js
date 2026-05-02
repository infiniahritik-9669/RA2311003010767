const { authorizedRequest } = require("./auth");

const LOG_URL = "http://20.207.122.201/evaluation-service/logs";
const ALLOWED_LEVELS = new Set(["debug", "info", "warn", "error", "fatal"]);
const ALLOWED_PACKAGES = new Set(["route", "controller", "service", "handler", "repository"]);

async function Log(stack, level, package, message) {
  const safeStack = stack === "backend" ? stack : "backend";
  const safeLevel = ALLOWED_LEVELS.has(level) ? level : "info";
  const safePackage = ALLOWED_PACKAGES.has(package) ? package : "service";
  const safeMessage = typeof message === "string" && message.trim() ? message : "";

  try {
    await authorizedRequest({
      method: "post",
      url: LOG_URL,
      data: {
        stack: safeStack,
        level: safeLevel,
        package: safePackage,
        message: safeMessage
      },
      headers: {
        "Content-Type": "application/json"
      },
      timeout: 3000
    });
  } catch (error) {
    return null;
  }

  return true;
}

module.exports = {
  Log
};

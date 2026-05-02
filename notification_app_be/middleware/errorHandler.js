const { Log } = require("../../logging_middleware");

async function errorHandler(error, req, res, next) {
  await Log("backend", "error", "handler", error.message || "internal server error");
  const status = error.statusCode || 500;

  res.status(status).json({
    success: false,
    message: error.message || "Internal Server Error"
  });
}

async function notFoundHandler(req, res, next) {
  await Log("backend", "warn", "handler", `route not found: ${req.originalUrl}`);

  res.status(404).json({
    success: false,
    message: "Route not found"
  });
}

module.exports = {
  errorHandler,
  notFoundHandler
};

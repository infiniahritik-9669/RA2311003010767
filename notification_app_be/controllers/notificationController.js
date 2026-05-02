const { Log } = require("../../logging_middleware");
const { fetchTopNotifications } = require("../services/notificationService");

async function getTopNotifications(req, res, next) {
  try {
    await Log("backend", "info", "controller", "top notifications request received");

    const data = await fetchTopNotifications();

    await Log("backend", "info", "controller", "top notifications response ready");

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    await Log("backend", "error", "controller", error.message || "top notifications failed");
    next(error);
  }
}

module.exports = {
  getTopNotifications
};

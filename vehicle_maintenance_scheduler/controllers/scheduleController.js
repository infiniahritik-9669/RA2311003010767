const { Log } = require("../../logging_middleware");
const { generateSchedule } = require("../services/schedulerService");

async function getSchedule(req, res, next) {
  try {
    await Log("backend", "info", "controller", "schedule request received");
    const data = await generateSchedule();
    await Log("backend", "info", "controller", "schedule request completed");

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    await Log("backend", "error", "controller", error.message || "schedule request failed");
    next(error);
  }
}

module.exports = {
  getSchedule
};

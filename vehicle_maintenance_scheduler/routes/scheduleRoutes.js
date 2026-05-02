const express = require("express");
const { Log } = require("../../logging_middleware");
const { getSchedule } = require("../controllers/scheduleController");

const router = express.Router();

router.get("/", async (req, res, next) => {
  await Log("backend", "info", "route", "GET /schedule hit");
  return getSchedule(req, res, next);
});

module.exports = router;

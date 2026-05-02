const express = require("express");
const { Log } = require("../../logging_middleware");
const { getTopNotifications } = require("../controllers/notificationController");

const router = express.Router();

router.get("/top", async (req, res, next) => {
  await Log("backend", "info", "route", "GET /notifications/top hit");
  return getTopNotifications(req, res, next);
});

module.exports = router;

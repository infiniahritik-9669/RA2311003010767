const { Log, authorizedRequest } = require("../../logging_middleware");
const { extractNotifications, rankNotifications } = require("../utils/priority");

const NOTIFICATIONS_URL = "http://20.207.122.201/evaluation-service/notifications";

async function fetchTopNotifications() {
  await Log("backend", "info", "service", "fetching notifications");

  const response = await authorizedRequest({
    method: "get",
    url: NOTIFICATIONS_URL,
    timeout: 10000
  });
  const notifications = extractNotifications(response.data);

  await Log("backend", "info", "service", `notifications fetched: ${notifications.length}`);

  const topNotifications = rankNotifications(notifications);

  await Log("backend", "info", "service", "top notifications prepared");
  return topNotifications;
}

module.exports = {
  fetchTopNotifications
};

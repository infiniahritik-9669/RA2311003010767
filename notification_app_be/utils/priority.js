const TYPE_WEIGHT = {
  placement: 3,
  result: 2,
  event: 1
};

function extractNotifications(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (!data || typeof data !== "object") {
    return [];
  }

  const keys = ["notifications", "data", "items", "results"];

  for (const key of keys) {
    if (Array.isArray(data[key])) {
      return data[key];
    }
  }

  const firstArrayKey = Object.keys(data).find((key) => Array.isArray(data[key]));
  return firstArrayKey ? data[firstArrayKey] : [];
}

function getTypeWeight(notification) {
  const type = String(notification.type ?? notification.Type ?? "").toLowerCase();
  return TYPE_WEIGHT[type] || 0;
}

function getTimestamp(notification) {
  const rawTimestamp =
    notification.createdAt ??
    notification.created_at ??
    notification.timestamp ??
    notification.time ??
    notification.createdOn ??
    0;

  const numeric = Number(rawTimestamp);
  if (Number.isFinite(numeric) && numeric > 0) {
    return numeric;
  }

  const dateValue = new Date(rawTimestamp).getTime();
  return Number.isFinite(dateValue) ? dateValue : 0;
}

function rankNotifications(notifications) {
  const wrapped = notifications.map((notification) => ({
    notification,
    weight: getTypeWeight(notification),
    timestamp: getTimestamp(notification),
    recency: 0,
    priority: 0
  }));

  if (!wrapped.length) {
    return [];
  }

  const timestamps = wrapped.map((item) => item.timestamp);
  const maxTimestamp = Math.max(...timestamps);
  const minTimestamp = Math.min(...timestamps);

  for (const item of wrapped) {
    if (maxTimestamp === minTimestamp) {
      item.recency = item.timestamp > 0 ? 1 : 0;
    } else {
      item.recency = (item.timestamp - minTimestamp) / (maxTimestamp - minTimestamp);
    }

    item.priority = item.weight + item.recency;
  }

  wrapped.sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }

    return b.timestamp - a.timestamp;
  });

  return wrapped.slice(0, 10).map((item) => item.notification);
}

module.exports = {
  extractNotifications,
  rankNotifications
};

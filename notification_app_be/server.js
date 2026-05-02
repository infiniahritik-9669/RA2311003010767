const express = require("express");
const { Log } = require("../logging_middleware");
const notificationRoutes = require("./routes/notificationRoutes");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

app.use("/notifications", notificationRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, async () => {
  await Log("backend", "info", "service", `notification_app_be running on port ${PORT}`);
});

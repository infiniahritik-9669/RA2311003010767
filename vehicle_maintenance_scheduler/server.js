const express = require("express");
const { Log } = require("../logging_middleware");
const scheduleRoutes = require("./routes/scheduleRoutes");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use("/schedule", scheduleRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, async () => {
  await Log("backend", "info", "service", `vehicle_maintenance_scheduler running on port ${PORT}`);
});

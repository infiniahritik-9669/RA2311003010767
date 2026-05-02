const { Log, authorizedRequest } = require("../../logging_middleware");
const { solveKnapsack } = require("../utils/knapsack");

const DEPOTS_URL = "http://20.207.122.201/evaluation-service/depots";
const VEHICLES_URL = "http://20.207.122.201/evaluation-service/vehicles";

function extractArray(data, preferredKeys) {
  if (Array.isArray(data)) {
    return data;
  }

  if (!data || typeof data !== "object") {
    return [];
  }

  for (const key of preferredKeys) {
    if (Array.isArray(data[key])) {
      return data[key];
    }
  }

  const firstArrayKey = Object.keys(data).find((key) => Array.isArray(data[key]));
  return firstArrayKey ? data[firstArrayKey] : [];
}

function toTask(rawTask) {
  const duration = Math.max(0, Number(rawTask.Duration ?? rawTask.duration ?? 0));
  const impact = Math.max(0, Number(rawTask.Impact ?? rawTask.impact ?? 0));

  return {
    duration,
    impact,
    original: rawTask
  };
}

function getDepotId(depot) {
  return depot.DepotId ?? depot.depotId ?? depot.id ?? depot.Id;
}

function getMechanicHours(depot) {
  return Math.max(0, Number(depot.MechanicHours ?? depot.mechanicHours ?? depot.mechanic_hours ?? 0));
}

function getVehicleDepotId(vehicle) {
  return vehicle.DepotId ?? vehicle.depotId ?? vehicle.depot_id ?? vehicle.Depot?.DepotId;
}

function getTaskDepotId(task) {
  return task.DepotId ?? task.depotId ?? task.depot_id;
}

function collectDepotTasks(depot, vehicles) {
  const depotId = getDepotId(depot);
  const directDepotTasks = Array.isArray(depot.Tasks) ? depot.Tasks : [];
  const mappedFromDirect = directDepotTasks.map(toTask);

  const tasksFromVehicles = [];

  for (const vehicle of vehicles) {
    const vehicleTasks = Array.isArray(vehicle.Tasks) ? vehicle.Tasks : [];

    if (vehicleTasks.length > 0) {
      const sameDepot = getVehicleDepotId(vehicle) === depotId;
      for (const task of vehicleTasks) {
        const matchesTaskDepot = getTaskDepotId(task) === depotId || getTaskDepotId(task) === undefined;
        if (sameDepot && matchesTaskDepot) {
          tasksFromVehicles.push(toTask(task));
        }
      }
      continue;
    }

    const singleTaskDuration = vehicle.Duration ?? vehicle.duration;
    const singleTaskImpact = vehicle.Impact ?? vehicle.impact;
    const hasSingleTask = singleTaskDuration !== undefined && singleTaskImpact !== undefined;

    if (hasSingleTask && getVehicleDepotId(vehicle) === depotId) {
      tasksFromVehicles.push(
        toTask({
          ...vehicle,
          Duration: singleTaskDuration,
          Impact: singleTaskImpact
        })
      );
    }
  }

  return [...mappedFromDirect, ...tasksFromVehicles].filter(
    (task) => task.duration > 0 && task.impact >= 0
  );
}

async function generateSchedule() {
  await Log("backend", "info", "service", "fetching depots and vehicles");

  const [depotsResponse, vehiclesResponse] = await Promise.all([
    authorizedRequest({
      method: "get",
      url: DEPOTS_URL,
      timeout: 10000
    }),
    authorizedRequest({
      method: "get",
      url: VEHICLES_URL,
      timeout: 10000
    })
  ]);

  const depots = extractArray(depotsResponse.data, ["depots", "data", "items"]);
  const vehicles = extractArray(vehiclesResponse.data, ["vehicles", "data", "items"]);

  await Log("backend", "info", "service", `depots fetched: ${depots.length}, vehicles fetched: ${vehicles.length}`);

  const schedule = [];

  for (const depot of depots) {
    const depotId = getDepotId(depot);
    const mechanicHours = getMechanicHours(depot);

    await Log("backend", "debug", "service", `processing depot ${depotId}`);

    const tasks = collectDepotTasks(depot, vehicles);
    const result = solveKnapsack(tasks, mechanicHours);

    schedule.push({
      depotId,
      mechanicHours,
      selectedTasks: result.selectedTasks,
      totalDuration: result.totalDuration,
      totalImpact: result.totalImpact
    });
  }

  await Log("backend", "info", "service", "schedule generation completed");
  return schedule;
}

module.exports = {
  generateSchedule
};

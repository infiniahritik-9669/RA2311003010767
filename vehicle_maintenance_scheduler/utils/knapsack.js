function solveKnapsack(tasks, capacity) {
  const safeCapacity = Math.max(0, Number(capacity) || 0);
  const n = Array.isArray(tasks) ? tasks.length : 0;

  if (!n || safeCapacity === 0) {
    return {
      selectedTasks: [],
      totalDuration: 0,
      totalImpact: 0
    };
  }

  const dp = Array.from({ length: n + 1 }, () => Array(safeCapacity + 1).fill(0));

  for (let i = 1; i <= n; i += 1) {
    const duration = Math.max(0, Number(tasks[i - 1].duration) || 0);
    const impact = Math.max(0, Number(tasks[i - 1].impact) || 0);

    for (let current = 0; current <= safeCapacity; current += 1) {
      dp[i][current] = dp[i - 1][current];

      if (duration <= current) {
        const candidate = dp[i - 1][current - duration] + impact;
        if (candidate > dp[i][current]) {
          dp[i][current] = candidate;
        }
      }
    }
  }

  const selectedTasks = [];
  let currentCapacity = safeCapacity;

  for (let i = n; i > 0; i -= 1) {
    if (dp[i][currentCapacity] !== dp[i - 1][currentCapacity]) {
      const task = tasks[i - 1];
      selectedTasks.push(task.original);
      currentCapacity -= Math.max(0, Number(task.duration) || 0);
    }
  }

  selectedTasks.reverse();

  const totalDuration = selectedTasks.reduce(
    (sum, task) => sum + (Math.max(0, Number(task.Duration ?? task.duration)) || 0),
    0
  );

  return {
    selectedTasks,
    totalDuration,
    totalImpact: dp[n][safeCapacity]
  };
}

module.exports = {
  solveKnapsack
};

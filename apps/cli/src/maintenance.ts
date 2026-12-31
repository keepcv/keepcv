type Task = { everyMs: number; run: () => Promise<void> };

export function startMaintenance(tasks: readonly Task[]) {
  const workers = tasks.map((task) => ({
    ...task,
    due: performance.now() + task.everyMs,
    active: undefined as Promise<void> | undefined,
  }));
  const timer = setInterval(
    () => {
      const now = performance.now();
      for (const task of workers) {
        if (task.active || task.due > now) continue;
        task.due = now + task.everyMs;
        task.active = task.run().finally(() => {
          task.active = undefined;
        });
      }
    },
    Math.min(1000, ...tasks.map((task) => task.everyMs)),
  );
  timer.unref();
  return async () => {
    clearInterval(timer);
    await Promise.all(workers.flatMap(({ active }) => (active ? [active] : [])));
  };
}

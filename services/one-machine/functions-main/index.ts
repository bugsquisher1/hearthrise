// The edge runtime's front desk: one worker for each function named here, with the settings compose.yml gives this container. Each function checks its own caller.
const NAMES = ['bug-report-bridge', 'bug-digest'];
Deno.serve(async (req: Request) => {
  const name = new URL(req.url).pathname.split('/')[1];
  if (!NAMES.includes(name)) return new Response('not found', { status: 404 });
  // @ts-ignore EdgeRuntime is the runtime's own
  const worker = await EdgeRuntime.userWorkers.create({ servicePath: `/home/deno/functions/${name}`, memoryLimitMb: 150, workerTimeoutMs: 120000,
    noModuleCache: false, importMapPath: null, envVars: Object.entries(Deno.env.toObject()) });
  return await worker.fetch(req);
});

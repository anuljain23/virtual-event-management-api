import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
try {
  const config = loadConfig();
  const server = createApp({ config }).listen(config.port, () => {
    console.log(`Virtual Event API listening on port ${config.port} (mail: ${config.mailMode})`);
  });
  server.on('error', (error) => {
    console.error(error.code === 'EADDRINUSE' ? `Port ${config.port} is already in use` : `Server startup failed: ${error.code ?? error.name}`);
    process.exitCode = 1;
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(() => { process.exitCode = 0; });
    });
  }
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  process.exitCode = 1;
}

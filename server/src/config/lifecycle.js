// What happens when the server is told to stop, or cannot start listening.

// Turns a listen error into a sentence that says what to do about it.
export function describeListenError(error, port) {
  if (error.code === 'EADDRINUSE') {
    return `Port ${port} is already in use. Stop the other program, or set PORT to a free port.`;
  }
  if (error.code === 'EACCES') {
    return `The server is not allowed to listen on port ${port}. Set PORT to a number above 1023.`;
  }
  return `The server could not start listening on port ${port} (${error.code ?? error.name}).`;
}

// Returns the function to call on SIGINT or SIGTERM: stop taking new requests, let the
// running ones finish, close the database, then exit. If that takes too long, exit anyway.
export function createShutdown({ server, closeDatabase, exit, timeoutMs = 10_000 }) {
  let started = false;

  return async function shutdown(signal) {
    if (started) return; // a second Ctrl+C must not start it again
    started = true;
    console.log(`${signal} received: finishing open requests, then closing.`);

    const timer = setTimeout(() => {
      console.error('Open requests did not finish in time. Exiting anyway.');
      exit(1);
    }, timeoutMs);
    timer.unref();

    try {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        // Keep-alive connections with nothing running would otherwise hold the server open.
        server.closeIdleConnections();
      });
      await closeDatabase();
      exit(0);
    } catch (error) {
      console.error(`Shutdown failed: ${error.message}`);
      exit(1);
    }
  };
}

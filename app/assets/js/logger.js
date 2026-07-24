(() => {
  'use strict';

  window.Logger = {
    log: async (message) => {
      console.log(`[Logger] ${message}`);
      try {
        await fetch('/api/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message })
        });
      } catch (e) {
        // Ignore errors if server is not running
      }
    },
    error: async (message) => {
      console.error(`[Logger] ${message}`);
      try {
        await fetch('/api/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: `ERROR: ${message}` })
        });
      } catch (e) {
        // Ignore errors
      }
    }
  };
})();

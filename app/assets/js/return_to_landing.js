(() => {
  'use strict';

  const btn = document.getElementById('backToLanding');
  if (!btn) return;

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.textContent = 'Clearing...';

    if (window.DataStore?.clearImport) {
      try {
        await window.DataStore.clearImport();
      } catch (err) {
        // Ignore clear errors
      }
    }

    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('ig_messages_list_v1')) {
        localStorage.removeItem(key);
      }
    });

    window.location.href = '../index.html';
  });
})();

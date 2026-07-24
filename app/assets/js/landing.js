(() => {
  'use strict';

  const zipBtn = document.getElementById('importZipBtn');
  const zipInput = document.getElementById('importZipInput');
  const folderBtn = document.getElementById('importFolderBtn');
  const folderInput = document.getElementById('importFolderInput');
  const autoBtn = document.getElementById('autoCheckBtn');
  const statusEl = document.getElementById('landingStatus');

  if (!zipBtn || !zipInput || !folderBtn || !folderInput || !autoBtn || !statusEl) return;

  const setStatus = (text, isError = false) => {
    statusEl.textContent = text;
    statusEl.dataset.state = isError ? 'error' : '';
  };

  const logToTerminal = (message) => {
    if (window.Logger) {
      window.Logger.log(message);
    }
  };

  const openDashboard = () => {
    window.location.href = 'app/index.html';
  };

  const checkLocalData = async () => {
    setStatus('Checking local data...');

    if (window.DataStore?.ready) {
      await window.DataStore.ready();
    }

    if (window.DataStore?.isImported?.()) {
      await logToTerminal('Using previously imported data');
      openDashboard();
      return;
    }

    // 1. Check for pre-calculated stats
    const hasStats = await fetch('data/data_stats.json', { cache: 'no-store' })
      .then((res) => res.ok)
      .catch(() => false);

    if (hasStats) {
      await logToTerminal('Using local data_stats.json');
      openDashboard();
      return;
    }

    // 2. Check for raw source files (unpacked export)
    const sourceChecks = [
      'data/sources/connections/followers_and_following/followers_1.json',
      'data/sources/personal_information/personal_information/personal_information.json',
      'data/sources/personal_information/personal_information.json'
    ];

    for (const path of sourceChecks) {
      const exists = await fetch(path, { cache: 'no-store' })
        .then((res) => res.ok)
        .catch(() => false);
      
      if (exists) {
        await logToTerminal('Using local unpacked source files');
        openDashboard();
        return;
      }
    }

    // 3. Check for a ZIP file in the data directory
    try {
      const zipPath = 'data/instagram_data.zip';
      const zipRes = await fetch(zipPath, { method: 'HEAD' }).catch(() => null);
      
      if (zipRes && zipRes.ok) {
        setStatus('Found instagram_data.zip. Importing...');
        await logToTerminal('Found instagram_data.zip. Starting auto-import...');
        const blob = await fetch(zipPath).then(r => r.blob());
        // Create a File object from the Blob to satisfy DataStore.importZip
        const file = new File([blob], 'instagram_data.zip', { type: 'application/zip', lastModified: new Date().getTime() });
        await window.DataStore.importZip(file);
        await logToTerminal('IMPORTED VIA AUTO-ZIP: instagram_data.zip');
        openDashboard();
        return;
      }
    } catch (e) {
      console.warn('Auto-zip check failed', e);
      await logToTerminal(`Auto-zip check failed: ${e.message}`);
    }

    setStatus('No local data found. Please ensure "data/sources" exists or import a ZIP.', true);
  };

  const handleZip = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setStatus('Please choose a .zip file.', true);
      return;
    }

    setStatus('Importing ZIP...');
    try {
      await window.DataStore.importZip(file);
      await logToTerminal(`IMPORTED VIA ZIP: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
      openDashboard();
    } catch (err) {
      setStatus(`ZIP import failed: ${err.message}`, true);
      await logToTerminal(`ZIP import failed: ${err.message}`);
    }
  };

  const handleFolder = async (files) => {
    if (!files || files.length === 0) return;
    setStatus('Importing folder...');
    try {
      await window.DataStore.importFolder(files);
      await logToTerminal(`IMPORTED VIA FOLDER: ${files.length} files`);
      openDashboard();
    } catch (err) {
      setStatus(`Folder import failed: ${err.message}`, true);
      await logToTerminal(`Folder import failed: ${err.message}`);
    }
  };

  const updateCapability = () => {
    if (!window.DataStore?.supportsZip?.()) {
      zipBtn.disabled = true;
      setStatus('ZIP import unavailable (zip.js or IndexedDB missing).', true);
    }

    if (!window.DataStore?.supportsFolder?.()) {
      folderBtn.disabled = true;
    }
  };

  const updateState = () => {
    if (window.DataStore?.isImported?.()) {
      const meta = window.DataStore.getImportMeta?.() || {};
      const name = meta.name || 'Imported data';
      setStatus(`Imported data detected: ${name}. You can continue.`);
    }
  };

  zipBtn.addEventListener('click', () => zipInput.click());
  zipInput.addEventListener('change', () => handleZip(zipInput.files[0]));

  folderBtn.addEventListener('click', () => folderInput.click());
  folderInput.addEventListener('change', () => handleFolder(folderInput.files));

  autoBtn.addEventListener('click', checkLocalData);

  if (window.DataStore?.ready) {
    window.DataStore.ready().then(() => {
      updateCapability();
      updateState();
    });
  } else {
    updateCapability();
  }
})();

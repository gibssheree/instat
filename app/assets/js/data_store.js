(() => {
  'use strict';

  const DB_NAME = 'ig-export-store';
  const STORE_NAME = 'imports';
  const IMPORT_KEY = 'instagram-export';
  const KNOWN_ROOTS = [
    'your_instagram_activity',
    'connections',
    'ads_information',
    'logged_information',
    'personal_information',
    'security_and_login_information',
    'media'
  ];

  const DataStore = {
    mode: 'local',
    zipBlob: null,
    zipMeta: null,
    zipEntries: new Map(),
    zipReader: null,
    rootPrefix: '',
    blobUrlCache: new Map(),
    folderEntries: new Map(),
    folderMeta: null,
    readyPromise: null,

    supportsZip() {
      return Boolean(window.zip && window.indexedDB);
    },

    supportsFolder() {
      return Boolean(window.indexedDB && window.File);
    },

    async ready() {
      if (!this.readyPromise) {
        this.readyPromise = this.init();
      }
      return this.readyPromise;
    },

    async init() {
      const payload = await this.loadImportFromDb();
      if (!payload) return;

      const payloadType = payload.type || (payload.blob ? 'zip' : null);

      if (payloadType === 'zip' && payload.blob) {
        if (!this.supportsZip()) return;
        this.zipBlob = payload.blob;
        this.zipMeta = payload.meta || null;
        await this.openZip(this.zipBlob);
        this.mode = 'import';
      }

      if (payloadType === 'folder' && payload.files) {
        if (!this.supportsFolder()) return;
        this.folderMeta = payload.meta || null;
        await this.openFolder(payload.files);
        this.mode = 'folder';
      }
    },

    isImported() {
      return this.mode === 'import' || this.mode === 'folder';
    },

    getImportMeta() {
      return this.mode === 'folder' ? this.folderMeta : this.zipMeta;
    },

    getCacheKey() {
      if (!this.isImported()) return 'local';
      const meta = this.getImportMeta() || {};
      const prefix = this.mode === 'folder' ? 'folder' : 'zip';
      return `${prefix}:${meta.name || 'import'}:${meta.size || 0}:${meta.lastModified || 0}`;
    },

    async importZip(file) {
      if (!this.supportsZip()) {
        throw new Error('ZIP import is not supported in this browser.');
      }
      if (!file) throw new Error('No file provided.');

      this.zipBlob = file;
      this.zipMeta = {
        name: file.name,
        size: file.size,
        lastModified: file.lastModified
      };

      await this.openZip(file);
      const saved = await this.saveImportToDb({
        type: 'zip',
        blob: this.zipBlob,
        meta: this.zipMeta
      });
      if (!saved) {
        throw new Error('Failed to save ZIP import. Try using the local data folder.');
      }
      this.mode = 'import';
    },

    async importFolder(fileList) {
      if (!this.supportsFolder()) {
        throw new Error('Folder import is not supported in this browser.');
      }

      const files = Array.from(fileList || []);
      if (!files.length) {
        throw new Error('No files provided.');
      }

      const entries = files.map((file) => {
        const relPath = file.webkitRelativePath || file.name;
        return {
          path: this.normalizePath(relPath),
          file: file
        };
      });

      this.folderMeta = {
        name: files[0]?.webkitRelativePath?.split('/')[0] || 'Folder import',
        size: files.reduce((sum, file) => sum + (file.size || 0), 0),
        lastModified: Date.now()
      };
      this.zipBlob = null;
      this.zipMeta = null;

      if (this.zipReader) {
        try {
          await this.zipReader.close();
        } catch (err) {
          // Ignore close errors
        }
        this.zipReader = null;
      }

      await this.openFolder(entries);
      const saved = await this.saveImportToDb({
        type: 'folder',
        meta: this.folderMeta,
        files: entries
      });
      if (!saved) {
        throw new Error('Failed to save folder import. Try ZIP import instead.');
      }

      this.mode = 'folder';
    },

    async clearImport() {
      this.mode = 'local';
      this.zipBlob = null;
      this.zipMeta = null;
      this.folderMeta = null;
      this.rootPrefix = '';
      this.zipEntries.clear();
      this.folderEntries.clear();
      this.revokeBlobUrls();
      if (this.zipReader) {
        try {
          await this.zipReader.close();
        } catch (err) {
          // Ignore close errors
        }
      }
      this.zipReader = null;
      await this.deleteImportFromDb();
    },

    async openZip(blob) {
      if (!window.zip) {
        throw new Error('zip.js not loaded.');
      }

      if (this.zipReader) {
        try {
          await this.zipReader.close();
        } catch (err) {
          // Ignore close errors
        }
      }

      this.zipReader = new window.zip.ZipReader(new window.zip.BlobReader(blob));
      const entries = await this.zipReader.getEntries();
      this.zipEntries = new Map(entries.map((entry) => [this.normalizePath(entry.filename), entry]));
      this.folderEntries.clear();
      this.rootPrefix = this.detectRootPrefix(this.zipEntries);
      this.revokeBlobUrls();
    },

    async openFolder(entries) {
      this.folderEntries = new Map(entries.map((entry) => [this.normalizePath(entry.path), entry]));
      this.zipEntries.clear();
      this.rootPrefix = this.detectRootPrefix(this.folderEntries);
      this.revokeBlobUrls();
    },

    normalizePath(path) {
      if (!path) return '';
      let normalized = String(path).replace(/\\/g, '/');

      while (normalized.startsWith('../')) normalized = normalized.slice(3);
      if (normalized.startsWith('./')) normalized = normalized.slice(2);
      if (normalized.startsWith('/')) normalized = normalized.slice(1);

      return normalized;
    },

    ensureTrailingSlash(path) {
      if (!path) return '';
      return path.endsWith('/') ? path : `${path}/`;
    },

    detectRootPrefix(entriesMap) {
      const map = entriesMap || this.getEntryMap();
      if (!map) return '';
      for (const key of map.keys()) {
        for (const root of KNOWN_ROOTS) {
          const marker = `${root}/`;
          const index = key.indexOf(marker);
          if (index > 0) {
            return key.slice(0, index);
          }
        }
      }
      return '';
    },

    getEntryMap() {
      if (this.mode === 'import') return this.zipEntries;
      if (this.mode === 'folder') return this.folderEntries;
      return null;
    },

    getEntryKeys() {
      const map = this.getEntryMap();
      return map ? map.keys() : [];
    },

    buildCandidates(normalizedPath) {
      const candidates = [];
      const pushUnique = (value) => {
        if (!value || candidates.includes(value)) return;
        candidates.push(value);
      };

      pushUnique(normalizedPath);
      if (normalizedPath.startsWith('data/sources/')) {
        pushUnique(normalizedPath.replace(/^data\/sources\//, ''));
      }
      if (normalizedPath.startsWith('sources/')) {
        pushUnique(normalizedPath.replace(/^sources\//, ''));
      }
      if (normalizedPath.startsWith('data/')) {
        pushUnique(normalizedPath.replace(/^data\//, ''));
      }

      if (this.rootPrefix) {
        candidates.slice().forEach((candidate) => {
          pushUnique(this.rootPrefix + candidate);
        });
      }

      return candidates;
    },

    resolveEntryPath(path) {
      const normalized = this.normalizePath(path);
      const candidates = this.buildCandidates(normalized);
      const map = this.getEntryMap();
      if (!map) return null;

      for (const candidate of candidates) {
        if (map.has(candidate)) {
          return candidate;
        }
      }
      return null;
    },

    resolvePrefixCandidates(prefix) {
      const normalized = this.ensureTrailingSlash(this.normalizePath(prefix));
      const candidates = this.buildCandidates(normalized).map((value) => this.ensureTrailingSlash(value));
      return Array.from(new Set(candidates));
    },

    async getJson(path) {
      if (this.mode !== 'import') {
        if (this.mode === 'folder') {
          return this.readJsonFromFolder(path);
        }
        return this.fetchJson(path);
      }

      const resolved = this.resolveEntryPath(path);
      if (!resolved) {
        if (window.Logger) {
          window.Logger.log(`MISSING FILE: ${path}`);
        }
        return null;
      }

      const entry = this.zipEntries.get(resolved);
      if (!entry) return null;

      try {
        const text = await entry.getData(new window.zip.TextWriter());
        return JSON.parse(text);
      } catch (err) {
        console.warn('Failed to parse JSON from ZIP entry', resolved, err);
        if (window.Logger) {
          window.Logger.error(`JSON PARSE ERROR: ${resolved} - ${err.message}`);
        }
        return null;
      }
    },

    async getText(path) {
      if (this.mode !== 'import') {
        if (this.mode === 'folder') {
          return this.readTextFromFolder(path);
        }
        return this.fetchText(path);
      }

      const resolved = this.resolveEntryPath(path);
      if (!resolved) return null;

      const entry = this.zipEntries.get(resolved);
      if (!entry) return null;

      try {
        return await entry.getData(new window.zip.TextWriter());
      } catch (err) {
        console.warn('Failed to read text from ZIP entry', resolved, err);
        return null;
      }
    },

    async getBlobUrl(path, mimeType = '') {
      if (this.mode !== 'import') {
        if (this.mode === 'folder') {
          return this.getFolderBlobUrl(path);
        }
        return path;
      }

      const resolved = this.resolveEntryPath(path);
      if (!resolved) return null;

      if (this.blobUrlCache.has(resolved)) {
        return this.blobUrlCache.get(resolved);
      }

      const entry = this.zipEntries.get(resolved);
      if (!entry) return null;

      const mime = mimeType || this.getMimeType(resolved);
      const blob = await entry.getData(new window.zip.BlobWriter(mime));
      const url = URL.createObjectURL(blob);
      this.blobUrlCache.set(resolved, url);
      return url;
    },

    async readJsonFromFolder(path) {
      const resolved = this.resolveEntryPath(path);
      if (!resolved) return null;
      const entry = this.folderEntries.get(resolved);
      if (!entry?.file) return null;

      try {
        const text = await entry.file.text();
        return JSON.parse(text);
      } catch (err) {
        console.warn('Failed to parse JSON from folder entry', resolved, err);
        return null;
      }
    },

    async readTextFromFolder(path) {
      const resolved = this.resolveEntryPath(path);
      if (!resolved) return null;
      const entry = this.folderEntries.get(resolved);
      if (!entry?.file) return null;

      try {
        return await entry.file.text();
      } catch (err) {
        console.warn('Failed to read text from folder entry', resolved, err);
        return null;
      }
    },

    async getFolderBlobUrl(path) {
      const resolved = this.resolveEntryPath(path);
      if (!resolved) return null;

      if (this.blobUrlCache.has(resolved)) {
        return this.blobUrlCache.get(resolved);
      }

      const entry = this.folderEntries.get(resolved);
      if (!entry?.file) return null;

      const url = URL.createObjectURL(entry.file);
      this.blobUrlCache.set(resolved, url);
      return url;
    },

    revokeBlobUrls() {
      for (const url of this.blobUrlCache.values()) {
        URL.revokeObjectURL(url);
      }
      this.blobUrlCache.clear();
    },

    async listFolders(prefix) {
      if (this.mode === 'folder') {
        return this.listFoldersFromEntries(prefix, this.folderEntries);
      }
      if (this.mode !== 'import') {
        return this.listFoldersFromDirectory(prefix);
      }

      const candidates = this.resolvePrefixCandidates(prefix);
      const folders = new Set();

      for (const key of this.zipEntries.keys()) {
        const match = candidates.find((candidate) => key.startsWith(candidate));
        if (!match) continue;

        const rest = key.slice(match.length);
        const next = rest.split('/')[0];
        if (next) folders.add(next);
      }

      return Array.from(folders);
    },

    async listFiles(prefix, options = {}) {
      if (this.mode === 'folder') {
        return this.listFilesFromEntries(prefix, options, this.folderEntries);
      }
      if (this.mode !== 'import') {
        return this.listFilesFromDirectory(prefix);
      }

      const recursive = options.recursive !== false;
      const candidates = this.resolvePrefixCandidates(prefix);
      const files = [];

      for (const [key, entry] of this.zipEntries.entries()) {
        const match = candidates.find((candidate) => key.startsWith(candidate));
        if (!match) continue;

        const rest = key.slice(match.length);
        if (!rest) continue;
        if (!recursive && rest.includes('/')) continue;
        if (rest.endsWith('/')) continue;

        files.push({
          path: key,
          name: rest.split('/').pop(),
          size: entry.uncompressedSize || 0
        });
      }

      return files;
    },

    async fetchJson(path) {
      try {
        const response = await fetch(path);
        if (!response.ok) return null;
        return await response.json();
      } catch (err) {
        return null;
      }
    },

    async fetchText(path) {
      try {
        const response = await fetch(path);
        if (!response.ok) return null;
        return await response.text();
      } catch (err) {
        return null;
      }
    },

    async listFoldersFromDirectory(prefix) {
      const normalized = this.ensureTrailingSlash(prefix);
      const html = await this.fetchText(normalized);
      if (!html) return [];

      const doc = new DOMParser().parseFromString(html, 'text/html');
      const links = Array.from(doc.querySelectorAll('a'));

      return links
        .map((anchor) => anchor.getAttribute('href'))
        .filter((href) => href && href.endsWith('/') && href !== '../')
        .map((href) => href.replace(/\/$/, ''));
    },

    async listFilesFromDirectory(prefix) {
      const normalized = this.ensureTrailingSlash(prefix);
      const html = await this.fetchText(normalized);
      if (!html) return [];

      const doc = new DOMParser().parseFromString(html, 'text/html');
      const links = Array.from(doc.querySelectorAll('a'));

      return links
        .map((anchor) => anchor.getAttribute('href'))
        .filter((href) => href && href !== '../' && !href.endsWith('/'))
        .map((href) => ({
          path: normalized + href,
          name: href,
          size: 0
        }));
    },

    listFoldersFromEntries(prefix, entriesMap) {
      const candidates = this.resolvePrefixCandidates(prefix);
      const folders = new Set();

      for (const key of entriesMap.keys()) {
        const match = candidates.find((candidate) => key.startsWith(candidate));
        if (!match) continue;

        const rest = key.slice(match.length);
        const next = rest.split('/')[0];
        if (next) folders.add(next);
      }

      return Array.from(folders);
    },

    listFilesFromEntries(prefix, options, entriesMap) {
      const recursive = options.recursive !== false;
      const candidates = this.resolvePrefixCandidates(prefix);
      const files = [];

      for (const [key, entry] of entriesMap.entries()) {
        const match = candidates.find((candidate) => key.startsWith(candidate));
        if (!match) continue;

        const rest = key.slice(match.length);
        if (!rest) continue;
        if (!recursive && rest.includes('/')) continue;
        if (rest.endsWith('/')) continue;

        const file = entry.file;
        files.push({
          path: key,
          name: file?.name || rest.split('/').pop(),
          size: file?.size || 0
        });
      }

      return files;
    },

    getMimeType(path) {
      const ext = String(path).toLowerCase().split('.').pop();
      switch (ext) {
        case 'jpg':
        case 'jpeg':
          return 'image/jpeg';
        case 'png':
          return 'image/png';
        case 'gif':
          return 'image/gif';
        case 'webp':
          return 'image/webp';
        case 'heic':
          return 'image/heic';
        case 'mp4':
          return 'video/mp4';
        case 'mov':
          return 'video/quicktime';
        case 'mp3':
          return 'audio/mpeg';
        case 'm4a':
          return 'audio/mp4';
        case 'wav':
          return 'audio/wav';
        default:
          return '';
      }
    },

    async openDb() {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    },

    async loadImportFromDb() {
      try {
        const db = await this.openDb();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const request = store.get(IMPORT_KEY);
          request.onsuccess = () => resolve(request.result || null);
          request.onerror = () => reject(request.error);
        });
      } catch (err) {
        console.warn('Failed to load import from IndexedDB', err);
        return null;
      }
    },

    async saveImportToDb(payload) {
      try {
        const db = await this.openDb();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const request = store.put(payload, IMPORT_KEY);
          request.onerror = () => reject(request.error);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error || request.error);
          tx.onabort = () => reject(tx.error || request.error);
        });
      } catch (err) {
        console.warn('Failed to save import to IndexedDB', err);
        return false;
      }
    },

    async deleteImportFromDb() {
      try {
        const db = await this.openDb();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const request = store.delete(IMPORT_KEY);
          request.onerror = () => reject(request.error);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error || request.error);
          tx.onabort = () => reject(tx.error || request.error);
        });
      } catch (err) {
        console.warn('Failed to delete import from IndexedDB', err);
        return false;
      }
    }
  };

  window.DataStore = DataStore;
})();

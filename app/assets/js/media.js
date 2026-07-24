// Media Viewer JavaScript
let allMedia = [];
let currentCategory = 'all';
let filteredMedia = [];

const getJson = async (path) => {
  if (window.DataStore?.getJson) {
    return window.DataStore.getJson(path);
  }

  try {
    const response = await fetch(path);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    return null;
  }
};

const listFiles = async (path, options = {}) => {
  if (window.DataStore?.listFiles) {
    return window.DataStore.listFiles(path, options);
  }
  return [];
};

const getBlobUrl = async (path) => {
  if (window.DataStore?.getBlobUrl) {
    return window.DataStore.getBlobUrl(path);
  }
  return path;
};

const resolveMediaPath = (path) => {
  if (!path) return path;
  if (path.startsWith('../')) return path;
  if (path.startsWith('data/')) return `../${path}`;
  if (path.startsWith('media/')) return `../data/sources/${path}`;
  if (path.startsWith('sources/')) return `../data/${path}`;
  return `../${path}`;
};

const loadMediaData = async () => {
  try {
    const data = await getJson('../data/data_stats.json');
    if (data?.media && (data.media.total > 0 || (data.media.stories && data.media.stories.length > 0))) return data.media;

    const files = await listFiles('../data/sources/media/', { recursive: true });
    if (files.length > 0) return buildMediaStats(files);

    return {
      stories: [],
      archived_posts: [],
      profile: [],
      by_type: {},
      total: 0
    };
  } catch (error) {
    return {
      stories: [],
      archived_posts: [],
      profile: [],
      by_type: {},
      total: 0
    };
  }
};

const buildMediaStats = (files) => {
  const mediaData = {
    stories: [],
    archived_posts: [],
    profile: [],
    by_type: {},
    total: 0
  };

  files.forEach(file => {
    const path = file.path.replace(/\\/g, '/');
    const lower = path.toLowerCase();
    const ext = file.name.includes('.') ? `.${file.name.split('.').pop().toLowerCase()}` : '';

    if (ext) {
      mediaData.by_type[ext] = (mediaData.by_type[ext] || 0) + 1;
    }

    const entry = {
      path: file.path,
      name: file.name,
      ext: ext || 'unknown',
      size: file.size || 0
    };

    if (lower.includes('/stories/')) {
      mediaData.stories.push(entry);
    } else if (lower.includes('/archived_posts/') || lower.includes('/posts/')) {
      mediaData.archived_posts.push(entry);
    } else if (lower.includes('/profile/')) {
      mediaData.profile.push(entry);
    }
  });

  if (window.Logger) {
    window.Logger.log(`Media Scan: Found ${mediaData.stories.length} stories, ${mediaData.archived_posts.length} posts/archived, ${mediaData.profile.length} profile photos.`);
  }

  mediaData.total = files.length;
  return mediaData;
};

const formatFileSize = (bytes) => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
};

const isVideoFile = (filename) => {
  const videoExts = ['.mp4', '.mov', '.avi', '.webm'];
  return videoExts.some(ext => filename.toLowerCase().endsWith(ext));
};

const renderMedia = async (mediaList) => {
  const container = document.getElementById('mediaContainer');
  
  if (!mediaList || mediaList.length === 0) {
    container.innerHTML = '<div class="no-data">No media files found in this category</div>';
    return;
  }

  const grid = document.createElement('div');
  grid.className = 'media-grid';

  for (const item of mediaList) {
    const card = document.createElement('div');
    card.className = 'media-item';
    
    const isVideo = isVideoFile(item.name);
    const mediaPath = resolveMediaPath(item.path);
    const mediaUrl = await getBlobUrl(mediaPath);
    if (!mediaUrl) continue;
    
    card.innerHTML = `
      <div style="position: relative; height: 250px; background: var(--card-bg);">
        ${isVideo ? 
          `<video class="media-thumbnail" preload="metadata">
            <source src="${mediaUrl}" type="video/mp4">
          </video>
          <div class="video-icon">Play</div>` :
          `<img class="media-thumbnail" src="${mediaUrl}" alt="${item.name}" loading="lazy">`
        }
      </div>
      <div class="media-info">
        <div class="media-name">${item.name}</div>
        <div class="media-meta">${item.ext.toUpperCase()} • ${formatFileSize(item.size)}</div>
      </div>
    `;

    card.addEventListener('click', () => openLightbox(item));
    grid.appendChild(card);
  }

  container.innerHTML = '';
  container.appendChild(grid);
};

const openLightbox = async (item) => {
  const lightbox = document.getElementById('lightbox');
  const media = document.getElementById('lightboxMedia');
  const mediaPath = resolveMediaPath(item.path);
  const mediaUrl = await getBlobUrl(mediaPath);
  if (!mediaUrl) return;
  
  if (isVideoFile(item.name)) {
    media.outerHTML = `<video class="lightbox-media" id="lightboxMedia" controls autoplay><source src="${mediaUrl}" type="video/mp4"></video>`;
  } else {
    const newMedia = document.createElement('img');
    newMedia.id = 'lightboxMedia';
    newMedia.className = 'lightbox-media';
    newMedia.src = mediaUrl;
    newMedia.alt = item.name;
    media.replaceWith(newMedia);
  }
  
  lightbox.classList.add('active');
};

const closeLightbox = () => {
  const lightbox = document.getElementById('lightbox');
  const media = document.getElementById('lightboxMedia');
  if (media.tagName === 'VIDEO') {
    media.pause();
  }
  lightbox.classList.remove('active');
};

const filterMedia = async () => {
  const searchTerm = document.getElementById('searchInput').value.toLowerCase();
  const typeFilter = document.getElementById('typeFilter').value;

  let filtered = [...allMedia];

  if (currentCategory !== 'all') {
    filtered = allMedia.filter(item => item.category === currentCategory);
  }

  if (searchTerm) {
    filtered = filtered.filter(item => 
      item.name.toLowerCase().includes(searchTerm)
    );
  }

  if (typeFilter) {
    filtered = filtered.filter(item => 
      item.ext.toLowerCase() === typeFilter.toLowerCase()
    );
  }

  filteredMedia = filtered;
  await renderMedia(filtered);
};

const init = async () => {
  const mediaData = await loadMediaData();
  
  if (!mediaData) return;

  document.getElementById('totalCount').textContent = mediaData.total.toLocaleString();
  document.getElementById('storiesCount').textContent = mediaData.stories.length.toLocaleString();
  document.getElementById('archivedCount').textContent = mediaData.archived_posts.length.toLocaleString();
  document.getElementById('profileCount').textContent = mediaData.profile.length.toLocaleString();

  allMedia = [
    ...mediaData.stories.map(m => ({...m, category: 'stories'})),
    ...mediaData.archived_posts.map(m => ({...m, category: 'archived_posts'})),
    ...mediaData.profile.map(m => ({...m, category: 'profile'}))
  ];

  await filterMedia();

  document.querySelectorAll('.media-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.media-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentCategory = tab.dataset.category;
      filterMedia();
    });
  });

  document.getElementById('searchInput').addEventListener('input', filterMedia);
  document.getElementById('typeFilter').addEventListener('change', filterMedia);
  document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
  document.getElementById('lightbox').addEventListener('click', (e) => {
    if (e.target.id === 'lightbox') closeLightbox();
  });
};

const startMedia = () => {
  const ready = window.DataStore?.ready ? window.DataStore.ready() : Promise.resolve();
  ready.then(init);
};

startMedia();

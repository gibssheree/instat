// Instagram Messages Browser
const conversationsList = document.getElementById('conversationsList');
const conversationDetail = document.getElementById('conversationDetail');
const conversationSearch = document.getElementById('conversationSearch');

let allConversations = [];
let currentConversation = null;
let cacheKey = 'ig_messages_list_v1';

let selfIdentity = { names: new Set(), source: 'unknown' };

// Cache system
const cache = {
  messages: new Map(),
  media: new Map(),

  getMessages: function (key) {
    return this.messages.get(key);
  },

  setMessages: function (key, data) {
    this.messages.set(key, data);
  },

  getMedia: function (key) {
    return this.media.get(key);
  },

  setMedia: function (key, data) {
    this.media.set(key, data);
  },

  clear: function () {
    this.messages.clear();
    this.media.clear();
  }
};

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

const listFolders = async (path) => {
  if (window.DataStore?.listFolders) {
    return window.DataStore.listFolders(path);
  }
  return [];
};

const listFiles = async (path) => {
  if (window.DataStore?.listFiles) {
    return window.DataStore.listFiles(path);
  }
  return [];
};

const getBlobUrl = async (path) => {
  if (window.DataStore?.getBlobUrl) {
    return window.DataStore.getBlobUrl(path);
  }
  return path;
};

// Utility functions
const decodeUnicode = (str) => {
  if (!str) return '';
  try {
    return decodeURIComponent(escape(str));
  } catch (e) {
    return str;
  }
};

const formatMessageTime = (timestamp_ms) => {
  if (!timestamp_ms) return 'Unknown';
  const date = new Date(timestamp_ms);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const getInitials = (name) => {
  if (!name) return '?';
  const decoded = decodeUnicode(name);
  const parts = decoded.split(' ');
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return decoded.substring(0, 2).toUpperCase();
};

const normalizeName = (name) => decodeUnicode(name || '').trim().toLowerCase();

const getSelfIdentityStorageKey = () => {
  const suffix = window.DataStore?.getCacheKey ? window.DataStore.getCacheKey() : 'local';
  return `ig_self_identity_v1:${suffix}`;
};

const getSelfIdentityCacheKey = () => {
  if (!selfIdentity?.names || selfIdentity.names.size === 0) return 'unknown';
  return Array.from(selfIdentity.names).sort().join('|');
};

const buildSelfIdentity = (names, source) => {
  const normalized = names.map(normalizeName).filter(Boolean);
  if (!normalized.length) return null;
  return { names: new Set(normalized), source: source || 'unknown' };
};

const setSelfIdentity = (identity) => {
  if (!identity) return;
  selfIdentity = identity;
  try {
    localStorage.setItem(getSelfIdentityStorageKey(), JSON.stringify({
      names: Array.from(identity.names),
      source: identity.source
    }));
  } catch (e) {
    // Ignore storage errors
  }
};

const loadSelfIdentityFromCache = () => {
  try {
    const raw = localStorage.getItem(getSelfIdentityStorageKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.names)) return null;
    return buildSelfIdentity(parsed.names, parsed.source || 'cache');
  } catch (e) {
    return null;
  }
};

const extractIdentityFromEntries = (entries) => {
  for (const entry of entries) {
    const map = entry?.string_map_data;
    if (!map) continue;
    const username = map.Username?.value || map['User Name']?.value;
    const name = map.Name?.value || map['Full Name']?.value || map['Full name']?.value;
    if (username || name) {
      return { username, name };
    }
  }
  return null;
};

const extractSelfIdentityFromProfile = (data) => {
  if (!data) return null;
  const entries = [];
  if (Array.isArray(data.profile_user)) entries.push(...data.profile_user);
  if (Array.isArray(data.profile)) entries.push(...data.profile);
  if (Array.isArray(data.account_information)) entries.push(...data.account_information);
  if (Array.isArray(data)) entries.push(...data);
  if (data.string_map_data) entries.push(data);

  const extracted = extractIdentityFromEntries(entries);
  if (!extracted) return null;

  const names = [];
  if (extracted.username) names.push(extracted.username);
  if (extracted.name) names.push(extracted.name);

  return buildSelfIdentity(names, 'profile');
};

const resolveSelfIdentity = async () => {
  const cached = loadSelfIdentityFromCache();
  if (cached) {
    selfIdentity = cached;
    return cached;
  }

  const profilePaths = [
    '../data/sources/personal_information/personal_information.json',
    '../data/sources/personal_information/personal_information/personal_information.json',
    '../data/sources/personal_information/personal_information/profile.json',
    '../data/sources/personal_information/personal_information/account_information.json'
  ];

  for (const path of profilePaths) {
    const data = await getJson(path);
    const identity = extractSelfIdentityFromProfile(data);
    if (identity) {
      setSelfIdentity(identity);
      return identity;
    }
  }

  return selfIdentity;
};

const inferSelfNameFromConversation = (conversation, data) => {
  const folder = conversation?.folder;
  const participants = data?.participants;

  if (!folder || !Array.isArray(participants) || participants.length < 2) return null;

  const normalizedFolder = normalizeName(folder);
  const names = participants.map(p => p?.name).filter(Boolean);
  const normalized = names.map(normalizeName);

  if (normalized.length === 2) {
    // Check if one of the participants matches the start of the folder name
    let otherIndex = normalized.findIndex(name => 
      normalizedFolder === name || 
      normalizedFolder.startsWith(name + '_')
    );

    // Fallback to old logic if not found (splitting by first underscore)
    if (otherIndex === -1) {
        const folderBase = folder.split('_')[0];
        const normalizedBase = normalizeName(folderBase);
        otherIndex = normalized.indexOf(normalizedBase);
    }

    if (otherIndex !== -1) {
      const selfIndex = otherIndex === 0 ? 1 : 0;
      return names[selfIndex];
    }
  }

  return null;
};

const getSelfIdentityNames = (conversation, data) => {
  const names = new Set(selfIdentity?.names || []);

  // Always try to infer from conversation to catch name changes or aliases
  const inferred = inferSelfNameFromConversation(conversation, data);
  if (inferred) {
    names.add(normalizeName(inferred));
  }

  return names;
};

const getMessageCacheKey = (conversation) => {
  const identityKey = getSelfIdentityCacheKey();
  return `${conversation.path}::${identityKey}`;
};

// Loading spinner HTML
const getLoadingSpinner = (text = 'Loading...') => `
  <div class="loading-spinner">
    <div class="spinner"></div>
    <div class="loading-text">${text}</div>
  </div>
`;

// Concurrency helper
const pMap = async (array, mapper, concurrency = 30) => {
  const results = new Array(array.length);
  const queue = array.entries();
  const worker = async () => {
    for (const [index, item] of queue) {
      try {
        results[index] = await mapper(item);
      } catch (e) {
        results[index] = null;
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  return results;
};

// Load conversations from data folder
const loadConversations = async () => {
  const cacheKeySuffix = window.DataStore?.getCacheKey ? window.DataStore.getCacheKey() : 'local';
  cacheKey = `ig_messages_list_v1:${cacheKeySuffix}`;
  const cached = localStorage.getItem(cacheKey);

  if (cached) {
    try {
      allConversations = JSON.parse(cached);
      renderConversationsList(allConversations);
      console.log('Loaded conversations from cache');
      // We can optionally refresh in background, but for now let's trust cache
      // To force refresh, we could add a button or check date?
      // Let's do a "stale-while-revalidate" strategy equivalent:
      // Fetch in background to check if count changed? Hard without index file.
      // For now, just return to give instant speed.
      // We'll add a 'Refresh' button in the UI instead.
    } catch (e) {
      console.error('Cache parse error', e);
      localStorage.removeItem(cacheKey);
    }
  }

  // If no cache, or if we decide to refresh (logic below)
  if (!conversationsList.querySelector('.conversation-item')) {
    conversationsList.innerHTML = getLoadingSpinner('Loading conversations...');
  }

  // Only fetch if not cached (or if we want to force update - handled by UI action later)
  if (cached && allConversations.length > 0) return;

  try {
    const conversations = [];

    // Load inbox conversations
    const inboxFolders = await listFolders('../data/sources/your_instagram_activity/messages/inbox/');

    for (const folder of inboxFolders) {
      conversations.push({
        folder: folder,
        path: `../data/sources/your_instagram_activity/messages/inbox/${folder}/`,
        type: 'inbox'
      });
    }

    // Load message requests
    try {
      const requestsFolders = await listFolders('../data/sources/your_instagram_activity/messages/message_requests/');

      for (const folder of requestsFolders) {
        conversations.push({
          folder: folder,
          path: `../data/sources/your_instagram_activity/messages/message_requests/${folder}/`,
          type: 'request'
        });
      }
    } catch (e) {
      console.log('No message requests found');
    }

    // Optimized metadata loading with concurrency
    const fetchMetadata = async (conv) => {
      try {
        const messageData = await getJson(conv.path + 'message_1.json');
        if (!messageData) throw new Error('Missing message data');

        conv.participants = messageData.participants;
        conv.messageCount = messageData.messages?.length || 0;
        conv.lastMessage = messageData.messages?.[0];
        conv.title = conv.participants.map(p => decodeUnicode(p.name)).join(', ');
      } catch (e) {
        conv.title = conv.folder.split('_')[0];
        conv.messageCount = 0;
      }
      return conv;
    };

    // Run fetches in parallel chunks
    await pMap(conversations, fetchMetadata, 50);

    allConversations = conversations.sort((a, b) => {
      const timeA = a.lastMessage?.timestamp_ms || 0;
      const timeB = b.lastMessage?.timestamp_ms || 0;
      return timeB - timeA;
    });

    // Save to cache
    localStorage.setItem(cacheKey, JSON.stringify(allConversations));

    renderConversationsList(allConversations);
  } catch (error) {
    console.error('Error loading conversations:', error);
    conversationsList.innerHTML = `
      <div style="padding: 2rem; text-align: center; color: var(--ink-soft);">
        <p>Unable to load conversations</p>
        <p style="font-size: 0.85rem; margin-top: 0.5rem;">Make sure the data folder is accessible</p>
        <button onclick="localStorage.removeItem('${cacheKey}'); location.reload();" style="margin-top: 1rem; padding: 0.5rem 1rem; border: 1px solid currentColor; background: transparent; border-radius: 4px; cursor: pointer;">Retry</button>
      </div>
    `;
  }
};

// Render conversations list
const renderConversationsList = (conversations) => {
  if (conversations.length === 0) {
    conversationsList.innerHTML = '<div style="padding: 2rem; text-align: center; color: var(--ink-soft);">No conversations found</div>';
    return;
  }

  conversationsList.innerHTML = conversations.map(conv => `
    <div class="conversation-item" data-folder="${conv.folder}" data-type="${conv.type}">
      <div class="conversation-avatar">${getInitials(conv.title)}</div>
      <div class="conversation-name">${conv.title}</div>
      <div class="conversation-count">${conv.messageCount} messages${conv.type === 'request' ? ' • Request' : ''}</div>
    </div>
  `).join('');

  // Add click handlers
  document.querySelectorAll('.conversation-item').forEach(item => {
    item.addEventListener('click', () => {
      const folder = item.dataset.folder;
      const type = item.dataset.type;
      const conversation = allConversations.find(c => c.folder === folder && c.type === type);

      // Update active state
      document.querySelectorAll('.conversation-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      loadConversationDetail(conversation);
    });
  });
};

// Search conversations
conversationSearch.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase();
  const filtered = allConversations.filter(conv =>
    conv.title.toLowerCase().includes(query) ||
    conv.folder.toLowerCase().includes(query)
  );
  renderConversationsList(filtered);
});

// Load conversation detail with tabs
const loadConversationDetail = async (conversation) => {
  currentConversation = conversation;

  conversationDetail.classList.remove('empty');
  conversationDetail.innerHTML = `
    <div class="detail-header">
      <div class="detail-title">${conversation.title}</div>
      <div class="detail-meta">${conversation.messageCount} messages${conversation.type === 'request' ? ' • Message Request' : ''}</div>
    </div>
    <div class="detail-tabs">
      <button class="detail-tab active" data-tab="messages">Messages</button>
      <button class="detail-tab" data-tab="media">Media</button>
    </div>
    <div class="detail-content" id="detailContent">
      ${getLoadingSpinner('Loading messages...')}
    </div>
  `;

  // Tab switching
  const tabs = conversationDetail.querySelectorAll('.detail-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const tabType = tab.dataset.tab;
      if (tabType === 'messages') {
        loadMessages(conversation);
      } else if (tabType === 'media') {
        loadMedia(conversation);
      }
    });
  });

  // Load messages by default
  loadMessages(conversation);
};

// Load and display messages
const loadMessages = async (conversation) => {
  const detailContent = document.getElementById('detailContent');
  let cacheKey = getMessageCacheKey(conversation);

  // Check cache first
  const cachedData = cache.getMessages(cacheKey);
  if (cachedData) {
    console.log('Loading messages from cache');
    detailContent.innerHTML = cachedData;

    // Scroll to bottom
    setTimeout(() => {
      detailContent.scrollTop = detailContent.scrollHeight;
    }, 50);
    return;
  }

  detailContent.innerHTML = getLoadingSpinner('Loading messages...');

  try {
    const data = await getJson(conversation.path + 'message_1.json');
    if (!data) throw new Error('Missing message data');

    const messages = data.messages || [];
    const initialCacheKey = cacheKey;
    const selfNames = getSelfIdentityNames(conversation, data);
    const updatedCacheKey = getMessageCacheKey(conversation);

    if (updatedCacheKey !== initialCacheKey) {
      const cachedAfter = cache.getMessages(updatedCacheKey);
      if (cachedAfter) {
        console.log('Loading messages from cache');
        detailContent.innerHTML = cachedAfter;
        setTimeout(() => {
          detailContent.scrollTop = detailContent.scrollHeight;
        }, 50);
        return;
      }
      cacheKey = updatedCacheKey;
    }

    const messagesHTML = messages.slice().reverse().map((msg, index) => {
      const senderName = decodeUnicode(msg.sender_name || '');
      const isSent = selfNames.has(normalizeName(senderName));
      let content = decodeUnicode(msg.content || '(No text content)');
      const reactions = msg.reactions?.map(r => `${r.reaction} ${decodeUnicode(r.actor)}`).join(', ') || '';

      return `
        <div class="message-item ${isSent ? 'sent' : 'received'}" style="animation-delay: ${Math.min(index * 0.01, 0.5)}s">
          <div class="message-bubble">
            ${content.replace(/\n/g, '<br>')}
            ${reactions ? `<div class="message-reaction" style="margin-top: 0.5rem; font-size: 0.85rem; opacity: 0.8;">Reactions: ${reactions}</div>` : ''}
          </div>
          <div class="message-time">
            ${!isSent ? senderName + ' • ' : ''}${formatMessageTime(msg.timestamp_ms)}
          </div>
        </div>
      `;
    }).join('');

    const messagesView = `
      <div class="messages-view message-thread">
        ${messagesHTML || '<div style="text-align: center; padding: 2rem; color: var(--ink-soft);">No messages</div>'}
      </div>
    `;

    // Cache the rendered HTML
    cache.setMessages(cacheKey, messagesView);

    detailContent.innerHTML = messagesView;

    // Scroll to bottom
    setTimeout(() => {
      detailContent.scrollTop = detailContent.scrollHeight;
    }, 100);
  } catch (error) {
    console.error('Error loading messages:', error);
    detailContent.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--ink-soft);">Error loading messages</div>';
  }
};

// Load and display media
const loadMedia = async (conversation) => {
  const detailContent = document.getElementById('detailContent');
  let cacheKey = getMessageCacheKey(conversation);

  // Check cache first
  const cachedData = cache.getMedia(cacheKey);
  if (cachedData) {
    console.log('Loading media from cache');
    detailContent.innerHTML = cachedData;
    return;
  }

  detailContent.innerHTML = getLoadingSpinner('Loading media...');

  try {
    const allMediaFiles = [];
    const mediaFolders = ['photos', 'videos', 'audios'];

    // Fetch media from each subfolder
    for (const folder of mediaFolders) {
      try {
        const folderPath = conversation.path + folder + '/';
        const files = await listFiles(folderPath);

        const mapped = files
          .filter(file => file.name && (
            file.name.endsWith('.jpg') ||
            file.name.endsWith('.jpeg') ||
            file.name.endsWith('.png') ||
            file.name.endsWith('.gif') ||
            file.name.endsWith('.mp4') ||
            file.name.endsWith('.mov') ||
            file.name.endsWith('.webp') ||
            file.name.endsWith('.heic') ||
            file.name.endsWith('.mp3') ||
            file.name.endsWith('.m4a') ||
            file.name.endsWith('.wav')
          ))
          .map(file => ({
            path: file.path,
            type: folder,
            name: file.name
          }));

        allMediaFiles.push(...mapped);
      } catch (e) {
        // Folder doesn't exist or can't be accessed
        console.log(`No ${folder} folder found`);
      }
    }

    let mediaView;

    if (allMediaFiles.length === 0) {
      mediaView = `
        <div class="empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p>No media files in this conversation</p>
        </div>
      `;
    } else {
      const mediaHTML = await Promise.all(allMediaFiles.map(async file => {
        const isVideo = file.type === 'videos' || file.name.endsWith('.mp4') || file.name.endsWith('.mov');
        const isAudio = file.type === 'audios' || file.name.endsWith('.mp3') || file.name.endsWith('.m4a') || file.name.endsWith('.wav');
        const mediaUrl = await getBlobUrl(file.path);
        if (!mediaUrl) return '';

        if (isAudio) {
          return `
            <div class="media-item" style="display: flex; align-items: center; justify-content: center; background: var(--sand); aspect-ratio: 1;">
              <audio controls style="width: 90%;">
                <source src="${mediaUrl}" type="audio/mpeg">
              </audio>
            </div>
          `;
        } else if (isVideo) {
          return `
            <div class="media-item">
              <video src="${mediaUrl}" controls style="width: 100%; height: 100%; object-fit: cover;"></video>
            </div>
          `;
        } else {
          return `
            <div class="media-item">
              <img src="${mediaUrl}" alt="Media" loading="lazy" style="width: 100%; height: 100%; object-fit: cover;">
            </div>
          `;
        }
      }));

      mediaView = `
        <div style="margin-bottom: 1rem; padding: 0.75rem 1rem; background: var(--sand); border-radius: 8px; color: var(--ink-soft); font-size: 0.9rem;">
          Found ${allMediaFiles.length} media file${allMediaFiles.length !== 1 ? 's' : ''}
        </div>
        <div class="media-grid">
          ${mediaHTML.join('')}
        </div>
      `;
    }

    // Cache the rendered HTML
    cache.setMedia(cacheKey, mediaView);

    detailContent.innerHTML = mediaView;
  } catch (error) {
    console.error('Error loading media:', error);
    detailContent.innerHTML = '<div style="text-align: center; padding: 2rem; color: var(--ink-soft);">Error loading media</div>';
  }
};

// Lightbox functionality
const initLightbox = () => {
  const lightbox = document.getElementById('mediaLightbox');
  const lightboxContent = document.getElementById('lightboxMediaContainer');
  const closeBtn = document.getElementById('lightboxClose');

  if (!lightbox || !lightboxContent || !closeBtn) {
    console.error('Lightbox elements missing');
    return;
  }

  // Close handler
  const closeLightbox = () => {
    lightbox.classList.remove('active');
    lightboxContent.innerHTML = '';
  };

  closeBtn.onclick = closeLightbox;
  lightbox.onclick = (e) => {
    if (e.target === lightbox) closeLightbox();
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightbox.classList.contains('active')) {
      closeLightbox();
    }
  });

  // Delegated click handler for media items
  document.addEventListener('click', (e) => {
    const mediaItem = e.target.closest('.media-item');
    if (!mediaItem) return;

    // Log click for debugging
    if (window.Logger) window.Logger.log('Media item clicked');

    const img = mediaItem.querySelector('img');
    const video = mediaItem.querySelector('video');
    
    if (img) {
      lightboxContent.innerHTML = `<img src="${img.src}" alt="Full size media">`;
      lightbox.classList.add('active');
    } else if (video) {
      lightboxContent.innerHTML = `<video src="${video.src}" controls autoplay style="max-height: 90vh; max-width: 100%;"></video>`;
      lightbox.classList.add('active');
    }
  });
};

// Refresh button handler
document.getElementById('refreshConversations')?.addEventListener('click', () => {
  const btn = document.getElementById('refreshConversations');
  btn.style.transform = 'rotate(180deg)';
  localStorage.removeItem(cacheKey);
  setTimeout(() => location.reload(), 200);
});

// Initialize
const startMessages = () => {
  initLightbox();
  const ready = window.DataStore?.ready ? window.DataStore.ready() : Promise.resolve();
  ready.then(() => resolveSelfIdentity().then(loadConversations));
};

startMessages();

// Main Dashboard JavaScript
// Data management and UI interactions

const state = {
  dataCache: {},
  currentPage: {},
  currentData: {},
  ITEMS_PER_PAGE: 50,
  data: {
    profile: {
      lastLogin: 0,
      lastLogout: 0,
      firstStory: 0,
      lastStory: 0,
      firstStoryYear: 0,
      lastStoryYear: 0,
      countryCode: 0,
      contactSyncing: 0,
      sharedLiveVideo: 0
    },
    connections: { followers: 0, following: 0 },
    ads: { adsViewed: 0, postsViewed: 0, videosWatched: 0 },
    story: { likes: 0, emoji: 0, polls: 0, questions: 0, quizzes: 0 },
    media: { jpg: 0, webp: 0, mp4: 0, heic: 0, stories: 0, archived: 0, profile: 0 },
    messages: { inbox: 0, requests: 0 },
    privacy: { closeFriends: 0, restricted: 0, hideStoryFrom: 0 },
    shopping: { savedPosts: 0, likedPosts: 0, shoppingItems: 0 },
    logged: { profileSearches: 0 }
  }
};

// Utility functions
const formatDate = (timestamp) => {
  if (!timestamp) return 'Unknown';
  const date = new Date(timestamp * 1000);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};

const formatDateTime = (timestamp) => {
  if (!timestamp) return 'Unknown';
  const date = new Date(timestamp * 1000);
  return date.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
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

const decodeUnicode = (str) => {
  if (!str) return '';
  try {
    return decodeURIComponent(escape(str));
  } catch (e) {
    return str;
  }
};

const setText = (selector, value) => {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = value;
  });
};

const applyStatValues = () => {
  document.querySelectorAll('[data-stat]').forEach(el => {
    const path = el.dataset.stat.split('.');
    let value = state.data;
    for (const key of path) {
      value = value?.[key];
    }
    if (value !== undefined) {
      const isNumber = typeof value === 'number';
      el.textContent = isNumber ? value.toLocaleString() : value;
      if (isNumber && el.hasAttribute('data-number')) {
        el.dataset.number = value;
      }
    }
  });
};

const getRelationshipEntries = (list) => {
  if (!Array.isArray(list)) return [];
  return list.reduce((entries, item) => {
    const items = Array.isArray(item?.string_list_data) ? item.string_list_data : [];
    return entries.concat(items);
  }, []);
};

const countRelationshipEntries = (list) => getRelationshipEntries(list).length;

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

const countDataItems = (data, key) => {
  if (!data) return 0;
  if (Array.isArray(data)) return data.length;
  if (key && Array.isArray(data?.[key])) return data[key].length;
  return 0;
};

const getModalItemCount = (source, data) => {
  if (!data) return 0;
  if (Array.isArray(data)) return data.length;

  const listKeyMap = {
    'following': 'relationships_following',
    'ads': 'impressions_history_ads_seen',
    'posts': 'impressions_history_posts_seen',
    'videos': 'impressions_history_videos_watched',
    'story-likes': 'story_activities_story_likes',
    'polls': 'story_activities_polls',
    'questions': 'story_activities_questions',
    'saved-posts': 'saved_saved_media',
    'liked-posts': 'likes_media_likes',
    'shopping-items': 'checkout_saved_recently_viewed_products',
    'reels-comments': 'comments_reels_comments',
    'liked-comments': 'likes_comment_likes',
    'profile-searches': 'searches_user',
    'login-activity': 'account_history_login_history',
    'profile-changes': 'profile_profile_change',
    'archived-posts': 'ig_archived_post_media'
  };

  const key = listKeyMap[source];
  if (key && Array.isArray(data[key])) return data[key].length;

  if (source === 'profile-searches' && Array.isArray(data.recent_searches)) {
    return data.recent_searches.length;
  }

  if (source === 'close-friends' && data.relationships_close_friends) {
    return countRelationshipEntries(data.relationships_close_friends);
  }

  if (source === 'restricted-profiles' && data.relationships_restricted_users) {
    return countRelationshipEntries(data.relationships_restricted_users);
  }

  if (source === 'hide-story-from' && data.relationships_hide_stories_from) {
    return countRelationshipEntries(data.relationships_hide_stories_from);
  }

  if (data.relationships_following) return data.relationships_following.length;
  if (data.relationships_close_friends) return countRelationshipEntries(data.relationships_close_friends);
  if (data.relationships_restricted_users) return countRelationshipEntries(data.relationships_restricted_users);
  if (data.relationships_hide_stories_from) return countRelationshipEntries(data.relationships_hide_stories_from);
  if (data.impressions_history_ads_seen) return data.impressions_history_ads_seen.length;
  if (data.impressions_history_posts_seen) return data.impressions_history_posts_seen.length;
  if (data.impressions_history_videos_watched) return data.impressions_history_videos_watched.length;
  if (data.story_activities_story_likes) return data.story_activities_story_likes.length;
  if (data.story_activities_polls) return data.story_activities_polls.length;
  if (data.story_activities_questions) return data.story_activities_questions.length;
  if (data.saved_saved_media) return data.saved_saved_media.length;
  if (data.likes_media_likes) return data.likes_media_likes.length;
  if (data.checkout_saved_recently_viewed_products) return data.checkout_saved_recently_viewed_products.length;
  if (data.comments_reels_comments) return data.comments_reels_comments.length;
  if (data.likes_comment_likes) return data.likes_comment_likes.length;
  if (data.searches_user) return data.searches_user.length;
  if (data.recent_searches) return data.recent_searches.length;
  if (data.account_history_login_history) return data.account_history_login_history.length;
  if (data.profile_profile_change) return data.profile_profile_change.length;
  if (data.ig_archived_post_media) return data.ig_archived_post_media.length;

  return 0;
};

const updateStateCountFromSource = (source, count) => {
  const stateMap = {
    'followers': ['connections', 'followers'],
    'following': ['connections', 'following'],
    'ads': ['ads', 'adsViewed'],
    'posts': ['ads', 'postsViewed'],
    'videos': ['ads', 'videosWatched'],
    'story-likes': ['story', 'likes'],
    'polls': ['story', 'polls'],
    'questions': ['story', 'questions'],
    'saved-posts': ['shopping', 'savedPosts'],
    'liked-posts': ['shopping', 'likedPosts'],
    'shopping-items': ['shopping', 'shoppingItems'],
    'inbox-threads': ['messages', 'inbox'],
    'message-requests': ['messages', 'requests'],
    'archived-posts': ['media', 'archived'],
    'profile-searches': ['logged', 'profileSearches']
  };

  const path = stateMap[source];
  if (!path) return;

  let target = state.data;
  for (let i = 0; i < path.length - 1; i += 1) {
    target = target?.[path[i]];
  }

  if (target && Object.prototype.hasOwnProperty.call(target, path[path.length - 1])) {
    target[path[path.length - 1]] = count;
  }
};

const syncCountFromData = (source, data) => {
  const count = getModalItemCount(source, data);
  updateStateCountFromSource(source, count);

  document.querySelectorAll(`[data-count="${source}"]`).forEach(el => {
    el.textContent = count.toLocaleString();
    el.dataset.count = count;
  });

  updateCountValues();
  applyStatValues();
  updateCalculatedValues();
};

// Data loading
const loadData = async (source) => {
  if (state.dataCache[source]) return state.dataCache[source];

  const sourceMap = {
    'followers': '../data/sources/connections/followers_and_following/followers_1.json',
    'following': '../data/sources/connections/followers_and_following/following.json',
    'close-friends': '../data/sources/connections/followers_and_following/close_friends.json',
    'restricted-profiles': '../data/sources/connections/followers_and_following/restricted_profiles.json',
    'hide-story-from': '../data/sources/connections/followers_and_following/hide_story_from.json',
    'ads': '../data/sources/ads_information/ads_and_topics/ads_viewed.json',
    'posts': '../data/sources/ads_information/ads_and_topics/posts_viewed.json',
    'videos': '../data/sources/ads_information/ads_and_topics/videos_watched.json',
    'story-likes': '../data/sources/your_instagram_activity/story_interactions/story_likes.json',
    'polls': '../data/sources/your_instagram_activity/story_interactions/polls.json',
    'questions': '../data/sources/your_instagram_activity/story_interactions/questions.json',
    'saved-posts': '../data/sources/your_instagram_activity/saved/saved_posts.json',
    'liked-posts': '../data/sources/your_instagram_activity/likes/liked_posts.json',
    'shopping-items': '../data/sources/your_instagram_activity/shopping/recently_viewed_items.json',
    'post-comments': '../data/sources/your_instagram_activity/comments/post_comments_1.json',
    'reels-comments': '../data/sources/your_instagram_activity/comments/reels_comments.json',
    'liked-comments': '../data/sources/your_instagram_activity/likes/liked_comments.json',
    'profile-searches': '../data/sources/logged_information/recent_searches/profile_searches.json',
    'login-activity': '../data/sources/security_and_login_information/login_and_profile_creation/login_activity.json',
    'profile-changes': '../data/sources/personal_information/personal_information/profile_changes.json',
    'archived-posts': '../data/sources/your_instagram_activity/media/archived_posts.json'
  };

  if (source === 'inbox-threads' || source === 'message-requests') {
    return { noFetch: true };
  }

  if (source === 'not-following-back') {
    return calculateNonFollowers();
  }

  const filePath = sourceMap[source];
  if (!filePath) {
    console.warn(`No file path defined for source: ${source}`);
    return null;
  }

  try {
    let data = await getJson(filePath);
    
    // Fallback for archived posts (newer export format)
    if (!data && source === 'archived-posts') {
      if (window.Logger) window.Logger.log('Attempting fallback for archived-posts: content/posts_1.json');
      data = await getJson('../data/sources/your_instagram_activity/content/posts_1.json');
    }

    // Fallback for login activity
    if (!data && source === 'login-activity') {
      if (window.Logger) window.Logger.log('Attempting fallback for login-activity: account_history.json');
      data = await getJson('../data/sources/security_and_login_information/login_and_profile_creation/account_history.json');
    }

    // Fallback for profile changes
    if (!data && source === 'profile-changes') {
      if (window.Logger) window.Logger.log('Attempting fallback for profile-changes: profile_information.json');
      data = await getJson('../data/sources/personal_information/personal_information/profile_information.json');
    }

    if (!data) {
      throw new Error('No data returned');
    }
    state.dataCache[source] = data;
    return data;
  } catch (error) {
    console.error(`Failed to load ${source} from ${filePath}:`, error);
    return null;
  }
};

// Dynamic statistics loading
const updateCountValues = () => {
  const countMap = {
    'followers': state.data.connections.followers,
    'following': state.data.connections.following,
    'ads': state.data.ads.adsViewed,
    'posts': state.data.ads.postsViewed,
    'videos': state.data.ads.videosWatched,
    'story-likes': state.data.story.likes,
    'polls': state.data.story.polls,
    'questions': state.data.story.questions,
    'saved-posts': state.data.shopping.savedPosts,
    'liked-posts': state.data.shopping.likedPosts,
    'shopping-items': state.data.shopping.shoppingItems,
    'inbox-threads': state.data.messages.inbox,
    'message-requests': state.data.messages.requests,
    'archived-posts': state.data.media.archived,
    'profile-searches': state.data.logged.profileSearches
  };

  Object.entries(countMap).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    const display = typeof value === 'number' ? value.toLocaleString() : value;
    document.querySelectorAll(`[data-count="${key}"]`).forEach(el => {
      el.textContent = display;
      el.dataset.count = value;
    });
  });
};

const loadExtraCounts = async () => {
  const extraKeys = [
    'post-comments',
    'reels-comments',
    'liked-comments',
    'profile-searches',
    'login-activity',
    'profile-changes'
  ];

  await Promise.all(extraKeys.map(async (key) => {
    try {
      // Use loadData to ensure consistent path resolution and caching
      const data = await loadData(key);
      if (!data) return;

      const count = getModalItemCount(key, data);
      if (key === 'profile-searches') {
        state.data.logged.profileSearches = count;
      }

      document.querySelectorAll(`[data-count="${key}"]`).forEach(el => {
        const display = count.toLocaleString();
        el.textContent = display;
        el.dataset.count = count;
      });
    } catch (error) {
      console.warn('Failed to load extra stats for', key);
    }
  }));
};

const applyMediaFileStats = (files) => {
  const counts = {
    jpg: 0,
    jpeg: 0,
    webp: 0,
    mp4: 0,
    heic: 0,
    stories: 0,
    archived: 0,
    profile: 0
  };

  files.forEach(file => {
    const path = file.path.toLowerCase();
    const ext = path.split('.').pop();
    if (ext && counts[ext] !== undefined) counts[ext] += 1;
    if (path.includes('/stories/')) counts.stories += 1;
    if (path.includes('/archived_posts/')) counts.archived += 1;
    if (path.includes('/profile/')) counts.profile += 1;
  });

  state.data.media.jpg = counts.jpg;
  state.data.media.jpeg = counts.jpeg;
  state.data.media.webp = counts.webp;
  state.data.media.mp4 = counts.mp4;
  state.data.media.heic = counts.heic;
  state.data.media.stories = counts.stories;
  state.data.media.archived = counts.archived;
  state.data.media.profile = counts.profile;
};

const loadStatsFromSources = async () => {
  const [
    followers,
    following,
    ads,
    posts,
    videos,
    storyLikes,
    polls,
    questions,
    emoji,
    quizzes,
    savedPosts,
    likedPosts,
    shoppingItems
  ] = await Promise.all([
    getJson('../data/sources/connections/followers_and_following/followers_1.json'),
    getJson('../data/sources/connections/followers_and_following/following.json'),
    getJson('../data/sources/ads_information/ads_and_topics/ads_viewed.json'),
    getJson('../data/sources/ads_information/ads_and_topics/posts_viewed.json'),
    getJson('../data/sources/ads_information/ads_and_topics/videos_watched.json'),
    getJson('../data/sources/your_instagram_activity/story_interactions/story_likes.json'),
    getJson('../data/sources/your_instagram_activity/story_interactions/polls.json'),
    getJson('../data/sources/your_instagram_activity/story_interactions/questions.json'),
    getJson('../data/sources/your_instagram_activity/story_interactions/emoji_sliders.json'),
    getJson('../data/sources/your_instagram_activity/story_interactions/quizzes.json'),
    getJson('../data/sources/your_instagram_activity/saved/saved_posts.json'),
    getJson('../data/sources/your_instagram_activity/likes/liked_posts.json'),
    getJson('../data/sources/your_instagram_activity/shopping/recently_viewed_items.json')
  ]);

  const hasAny =
    followers || following || ads || posts || videos || storyLikes || polls || questions || emoji || quizzes || savedPosts || likedPosts || shoppingItems;
  if (!hasAny) return false;

  state.data.connections.followers = countDataItems(followers);
  state.data.connections.following = countDataItems(following, 'relationships_following');
  state.data.ads.adsViewed = countDataItems(ads, 'impressions_history_ads_seen');
  state.data.ads.postsViewed = countDataItems(posts, 'impressions_history_posts_seen');
  state.data.ads.videosWatched = countDataItems(videos, 'impressions_history_videos_watched');
  state.data.story.likes = countDataItems(storyLikes, 'story_activities_story_likes');
  state.data.story.polls = countDataItems(polls, 'story_activities_polls');
  state.data.story.questions = countDataItems(questions, 'story_activities_questions');
  state.data.story.emoji = countDataItems(emoji, 'story_activities_emoji_sliders');
  state.data.story.quizzes = countDataItems(quizzes, 'story_activities_quizzes');
  state.data.shopping.savedPosts = countDataItems(savedPosts, 'saved_saved_media');
  state.data.shopping.likedPosts = countDataItems(likedPosts, 'likes_media_likes');
  state.data.shopping.shoppingItems = countDataItems(shoppingItems, 'checkout_saved_recently_viewed_products');

  if (window.DataStore?.listFolders) {
    const [inboxFolders, requestFolders] = await Promise.all([
      window.DataStore.listFolders('../data/sources/your_instagram_activity/messages/inbox/'),
      window.DataStore.listFolders('../data/sources/your_instagram_activity/messages/message_requests/')
    ]);
    state.data.messages.inbox = inboxFolders.length;
    state.data.messages.requests = requestFolders.length;
  }

  if (window.DataStore?.listFiles) {
    const mediaFiles = await window.DataStore.listFiles('../data/sources/media/', { recursive: true });
    if (mediaFiles.length) {
      applyMediaFileStats(mediaFiles);
    }
  }

  updateCountValues();
  await loadExtraCounts();
  applyStatValues();
  updateCalculatedValues();
  return true;
};

const loadDynamicStats = async () => {
  const loadedFromSources = await loadStatsFromSources();
  if (loadedFromSources) return;

  const hasImport = window.DataStore?.isImported?.();
  if (hasImport) {
    console.warn('Import detected, but no source stats were loaded.');
    return;
  }

  try {
    const stats = await getJson('../data/data_stats.json');
    if (!stats) throw new Error('Missing stats file');

    state.data.connections.followers = stats.connections.followers;
    state.data.connections.following = stats.connections.following;
    state.data.ads.adsViewed = stats.activity.ads_viewed;
    state.data.ads.postsViewed = stats.activity.posts_viewed;
    state.data.ads.videosWatched = stats.activity.videos_watched;
    state.data.story.likes = stats.story_interactions.likes;
    state.data.story.polls = stats.story_interactions.polls;
    state.data.story.questions = stats.story_interactions.questions;
    state.data.story.emoji = stats.story_interactions.emoji_sliders || 0;
    state.data.story.quizzes = stats.story_interactions.quizzes || 0;
    state.data.messages.inbox = stats.messages.inbox_threads;
    state.data.messages.requests = stats.messages.message_requests;

    state.data.media.stories = stats.media.stories.length;
    state.data.media.archived = stats.media.archived_posts.length;
    state.data.media.profile = stats.media.profile.length;
    state.data.media.jpg = stats.media.by_type['.jpg'] || 0;
    state.data.media.jpeg = stats.media.by_type['.jpeg'] || 0;
    state.data.media.webp = stats.media.by_type['.webp'] || 0;
    state.data.media.mp4 = stats.media.by_type['.mp4'] || 0;
    state.data.media.heic = stats.media.by_type['.heic'] || 0;

    // Shopping stats
    if (stats.shopping) {
      state.data.shopping.savedPosts = stats.shopping.saved_posts || 0;
      state.data.shopping.likedPosts = stats.shopping.liked_posts || 0;
      state.data.shopping.shoppingItems = stats.shopping.recently_viewed || 0;
    }

    updateCountValues();
    await loadExtraCounts();

    applyStatValues();

    updateCalculatedValues();

    console.log('Dynamic statistics loaded');
  } catch (error) {
    console.log('Using static data');
  }
};

const loadPrivacyStats = async () => {
  const sources = [
    {
      key: 'closeFriends',
      path: '../data/sources/connections/followers_and_following/close_friends.json',
      listKey: 'relationships_close_friends'
    },
    {
      key: 'restricted',
      path: '../data/sources/connections/followers_and_following/restricted_profiles.json',
      listKey: 'relationships_restricted_users'
    },
    {
      key: 'hideStoryFrom',
      path: '../data/sources/connections/followers_and_following/hide_story_from.json',
      listKey: 'relationships_hide_stories_from'
    }
  ];

  await Promise.all(sources.map(async (source) => {
    try {
      const data = await getJson(source.path);
      if (!data) {
        throw new Error('No data returned');
      }
      state.data.privacy[source.key] = countRelationshipEntries(data?.[source.listKey]);
    } catch (error) {
      console.warn(`Failed to load ${source.key} from ${source.path}:`, error);
      state.data.privacy[source.key] = 0;
    }
  }));

  applyStatValues();
};

const loadProfileInfo = async () => {
  const path = '../data/sources/personal_information/personal_information/instagram_profile_information.json';
  const data = await getJson(path);
  const entry = data?.profile_account_insights?.[0]?.string_map_data;
  if (!entry) {
    state.data.profile.firstStory = 0;
    state.data.profile.lastStory = 0;
    state.data.profile.firstStoryYear = 0;
    state.data.profile.lastStoryYear = 0;
    state.data.profile.lastLogin = 0;
    state.data.profile.lastLogout = 0;
    state.data.profile.countryCode = 0;
    state.data.profile.contactSyncing = 0;
    state.data.profile.sharedLiveVideo = 0;
    applyStatValues();
    return;
  }

  const lastLoginTs = entry['Last Login']?.timestamp;
  const lastLogoutTs = entry['Last Logout']?.timestamp;
  const firstStoryTs = entry['First Story Time']?.timestamp;
  const lastStoryTs = entry['Last Story Time']?.timestamp;

  if (lastLoginTs) state.data.profile.lastLogin = formatDate(lastLoginTs);
  if (lastLogoutTs) state.data.profile.lastLogout = formatDate(lastLogoutTs);
  if (firstStoryTs) {
    state.data.profile.firstStory = formatDate(firstStoryTs);
    state.data.profile.firstStoryYear = String(new Date(firstStoryTs * 1000).getFullYear());
  }
  if (lastStoryTs) {
    state.data.profile.lastStory = formatDate(lastStoryTs);
    state.data.profile.lastStoryYear = String(new Date(lastStoryTs * 1000).getFullYear());
  }

  const countryCode = entry['First Country Code']?.value;
  if (countryCode) state.data.profile.countryCode = countryCode;

  const contactSyncing = entry['Contact Syncing']?.value;
  if (contactSyncing !== undefined && contactSyncing !== '') state.data.profile.contactSyncing = contactSyncing;

  const sharedLiveVideo = entry['Has Shared Live Video']?.value;
  if (sharedLiveVideo !== undefined && sharedLiveVideo !== '') state.data.profile.sharedLiveVideo = sharedLiveVideo;

  applyStatValues();
};

const updateMixBarValues = () => {
  document.querySelectorAll('.mix-bar').forEach((bar) => {
    const segments = Array.from(bar.querySelectorAll('.mix'));
    segments.forEach((seg) => {
      if (seg.classList.contains('mix--ads')) {
        seg.dataset.value = state.data.ads.adsViewed;
      } else if (seg.classList.contains('mix--posts')) {
        seg.dataset.value = state.data.ads.postsViewed;
      } else if (seg.classList.contains('mix--videos')) {
        seg.dataset.value = state.data.ads.videosWatched;
      }
    });

    const total = segments.reduce((sum, seg) => sum + Number(seg.dataset.value || 0), 0) || 1;
    segments.forEach((seg) => {
      const percent = (Number(seg.dataset.value || 0) / total) * 100;
      seg.style.width = percent.toFixed(2) + '%';
    });
  });
};

const updateCalculatedValues = () => {
  const activityTotal = state.data.ads.adsViewed + state.data.ads.postsViewed + state.data.ads.videosWatched;
  const storyTotal = state.data.story.likes + state.data.story.emoji + state.data.story.polls + state.data.story.questions + state.data.story.quizzes;
  const mediaTotal = (state.data.media.jpg || 0) + (state.data.media.jpeg || 0) + (state.data.media.webp || 0) + (state.data.media.mp4 || 0) + (state.data.media.heic || 0);
  const messageTotal = state.data.messages.inbox + state.data.messages.requests;
  const ratio = (state.data.connections.followers / Math.max(1, state.data.connections.following)).toFixed(2) + 'x';

  setText('[data-metric="activity-total"]', activityTotal);
  setText('[data-metric="story-total"]', storyTotal);
  setText('[data-metric="media-total"]', mediaTotal);
  setText('[data-metric="message-total"]', messageTotal);
  setText('[data-metric="ratio"]', ratio);
  updateMixBarValues();
};

// Animation
const animateNumber = (el) => {
  const target = Number(el.dataset.number || el.dataset.stat || el.textContent || 0);
  if (Number.isNaN(target)) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    el.textContent = target.toLocaleString('en-US');
    return;
  }

  const duration = 800;
  const start = performance.now();
  const from = 0;

  // Use a single requestAnimationFrame loop for all animations if possible, 
  // but for simplicity, we'll just optimize the step function to avoid layout thrashing if many run at once.
  // Actually, let's just use a simple interval or ensure we don't over-animate.
  // The current implementation is fine for a few numbers, but let's make it slightly more robust.

  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    // Ease out cubic
    const value = Math.round(from + (target - from) * (1 - Math.pow(1 - progress, 3)));

    // Only update if value changed to avoid unnecessary DOM writes
    if (el.textContent !== value.toLocaleString('en-US')) {
      el.textContent = value.toLocaleString('en-US');
    }

    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

// Pagination
const createPagination = (totalItems, currentPage) => {
  const totalPages = Math.ceil(totalItems / state.ITEMS_PER_PAGE);
  if (totalPages <= 1) return '';

  return `
    <div class="pagination">
      <button class="pagination-btn" data-action="prev" ${currentPage === 1 ? 'disabled' : ''}>← Previous</button>
      <span class="pagination-info">Page ${currentPage} of ${totalPages} (${totalItems.toLocaleString()} items)</span>
      <button class="pagination-btn" data-action="next" ${currentPage === totalPages ? 'disabled' : ''}>Next →</button>
    </div>
  `;
};

// Render functions
const renderFollowers = (data, page = 1) => {
  if (!Array.isArray(data)) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const follower = item.string_list_data?.[0];
    if (!follower) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="${follower.href}" target="_blank" class="detail-link">@${follower.value}</a>
        </div>
        <div class="detail-meta">${formatDate(follower.timestamp)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No followers found</p>';
};

const renderFollowing = (data, page = 1) => {
  const listData = Array.isArray(data) ? data : (data?.relationships_following || []);
  if (!listData.length) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = listData.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const following = item.string_list_data?.[0];
    if (!following) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="${following.href}" target="_blank" class="detail-link">@${item.title}</a>
        </div>
        <div class="detail-meta">${formatDate(following.timestamp)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No following found</p>';
};

const renderPrivacyList = (data, listKey, page = 1) => {
  const entries = getRelationshipEntries(data?.[listKey]);
  if (!entries.length) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = entries.slice(startIdx, endIdx);

  const items = pageData.map(entry => {
    const label = entry.value ? `@${entry.value}` : entry.href;
    if (!label) return null;
    const time = formatDate(entry.timestamp);
    if (entry.href) {
      return `
        <div class="detail-item">
          <div class="detail-main">
            <a href="${entry.href}" target="_blank" class="detail-link">${label}</a>
          </div>
          <div class="detail-meta">${time}</div>
        </div>
      `;
    }
    return `
      <div class="detail-item">
        <div class="detail-main">
          <span class="detail-link">${label}</span>
        </div>
        <div class="detail-meta">${time}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No entries found</p>';
};

const renderAds = (data, page = 1) => {
  if (!data?.impressions_history_ads_seen) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.impressions_history_ads_seen.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const author = item.string_map_data?.Author?.value;
    const time = item.string_map_data?.Time?.timestamp;
    if (!author) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="https://www.instagram.com/${author}" target="_blank" class="detail-link">@${author}</a>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No ads found</p>';
};

const renderPosts = (data, page = 1) => {
  if (!data?.impressions_history_posts_seen) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.impressions_history_posts_seen.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const author = item.string_map_data?.Author?.value;
    const time = item.string_map_data?.Time?.timestamp;
    if (!author) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="https://www.instagram.com/${author}" target="_blank" class="detail-link">@${author}</a>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No posts found</p>';
};

const renderVideos = (data, page = 1) => {
  if (!data?.impressions_history_videos_watched) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.impressions_history_videos_watched.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const author = item.string_map_data?.Author?.value;
    const time = item.string_map_data?.Time?.timestamp;
    if (!author) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="https://www.instagram.com/${author}" target="_blank" class="detail-link">@${author}</a>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No videos found</p>';
};

const renderStoryLikes = (data, page = 1) => {
  if (!data?.story_activities_story_likes) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.story_activities_story_likes.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const title = item.title;
    const time = item.string_list_data?.[0]?.timestamp;
    if (!title) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <span class="detail-link">@${title}</span>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No story likes found</p>';
};

const renderPolls = (data, page = 1) => {
  if (!data?.story_activities_polls) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.story_activities_polls.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const title = item.title;
    const time = item.string_list_data?.[0]?.timestamp;
    if (!title) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <span class="detail-link">@${title}</span>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No polls found</p>';
};

const renderQuestions = (data, page = 1) => {
  if (!data?.story_activities_questions) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.story_activities_questions.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const title = item.title;
    const time = item.string_list_data?.[0]?.timestamp;
    if (!title) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <span class="detail-link">@${title}</span>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No questions found</p>';
};

const renderSavedPosts = (data, page = 1) => {
  if (!data?.saved_saved_media) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.saved_saved_media.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const title = item.title;
    const href = item.string_map_data?.['Saved on']?.href;
    const time = item.string_map_data?.['Saved on']?.timestamp;
    if (!title) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="${href || '#'}" target="_blank" class="detail-link">@${title}</a>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No saved posts found</p>';
};

const renderLikedPosts = (data, page = 1) => {
  if (!data?.likes_media_likes) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.likes_media_likes.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const title = item.title;
    const href = item.string_list_data?.[0]?.href;
    const time = item.string_list_data?.[0]?.timestamp;
    if (!title) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <a href="${href || '#'}" target="_blank" class="detail-link">@${title}</a>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No liked posts found</p>';
};

const renderShoppingItems = (data, page = 1) => {
  if (!data?.checkout_saved_recently_viewed_products) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.checkout_saved_recently_viewed_products.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const title = item.title;
    const time = item.string_map_data?.['Time']?.timestamp;
    if (!title) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <span class="detail-link">${title}</span>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No shopping items found</p>';
};

const renderComments = (data, page = 1) => {
  // Handle different structures: Post comments (array of objects) vs Reels comments (object with key 'comments_reels_comments')
  let listData = [];
  if (Array.isArray(data)) {
    listData = data;
  } else if (data?.comments_reels_comments) {
    listData = data.comments_reels_comments;
  } else {
    return '<p class="no-data">No comments available</p>';
  }

  if (!listData.length) return '<p class="no-data">No comments found</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = listData.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const comment = item.string_map_data?.Comment?.value;
    const owner = item.string_map_data?.['Media Owner']?.value;
    const time = item.string_map_data?.Time?.timestamp;

    if (!comment) return null;
    return `
      <div class="detail-item">
        <div class="detail-main">
          <div style="font-weight: 500; font-size: 0.95rem; margin-bottom: 0.2rem;">"${comment}"</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary);">
             on <a href="https://www.instagram.com/${owner}" target="_blank" class="detail-link">@${owner}</a>'s post
          </div>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No comments found</p>';
};

const renderLikedComments = (data, page = 1) => {
  if (!data?.likes_comment_likes) return '<p class="no-data">No data available</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = data.likes_comment_likes.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const author = item.title;
    const commentData = item.string_list_data?.[0];
    const commentMap = item.string_map_data?.Comment; // Check if this structure exists (sometimes it differs)

    // Fallback if structure varies
    const val = commentData?.value || commentMap?.value || "Liked a comment";
    const href = commentData?.href || "#";
    const time = commentData?.timestamp || 0;

    return `
      <div class="detail-item">
        <div class="detail-main">
          <div style="font-weight: 500; font-size: 0.95rem;">Liked @${author}'s comment</div>
          <a href="${href}" target="_blank" class="detail-link" style="font-size: 0.85rem; color: var(--teal);">${val}</a>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items || '<p class="no-data">No liked comments found</p>';
};

const renderSearches = (data, page = 1) => {
  // Check typical keys
  const list = data?.searches_user || data?.recent_searches || [];
  if (!list.length) return '<p class="no-data">No searches found</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = list.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    // Structure: string_map_data.Search.value OR string_list_data (if just time)
    // Based on inspection, profile_searches might just contain timestamp string_list_data?
    // Let's check for title or string_map_data
    let label = item.string_map_data?.Search?.value || item.title || "Unknown Search";
    const time = item.string_list_data?.[0]?.timestamp || item.string_map_data?.Time?.timestamp || 0;

    // If label is strictly unknown and we only have timestamp, show generic
    if (label === "Unknown Search" && !item.string_map_data?.Search) {
      label = "Search Event";
    }

    return `
      <div class="detail-item">
        <div class="detail-main">
          <span class="detail-link">${label}</span>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items;
};

const renderLoginHistory = (data, page = 1) => {
  const list = data?.account_history_login_history || [];
  if (!list.length) return '<p class="no-data">No login history found</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = list.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const map = item.string_map_data || {};
    
    // Try to find IP and User Agent by content if keys are missing (e.g. localized)
    let ip = map['IP Address']?.value || 
             map['ip_address']?.value || 
             map['Ip Address']?.value;

    let userAgent = map['User Agent']?.value || 
                    map['user_agent']?.value || 
                    map['User agent']?.value || 
                    map['Device']?.value;

    // Heuristic fallback: scan all values
    if (!ip || !userAgent) {
      Object.values(map).forEach(entry => {
        const val = entry.value || '';
        // IP regex (simple)
        if (!ip && /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(val)) {
          ip = val;
        }
        // User Agent heuristic (long string with Mozilla or similar, or just long)
        else if (!userAgent && val.length > 20 && (val.includes('Mozilla') || val.includes('Android') || val.includes('iPhone'))) {
          userAgent = val;
        }
      });
    }

    // Fallbacks
    ip = ip || item.title || 'Unknown IP';
    userAgent = userAgent || 'Unknown Device';

    const time = map.Time?.timestamp || 
                 map.time?.timestamp || 
                 item.string_list_data?.[0]?.timestamp ||
                 item.creation_timestamp || 
                 0;

    // Shorten User Agent
    const shortUA = userAgent.length > 50 ? userAgent.substring(0, 50) + '...' : userAgent;

    return `
      <div class="detail-item">
        <div class="detail-main">
          <div style="font-weight: 600;">${ip}</div>
          <div style="font-size: 0.85rem; color: var(--text-secondary);" title="${userAgent}">${shortUA}</div>
        </div>
        <div class="detail-meta">${formatDateTime(time)}</div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items;
};

const renderProfileChanges = (data, page = 1) => {
  const list = data?.profile_profile_change || [];
  if (!list.length) return '<p class="no-data">No profile changes found</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = list.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const map = item.string_map_data || {};
    
    // Try multiple keys for Changed field
    let changed = map.Changed?.value || 
                  map.changed?.value || 
                  map.Field?.value;

    // Try multiple keys for Previous Value
    let prev = map['Previous Value']?.value || 
               map['previous_value']?.value || 
               map['Old Value']?.value;

    // Try multiple keys for New Value
    let curr = map['New Value']?.value || 
               map['new_value']?.value;

    // Heuristic for localized files:
    // If we have map entries but couldn't find keys, map them by order or content
    if ((!changed || !prev || !curr) && Object.keys(map).length > 0) {
      const keys = Object.keys(map);
      // Usually "Changed" is first or has a short value
      // "Previous" and "New" might be identified by exclusion
      
      // Simple fallback: take first 3 values
      const values = Object.values(map).map(v => v.value);
      if (!changed) changed = values[0] || 'Unknown Change';
      if (!prev) prev = values[1] || '(none)';
      if (!curr) curr = values[2] || '(none)';
    }

    changed = changed || item.title || 'Unknown Change';
    prev = prev || '(none)';
    curr = curr || '(none)';

    const time = map['Change Date']?.timestamp || 
                 map['change_date']?.timestamp || 
                 map.Time?.timestamp || 
                 item.string_list_data?.[0]?.timestamp ||
                 item.creation_timestamp || 
                 0;

    return `
      <div class="detail-item" style="flex-direction: column; align-items: flex-start;">
        <div style="display: flex; justify-content: space-between; width: 100%; margin-bottom: 0.5rem;">
          <div style="font-weight: 600; color: var(--teal);">${changed}</div>
          <div class="detail-meta">${formatDateTime(time)}</div>
        </div>
        <div style="font-size: 0.9rem; width: 100%;">
          <div style="color: var(--text-secondary); margin-bottom: 0.2rem;">From: <span style="color: var(--ink);">${prev}</span></div>
          <div style="color: var(--text-secondary);">To: <span style="color: var(--ink);">${curr}</span></div>
        </div>
      </div>
    `;
  }).filter(Boolean).join('');

  return items;
};

const renderArchivedPostsGallery = (data, page = 1) => {
  const list = data?.ig_archived_post_media || [];
  if (!list.length) return '<p class="no-data">No archived posts found</p>';

  const startIdx = (page - 1) * state.ITEMS_PER_PAGE;
  const endIdx = startIdx + state.ITEMS_PER_PAGE;
  const pageData = list.slice(startIdx, endIdx);

  const items = pageData.map(item => {
    const media = item.media?.[0];
    if (!media) return null;
    const title = media.title || 'Archived Post';
    const timestamp = media.creation_timestamp;
    // Typically archived posts might not have a public URL anymore, or the URI is relative
    // We can show the title and date.

    return `
      <div class="detail-item">
        <div class="detail-main">
          <div style="font-weight: 600; margin-bottom: 0.2rem;">${title.length > 60 ? title.substring(0, 60) + '...' : title}</div>
        </div>
        <div class="detail-meta">${formatDateTime(timestamp)}</div>
      </div>
    `;
  }).filter(Boolean).join('');
  return items;
};

const renderMessageThreads = (folderType = 'inbox') => {
  return `
    <div class="no-data" style="text-align: left;">
      <p style="margin-bottom: 1rem;"><strong>View your messages</strong></p>
      <p>Message threads are stored in individual folders in your export.</p>
      <p style="margin-top: 1rem;">
        <a href="messages.html" target="_blank" class="btn btn-primary">Open Message Viewer →</a>
      </p>
      <p style="margin-top: 1rem; font-size: 0.85rem; color: var(--text-secondary);">
        The message viewer lets you load any conversation file from:<br>
        <code style="background: var(--card-bg); border: 1px solid var(--sand-deep); padding: 0.2rem 0.4rem; border-radius: 4px; margin-top: 0.5rem; display: inline-block;">
          data/sources/your_instagram_activity/messages/${folderType}/[username]/message_1.json
        </code>
      </p>
    </div>
  `;
};

// Logic to find non-followers
const calculateNonFollowers = async () => {
  // Ensure dependencies are loaded
  if (!state.dataCache['followers']) await loadData('followers');
  if (!state.dataCache['following']) await loadData('following');

  const followers = state.dataCache['followers'] || [];
  const following = state.dataCache['following'] || [];

  const followersList = Array.isArray(followers) ? followers : (followers?.string_list_data ? [followers] : []);
  const followingListRaw = Array.isArray(following) ? following : (following?.relationships_following || []);

  const followerUsernames = new Set();
  followersList.forEach(item => {
    const val = item.string_list_data?.[0]?.value;
    if (val) followerUsernames.add(val);
  });

  let nonFollowers = followingListRaw.filter(item => {
    // For following list, username is in 'title'
    const val = item.title;
    return val && !followerUsernames.has(val);
  });

  // Fallback: If calculation yields 0, try loading the generated JSON file
  // This handles the case where Python script has run but JS logic might be missing something
  if (nonFollowers.length === 0) {
    try {
      console.log('JS calculation returned 0, trying to load data/generated/non_followers.json');
      const generated = await getJson('../data/generated/non_followers.json');
      if (generated) {
        nonFollowers = generated;
        state.dataCache['not-following-back'] = nonFollowers; // Cache it
      }
    } catch (e) {
      console.warn('Could not load generated non-followers file', e);
    }
  }

  return nonFollowers;
};

const renderers = {
  'followers': renderFollowers,
  'following': renderFollowing,
  'not-following-back': renderFollowing, // Re-use following renderer
  'close-friends': (data, page) => renderPrivacyList(data, 'relationships_close_friends', page),
  'restricted-profiles': (data, page) => renderPrivacyList(data, 'relationships_restricted_users', page),
  'hide-story-from': (data, page) => renderPrivacyList(data, 'relationships_hide_stories_from', page),
  'ads': renderAds,
  'posts': renderPosts,
  'videos': renderVideos,
  'story-likes': renderStoryLikes,
  'polls': renderPolls,
  'questions': renderQuestions,
  'saved-posts': renderSavedPosts,
  'liked-posts': renderLikedPosts,
  'shopping-items': renderShoppingItems,
  'inbox-threads': () => renderMessageThreads('inbox'),
  'message-requests': () => renderMessageThreads('message_requests'),
  'post-comments': renderComments,
  'reels-comments': renderComments,
  'liked-comments': renderLikedComments,
  'profile-searches': renderSearches,
  'login-activity': renderLoginHistory,
  'profile-changes': renderProfileChanges,
  'archived-posts': renderArchivedPostsGallery
};

// Initialize
const init = () => {
  // Load dynamic stats
  Promise.all([loadDynamicStats(), loadPrivacyStats(), loadProfileInfo()]).then(() => {
    document.querySelectorAll('[data-number], [data-stat]').forEach(animateNumber);
  });

  // Calculate non-followers count on load (or show 0 and wait for click)
  // User requested "click to see", but usually we want to show the count immediately if possible.
  // We'll auto-caluclate silently.
  calculateNonFollowers().then(list => {
    const count = list.length;
    const el = document.querySelector('[data-count="not-following-back"]');
    if (el) {
      el.dataset.count = count;
      el.textContent = count;
      animateNumber(el);
    }
  }).catch(e => console.warn('Failed to calculate non-followers', e));

  // Attach click event listener to the "Not Following Back" count element
  const notFollowingBackEl = document.querySelector('[data-count="not-following-back"]');
  if (notFollowingBackEl) {
    notFollowingBackEl.style.cursor = 'pointer'; // Indicate it's clickable
    notFollowingBackEl.addEventListener('click', () => {
      openDataModal('Not Following Back', 'not-following-back');
    });
  }

  // Mix bar setup
  document.querySelectorAll('.mix-bar').forEach((bar) => {
    const segments = Array.from(bar.querySelectorAll('.mix'));
    const total = segments.reduce((sum, seg) => sum + Number(seg.dataset.value || 0), 0) || 1;
    segments.forEach((seg) => {
      const percent = (Number(seg.dataset.value || 0) / total) * 100;
      seg.style.width = percent.toFixed(2) + '%';
    });
  });

  // Filter setup
  document.querySelectorAll('[data-filter]').forEach((card) => {
    const input = card.querySelector('.filter-input');
    const items = Array.from(card.querySelectorAll('li'));
    if (!input) return;
    input.addEventListener('input', () => {
      const query = input.value.trim().toLowerCase();
      items.forEach((item) => {
        const name = (item.dataset.name || item.textContent).toLowerCase();
        item.style.display = name.includes(query) ? '' : 'none';
      });
    });
  });

  // Tab navigation
  const tabs = Array.from(document.querySelectorAll('[data-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-panel]'));

  const activateTab = (tab) => {
    const target = tab.dataset.tab;
    tabs.forEach((btn) => {
      btn.classList.toggle('is-active', btn === tab);
      btn.setAttribute('aria-selected', btn === tab ? 'true' : 'false');
    });
    panels.forEach((panel) => {
      panel.classList.toggle('is-active', panel.dataset.panel === target);
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab));
  });

  // Expandable cards
  initExpandableCards();
};

// Modal functionality
const dataModal = document.getElementById('dataModal');
const modalTitle = dataModal.querySelector('#modalTitle');
const modalFilterInput = dataModal.querySelector('.modal-filter-input');
const modalDataList = dataModal.querySelector('#modalDataList');
const modalCloseBtn = dataModal.querySelector('.modal-close');
let currentModalSource = null;
let currentModalPage = 1;
let currentModalBaseTitle = '';

const openDataModal = (title, source) => {
  // Clean title of any existing counts (e.g. "Liked Posts (0)")
  // Regex looks for " (" followed by digits, optionally commas, then ")" at the end, possibly with trailing space.
  const cleanTitle = title.replace(/\s\(\d+(?:,\d+)*\)\s*$/, '');
  currentModalBaseTitle = cleanTitle;
  modalTitle.textContent = cleanTitle;

  currentModalSource = source;
  currentModalPage = 1;
  dataModal.classList.add('is-active');
  document.body.style.overflow = 'hidden';

  // Load data into modal
  loadModalData(source);
};

const closeDataModal = () => {
  dataModal.classList.remove('is-active');
  document.body.style.overflow = '';
  currentModalSource = null;
  modalFilterInput.value = '';
};

modalCloseBtn.addEventListener('click', closeDataModal);
dataModal.addEventListener('click', (e) => {
  if (e.target === dataModal) closeDataModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && dataModal.classList.contains('is-active')) {
    closeDataModal();
  }
});

// Modal filter functionality
modalFilterInput.addEventListener('input', () => {
  const query = modalFilterInput.value.trim().toLowerCase();
  const items = Array.from(modalDataList.querySelectorAll('.detail-item'));

  requestAnimationFrame(() => {
    items.forEach(item => {
      const text = item.textContent.toLowerCase();
      item.style.display = text.includes(query) ? '' : 'none';
    });
  });
});

const renderModalPage = (page = 1) => {
  const renderer = renderers[currentModalSource];
  const data = state.currentData[currentModalSource];

  if (!renderer || !data) return;

  const totalItems = getModalItemCount(currentModalSource, data);

  // Update title with count using the stored base title
  modalTitle.textContent = `${currentModalBaseTitle} (${totalItems.toLocaleString()})`;

  const itemsHTML = renderer(data, page);
  const paginationHTML = createPagination(totalItems, page);

  modalDataList.innerHTML = itemsHTML + paginationHTML;

  const paginationBtns = modalDataList.querySelectorAll('.pagination-btn');
  paginationBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (action === 'prev' && currentModalPage > 1) {
        currentModalPage--;
        renderModalPage(currentModalPage);
      } else if (action === 'next' && currentModalPage < Math.ceil(totalItems / state.ITEMS_PER_PAGE)) {
        currentModalPage++;
        renderModalPage(currentModalPage);
      }
    });
  });
};

const loadModalData = async (source) => {
  const renderer = renderers[source];

  if (source === 'inbox-threads' || source === 'message-requests') {
    if (renderer) {
      modalDataList.innerHTML = renderer();
    }
    return;
  }

  modalDataList.innerHTML = '<p class="loading" style="text-align: center; padding: 2rem; color: var(--ink-soft);">Loading data...</p>';

  const data = await loadData(source);

  if (renderer && data) {
    state.currentData[source] = data;
    syncCountFromData(source, data);
    currentModalPage = 1;
    renderModalPage(1);
  } else {
    modalDataList.innerHTML = '<p class="no-data" style="text-align: center; padding: 2rem; color: var(--ink-soft);">Failed to load data</p>';
  }
};

const initExpandableCards = () => {
  document.querySelectorAll('.expandable-card').forEach(card => {
    const expandBtn = card.querySelector('.expand-btn');
    const source = card.dataset.source;
    const title = card.querySelector('h3').textContent;

    // Update button to three-bar icon
    expandBtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><line x1="2" y1="4.5" x2="16" y2="4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="2" y1="9" x2="16" y2="9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="2" y1="13.5" x2="16" y2="13.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    expandBtn.setAttribute('aria-label', 'View details');

    // Open modal on button click
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openDataModal(title, source);
    });

    // Also make the whole card clickable
    card.addEventListener('click', () => {
      openDataModal(title, source);
    });

    // Prevent card click when clicking the button
    expandBtn.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

  // Init Calculate Non-Followers Button
  const calcBtn = document.getElementById('btn-calc-non-followers');
  if (calcBtn) {
    calcBtn.addEventListener('click', async (e) => {
      e.stopPropagation(); // Avoid closing the expandable card
      calcBtn.textContent = 'Calculating...';
      calcBtn.disabled = true;

      try {
        const list = await calculateNonFollowers();
        // Update count
        const count = list.length;
        const countEl = document.querySelector('[data-count="not-following-back"]');
        if (countEl) {
          countEl.dataset.count = count;
          countEl.textContent = count;
          animateNumber(countEl);
        }

        // Render list
        const listContainer = document.querySelector('[data-list="not-following-back"]');
        if (listContainer) {
          listContainer.innerHTML = renderFollowing(list); // Re-use following renderer which handles [{title: '...'}] or standard
        }
      } catch (err) {
        console.error(err);
        calcBtn.textContent = 'Failed';
      }
    });
  }
};

// Start when DOM is ready
const startApp = () => {
  const ready = window.DataStore?.ready ? window.DataStore.ready() : Promise.resolve();
  ready.then(init);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}

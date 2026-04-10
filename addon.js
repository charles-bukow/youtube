const { addonBuilder } = require("stremio-addon-sdk");
const { google } = require("googleapis");
const NodeCache = require("node-cache");
const axios = require("axios");

const cache = new NodeCache({ stdTTL: 3600 });

const token = {
  "access_token": "ya29.a0ATi6K2s4zfAhfPWrM-CWOe_6VSnjclC4bXDJemyAAYHgs_IxFLYfmB-eM0Fpy7LHAhSdX4XeOrNtk3wMRKzjut_Xaf-DLn6CyCsWVUaJaxfqwzm2vfqjFIGFzkXI5Jp3vX4QYxquZXx0ez7y9LX-RUlbJiP6K1OIq1UJTaUlfqYOGShiYJyVCnXNv6LmewObZMwxqaHsaCgYKAW8SARcSFQHGX2MisQuUB4M-Nqbl-lweousTKw0206",
  "refresh_token": "1//03wDtlIECbVBGCgYIARAAGAMSNwF-L9Ir_lYvgjtvYKjwgGJBHczxHpGrRs7iRZ-2XP5K7JNbz_awssVeARk4YgOAATCbnIxwWcQ",
  "scope": "https://www.googleapis.com/auth/youtube.readonly",
  "token_type": "Bearer",
  "expiry_date": 1763286042963
};

const API_KEY = "AIzaSyBknS3d8u7Md_ieLrB9TyVjTEkaqLa7P3k";

const oauth2Client = new google.auth.OAuth2(
  "218683238174-vq5g2u7omb13aem373dgev7esqu6lds1.apps.googleusercontent.com",
  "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",
  "http://localhost"
);
oauth2Client.setCredentials(token);

// === PIPED INSTANCES ===
const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.tokhmi.xyz",
  "https://piped-api.garudalinux.org"
];

// === YOUR PERSONAL PLAYLISTS ===
// Key = genre label shown in dropdown, Value = YouTube playlist ID
// Rename the keys to whatever you want them called in the UI
const MY_PLAYLISTS = {
  "UFO & The Unexplained":   "PLCTnMZgO7l2s3pedqfz0qxhULPda_Vx5_",
  "My Documentaries":        "PLZT-q12T7cjjUC5BE6cZ77uD_cwCfpfyU"
};

const MY_PLAYLIST_NAMES = Object.keys(MY_PLAYLISTS);

const documentaryGenres = [
  "History: Ancient", "History: Modern", "History: Hidden",
  "History: Mythology Myths and Legends", "Science: Space",
  "Science: Technology", "Science: Environment", "Crime: True Crime",
  "Crime: Mysteries", "Crime: Conspiracies", "Crime: Political",
  "Society: Politics", "Society: Social Issues", "Culture: Art & Religion",
  "Culture: Biography", "Exploration: Nature & Wildlife",
  "Exploration: Survival", "Specials: The Unexplained", "Specials: Investigative"
];

const channelGenres = [
  "Paranormal", "Explainers", "Historical Deep Dives", "True Crime Channels",
  "Science Channels", "Political Commentary", "Philosophy", "The Unexplained",
  "Space & Universe", "Engineering & Tech", "Wildlife & Expeditions",
  "Documentary Filmmakers", "Narrated Storytelling", "Fact-based Channels",
  "The Smoking Gun"
];

const playlistGenres = [
  "Top Documentaries", "Mini-Series", "Investigation Series", "Crime Series",
  "Science Explained", "History Timeline", "Compelling Evidence",
  "Conspiracies and Cover Ups", "Cultural Insights", "YouTube Originals",
  "Hidden Histories", "The UFO Phenomenon", "Mythology Series",
  "Conspiracy Deep Dives", "Survival Stories"
];

const manifest = {
  id: "hy.community.ytdocumentaries",
  version: "0.8.0",
  name: "YouTube Documentaries",
  description: "Discover documentaries from YouTube with channels, playlists, and genres",
  logo: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/YouTube_full-color_icon_%282017%29.svg/1280px-YouTube_full-color_icon_%282017%29.svg.png",
  resources: ["catalog", "meta", "stream"],
  types: ["documentary"],
  catalogs: [
    {
      // Single "My Documentaries" catalog — genre dropdown = playlist selector
      type: "documentary",
      id: "ytdocs-my-playlists",
      name: "My Documentaries",
      extra: [
        { name: "genre", isRequired: false, options: MY_PLAYLIST_NAMES },
        { name: "skip", isRequired: false }
      ],
      genres: MY_PLAYLIST_NAMES
    },
    {
      type: "documentary",
      id: "ytdocs",
      name: "YouTube Documentaries",
      extra: [
        { name: "genre", isRequired: false, options: documentaryGenres },
        { name: "search", isRequired: false },
        { name: "skip", isRequired: false }
      ],
      genres: documentaryGenres
    },
    {
      type: "documentary",
      id: "ytdocs-channels",
      name: "Documentary Channels",
      extra: [
        { name: "genre", isRequired: false, options: channelGenres },
        { name: "search", isRequired: false },
        { name: "skip", isRequired: false }
      ],
      genres: channelGenres
    },
    {
      type: "documentary",
      id: "ytdocs-playlists",
      name: "Documentary Playlists",
      extra: [
        { name: "genre", isRequired: false, options: playlistGenres },
        { name: "search", isRequired: false },
        { name: "skip", isRequired: false }
      ],
      genres: playlistGenres
    },
    {
      type: "documentary",
      id: "ytdocs-by-tag",
      name: "Tagged Documentaries",
      extra: [
        { name: "search", isRequired: true },
        { name: "skip", isRequired: false }
      ]
    }
  ],
  idPrefixes: ["yt:", "ytchannel:", "ytplaylist:"],
  behaviorHints: { configurable: true, configurationRequired: false }
};

const builder = new addonBuilder(manifest);

function getYouTubeClient() {
  try {
    return google.youtube({ version: "v3", auth: oauth2Client });
  } catch (error) {
    console.warn("OAuth failed, using API key:", error.message);
    return google.youtube({ version: "v3", auth: API_KEY });
  }
}

// === CATALOG HANDLER ===
builder.defineCatalogHandler(async ({ type, id, extra }) => {
  const skip = parseInt(extra.skip || 0);
  const pageSize = 100;

  if (type !== "documentary") return { metas: [] };

  // === MY PERSONAL PLAYLISTS — genre dropdown picks which playlist ===
  if (id === "ytdocs-my-playlists") {
    // Default to first playlist if no genre selected
    const selectedName = extra.genre && MY_PLAYLISTS[extra.genre]
      ? extra.genre
      : MY_PLAYLIST_NAMES[0];

    const playlistId = MY_PLAYLISTS[selectedName];
    const PAGE_SIZE = 20;

    // Cache the full list separately, slice per skip for pagination
    const fullCacheKey = `my_playlist_full_${playlistId}`;
    let allMetas = cache.get(fullCacheKey);

    if (!allMetas) {
      const videos = await fetchPlaylistVideos(playlistId, 500);
      allMetas = videos.map(video => ({
        id: `yt:${video.id}`,
        type: "documentary",
        name: video.title,
        poster: video.thumbnail,
        posterShape: "landscape",
        description: video.description,
        releaseInfo: new Date(video.publishedAt).getFullYear().toString()
      }));
      cache.set(fullCacheKey, allMetas);
    }

    const metas = allMetas.slice(skip, skip + PAGE_SIZE);
    return { metas };
  }

  // === VIDEOS ===
  if (id === "ytdocs" || id === "ytdocs-by-tag") {
    let searchQuery;
    if (id === "ytdocs-by-tag") {
      if (!extra.search) return { metas: [] };
      searchQuery = extra.search;
    } else {
      searchQuery = extra.search
        ? `${extra.search} documentary`
        : extra.genre
        ? `${extra.genre} documentary`
        : "best documentaries";
    }

    const cacheKey = `catalog_${id}_${searchQuery.toLowerCase()}_${skip}`;
    const cached = cache.get(cacheKey);
    if (cached) return { metas: cached };

    const videos = await searchYouTube({ query: searchQuery, maxResults: pageSize, skip, type: "video" });
    const metas = videos.map(video => ({
      id: `yt:${video.id}`,
      type: "documentary",
      name: `[${extra.genre || "Documentary"}] ${video.title}`,
      poster: video.thumbnail,
      description: video.description,
      genres: (video.tags || []).slice(0, 5),
      releaseInfo: `${new Date(video.publishedAt).getFullYear()} • ${formatViewCount(video.viewCount)}`
    }));

    cache.set(cacheKey, metas);
    return { metas };
  }

  // === CHANNELS ===
  if (id === "ytdocs-channels") {
    const searchTerm = extra.genre || "documentary";
    const searchQuery = extra.search ? `${extra.search} ${searchTerm}` : searchTerm;

    const cacheKey = `catalog_channels_${searchQuery.toLowerCase()}_${skip}`;
    const cached = cache.get(cacheKey);
    if (cached) return { metas: cached };

    const channels = await searchYouTube({ query: searchQuery, maxResults: pageSize, skip, type: "channel" });
    const metas = channels.map(channel => ({
      id: `ytchannel:${channel.id}`,
      type: "documentary",
      name: channel.title,
      poster: channel.thumbnail,
      posterShape: "square",
      description: channel.description,
      genres: ["Documentary Channel", extra.genre || "Educational"],
      behaviorHints: { defaultVideoId: null, hasCollections: true }
    }));

    cache.set(cacheKey, metas);
    return { metas };
  }

  // === PLAYLISTS ===
  if (id === "ytdocs-playlists") {
    const searchTerm = extra.genre || "documentary";
    const searchQuery = extra.search ? `${extra.search} ${searchTerm}` : searchTerm;

    const cacheKey = `catalog_playlists_${searchQuery.toLowerCase()}_${skip}`;
    const cached = cache.get(cacheKey);
    if (cached) return { metas: cached };

    const playlists = await searchYouTube({ query: searchQuery, maxResults: pageSize, skip, type: "playlist" });
    const metas = playlists.map(playlist => ({
      id: `ytplaylist:${playlist.id}`,
      type: "documentary",
      name: playlist.title,
      poster: playlist.thumbnail,
      posterShape: "landscape",
      description: playlist.description,
      genres: ["Documentary Playlist", extra.genre || "Collection"],
      behaviorHints: { defaultVideoId: null, hasCollections: true }
    }));

    cache.set(cacheKey, metas);
    return { metas };
  }

  return { metas: [] };
});

// === META HANDLER ===
builder.defineMetaHandler(async ({ type, id }) => {
  if (type !== "documentary") return { meta: null };

  if (id.startsWith("yt:")) {
    const videoId = id.split(":")[1];
    const meta = await fetchVideoMeta(videoId);
    return { meta };
  }

  if (id.startsWith("ytchannel:")) {
    const channelId = id.split(":")[1];
    const cacheKey = `meta_channel_${channelId}`;
    const cached = cache.get(cacheKey);
    if (cached) return { meta: cached };

    const channelInfo = await fetchChannelInfo(channelId);
    if (!channelInfo) return { meta: null };

    const channelVideos = await fetchChannelVideos(channelId);
    const videos = await Promise.all(
      channelVideos.map(async (video, index) => {
        const tags = await fetchTags(video.id);
        return {
          id: `yt:${video.id}`,
          title: video.title,
          released: video.publishedAt,
          thumbnail: video.thumbnail,
          overview: video.description,
          season: 1,
          episode: index + 1,
          genres: tags.slice(0, 5)
        };
      })
    );

    const meta = {
      id: `ytchannel:${channelId}`,
      type: "documentary",
      name: channelInfo.title,
      poster: channelInfo.thumbnail,
      posterShape: "square",
      background: channelInfo.banner || channelInfo.thumbnail,
      description: channelInfo.description,
      genres: ["Documentary Channel", "Educational"],
      videos,
      releaseInfo: `${videos.length} documentaries`
    };

    cache.set(cacheKey, meta);
    return { meta };
  }

  if (id.startsWith("ytplaylist:")) {
    const playlistId = id.split(":")[1];
    const cacheKey = `meta_playlist_${playlistId}`;
    const cached = cache.get(cacheKey);
    if (cached) return { meta: cached };

    const playlistInfo = await fetchPlaylistInfo(playlistId);
    if (!playlistInfo) return { meta: null };

    const playlistVideos = await fetchPlaylistVideos(playlistId, 200);
    const videos = await Promise.all(
      playlistVideos.map(async (video) => {
        const tags = await fetchTags(video.id);
        return {
          id: `yt:${video.id}`,
          title: video.title,
          released: video.publishedAt,
          thumbnail: video.thumbnail,
          overview: video.description,
          season: 1,
          episode: (video.position || 0) + 1,
          genres: tags.slice(0, 5)
        };
      })
    );

    videos.sort((a, b) => a.episode - b.episode);

    const meta = {
      id: `ytplaylist:${playlistId}`,
      type: "documentary",
      name: playlistInfo.title,
      poster: playlistInfo.thumbnail,
      posterShape: "landscape",
      background: playlistInfo.thumbnail,
      description: playlistInfo.description,
      genres: ["Documentary Playlist", "Collection"],
      videos,
      releaseInfo: `${videos.length} documentaries`
    };

    cache.set(cacheKey, meta);
    return { meta };
  }

  return { meta: null };
});

// === STREAM HANDLER — PIPED ===
builder.defineStreamHandler(async ({ type, id }) => {
  if (type !== "documentary" || !id.startsWith("yt:")) {
    return { streams: [] };
  }

  const videoId = id.split(":")[1];
  console.log(`[STREAM] Fetching via Piped for ${videoId}`);

  const streams = await getStreams(videoId);
  return { streams };
});

// === PIPED STREAM FETCHER ===
async function getStreams(videoId) {
  for (const instance of PIPED_INSTANCES) {
    try {
      const res = await axios.get(`${instance}/streams/${videoId}`, {
        headers: { "User-Agent": "Mozilla/5.0" },
        timeout: 5000
      });

      const json = res.data;
      if (!json || json.error) continue;

      const streams = [];

      if (json.hls) {
        streams.push({
          name: "YouTube",
          title: "▶ Stream (HLS)",
          url: json.hls,
          behaviorHints: { notWebReady: false }
        });
      }

      const videoStreams = (json.videoStreams || [])
        .filter(s => s.videoOnly === false && s.url)
        .sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0))
        .slice(0, 3);

      for (const s of videoStreams) {
        streams.push({
          name: "YouTube",
          title: `▶ ${s.quality || "?"}`,
          url: s.url
        });
      }

      if (streams.length > 0) {
        console.log(`[STREAM] Got ${streams.length} streams from ${instance}`);
        return streams;
      }
    } catch (e) {
      console.warn(`[STREAM] Piped instance failed (${instance}):`, e.message);
    }
  }

  console.warn(`[STREAM] All Piped instances failed for ${videoId}, falling back`);
  return [{
    name: "YouTube",
    title: "▶ Open on YouTube",
    externalUrl: `https://www.youtube.com/watch?v=${videoId}`
  }];
}

// === YOUTUBE SEARCH ===
async function searchYouTube({ query, maxResults = 100, skip = 0, type = "video" }) {
  try {
    const youtube = getYouTubeClient();
    const searchParams = {
      part: "snippet",
      q: query,
      maxResults: maxResults + skip,
      order: "relevance",
      relevanceLanguage: "en",
      type
    };

    if (type === "video") {
      searchParams.videoDuration = "long";
      searchParams.videoDefinition = "high";
    }

    const res = await youtube.search.list(searchParams);
    const items = res.data.items || [];
    const paginated = items.slice(skip, skip + maxResults);

    if (type === "video") {
      return Promise.all(paginated.map(async item => {
        const id = item.id.videoId;
        const tags = await fetchTags(id);
        return {
          id,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
          publishedAt: item.snippet.publishedAt,
          tags
        };
      }));
    } else if (type === "channel") {
      return paginated.map(item => ({
        id: item.id.channelId,
        title: item.snippet.title,
        description: item.snippet.description,
        thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
        publishedAt: item.snippet.publishedAt
      }));
    } else if (type === "playlist") {
      return paginated.map(item => ({
        id: item.id.playlistId,
        title: item.snippet.title,
        description: item.snippet.description,
        thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
        publishedAt: item.snippet.publishedAt
      }));
    }

    return [];
  } catch (error) {
    console.error(`Error searching YouTube for ${type}:`, error);
    return [];
  }
}

async function fetchTags(videoId) {
  const cacheKey = `tags_${videoId}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const youtube = getYouTubeClient();
    const res = await youtube.videos.list({ part: "snippet", id: videoId });
    const tags = res.data.items?.[0]?.snippet?.tags || [];
    cache.set(cacheKey, tags);
    return tags;
  } catch (error) {
    return [];
  }
}

async function fetchVideoMeta(videoId) {
  const cacheKey = `video_meta_${videoId}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const youtube = getYouTubeClient();
    const res = await youtube.videos.list({
      part: "snippet,contentDetails,statistics",
      id: videoId
    });

    const item = res.data.items?.[0];
    if (!item) return null;

    const genres = (item.snippet.tags || []).slice(0, 5).map(tag => tag.trim());

    const meta = {
      id: `yt:${videoId}`,
      type: "documentary",
      name: item.snippet.title,
      description: item.snippet.description,
      poster: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
      posterShape: "landscape",
      background: item.snippet.thumbnails.maxres?.url || item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
      released: item.snippet.publishedAt,
      genres: genres.length > 0 ? genres : ["Documentary"],
      releaseInfo: item.snippet.publishedAt ? new Date(item.snippet.publishedAt).getFullYear().toString() : "",
      runtime: item.contentDetails?.duration ? convertDuration(item.contentDetails.duration) : null,
      trailerStreams: [{
        source: `YouTube - ${formatViewCount(item.statistics?.viewCount)}`,
        ytId: videoId
      }]
    };

    cache.set(cacheKey, meta);
    return meta;
  } catch (error) {
    console.error("Error fetching video meta:", error);
    return null;
  }
}

async function fetchChannelInfo(channelId) {
  try {
    const youtube = getYouTubeClient();
    const res = await youtube.channels.list({
      part: "snippet,statistics,brandingSettings",
      id: channelId
    });

    const item = res.data.items?.[0];
    if (!item) return null;

    return {
      id: channelId,
      title: item.snippet.title,
      description: `${item.snippet.description}\n\nSubscribers: ${formatSubscriberCount(item.statistics?.subscriberCount)}`,
      thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
      banner: item.brandingSettings?.image?.bannerExternalUrl || item.snippet.thumbnails.high?.url,
      videoCount: formatVideoCount(item.statistics?.videoCount)
    };
  } catch (error) {
    console.error("Error fetching channel info:", error);
    return null;
  }
}

async function fetchChannelVideos(channelId, maxResults = 50) {
  try {
    const youtube = getYouTubeClient();

    const channelRes = await youtube.channels.list({
      part: "contentDetails",
      id: channelId
    });

    const uploadsPlaylistId = channelRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsPlaylistId) return [];

    const playlistRes = await youtube.playlistItems.list({
      part: "snippet",
      playlistId: uploadsPlaylistId,
      maxResults
    });

    return (playlistRes.data.items || []).map(item => ({
      id: item.snippet.resourceId.videoId,
      title: item.snippet.title,
      description: item.snippet.description,
      thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
      publishedAt: item.snippet.publishedAt
    }));
  } catch (error) {
    console.error("Error fetching channel videos:", error);
    return [];
  }
}

async function fetchPlaylistInfo(playlistId) {
  try {
    const youtube = getYouTubeClient();
    const res = await youtube.playlists.list({
      part: "snippet,contentDetails,status",
      id: playlistId
    });

    const item = res.data.items?.[0];
    if (!item) return null;

    const privacy = item.status?.privacyStatus === "public" ? "Public"
      : item.status?.privacyStatus === "unlisted" ? "Unlisted"
      : "Private";

    return {
      id: playlistId,
      title: item.snippet.title,
      description: `${item.snippet.description}\n\nVideos: ${item.contentDetails.itemCount || "Unknown"} (${privacy})`,
      thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
      videoCount: `${item.contentDetails.itemCount || "Unknown"} videos`
    };
  } catch (error) {
    console.error("Error fetching playlist info:", error);
    return null;
  }
}

// === PAGINATED PLAYLIST FETCHER ===
async function fetchPlaylistVideos(playlistId, maxResults = 200) {
  try {
    const youtube = getYouTubeClient();
    const allItems = [];
    let pageToken = undefined;

    do {
      const params = {
        part: "snippet,contentDetails,status",
        playlistId,
        maxResults: 50  // API hard limit per page
      };
      if (pageToken) params.pageToken = pageToken;

      const res = await youtube.playlistItems.list(params);

      const items = (res.data.items || [])
        .filter(item => item.status?.privacyStatus === "public")
        .map(item => ({
          id: item.snippet.resourceId.videoId,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
          publishedAt: item.snippet.publishedAt,
          position: item.snippet.position
        }));

      allItems.push(...items);
      pageToken = res.data.nextPageToken;

    } while (pageToken && allItems.length < maxResults);

    return allItems.slice(0, maxResults);
  } catch (error) {
    console.error("Error fetching playlist videos:", error);
    return [];
  }
}

function formatViewCount(viewCount) {
  if (!viewCount) return "Unknown views";
  const count = parseInt(viewCount);
  if (count > 1000000) return `${(count / 1000000).toFixed(1)}M views`;
  if (count > 1000) return `${(count / 1000).toFixed(1)}K views`;
  return `${count} views`;
}

function formatSubscriberCount(count) {
  if (!count) return "Unknown";
  const n = parseInt(count);
  if (n > 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n > 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toString();
}

function formatVideoCount(count) {
  if (!count) return "Unknown";
  const n = parseInt(count);
  return n > 1000 ? `${(n / 1000).toFixed(1)}K videos` : `${n} videos`;
}

function convertDuration(duration) {
  const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
  const hours = (match[1] && match[1].slice(0, -1)) || 0;
  const minutes = (match[2] && match[2].slice(0, -1)) || 0;
  const seconds = (match[3] && match[3].slice(0, -1)) || 0;
  return (parseInt(hours) * 60) + parseInt(minutes) + Math.round(parseInt(seconds) / 60);
}

module.exports = builder.getInterface();

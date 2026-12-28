import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('Missing environment variable: "MONGODB_URI"');

const client = new MongoClient(uri);
await client.connect();
const db = client.db();
const activities = db.collection("activities");

await activities.createIndex({ actorId: 1, key: 1 }, { unique: true });
await activities.createIndex({ actorId: 1, at: -1, _id: -1 });

let pending = [];
let total = 0;

async function flush() {
  if (!pending.length) return;
  const result = await activities.bulkWrite(pending, { ordered: false });
  total += result.upsertedCount;
  pending = [];
}

async function add(actorId, key, data) {
  pending.push({
    updateOne: {
      filter: { actorId, key },
      update: {
        $setOnInsert: { tmdbId: null, mediaType: null, listId: null, episodes: [], ...data },
      },
      upsert: true,
    },
  });
  if (pending.length >= 500) await flush();
}

for await (const entry of db.collection("watchentries").find()) {
  const { userId, tmdbId, mediaType } = entry;
  const title = { tmdbId, mediaType };
  const suffix = `${mediaType}:${tmdbId}`;

  if (entry.status === "watched" && entry.watchedAt) {
    const type = mediaType === "tv" ? "completed" : "watched";
    await add(userId, `${type}:${suffix}`, { ...title, type, at: entry.watchedAt });
  }

  if (entry.rating && entry.ratedAt) {
    await add(userId, `rated:${suffix}`, { ...title, type: "rated", at: entry.ratedAt });
  }

  const days = new Map();
  for (const episode of entry.watchedEpisodes ?? []) {
    if (!episode.watchedAt) continue;
    const day = episode.watchedAt.toISOString().slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), episode]);
  }
  for (const [day, episodes] of days) {
    await add(userId, `episodes:${suffix}:${day}`, {
      ...title,
      type: "episodes",
      episodes: episodes.map(({ season, episode }) => ({ season, episode })),
      at: new Date(Math.max(...episodes.map(e => e.watchedAt.getTime()))),
    });
  }
}

for await (const review of db.collection("reviews").find()) {
  const { userId, tmdbId, mediaType, createdAt } = review;
  await add(userId, `review:${mediaType}:${tmdbId}`, {
    tmdbId,
    mediaType,
    type: "review",
    at: createdAt,
  });
}

for await (const list of db.collection("lists").find()) {
  await add(list.userId, `list:${list._id}`, {
    listId: list._id,
    type: "list",
    at: list.createdAt,
  });
}

await flush();
await client.close();
console.log(`Created ${total} activity events.`);

import config from "./config.json" with { type: "json" };
import Parser from "rss-parser";
import dayjs from "dayjs";

type Bot = (typeof config.feeds)[number];
type RssResults = Record<keyof Bot["rssOptions"]["fields"], string | null>;

const parser = new Parser({
  customFields: {
    item: [["media:content", "thumbnail"]],
  },
});

const lastPublished = new Map<string, string>();

// a missing .env is fine: the host may set the variables itself
try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const webhooks = config.webhooks.flatMap((webhook) => {
  const url = process.env[webhook.urlEnv];
  if (!url) {
    console.log(`Varoitus: webhookin "${webhook.name}" ympäristömuuttuja ${webhook.urlEnv} puuttuu .env-tiedostosta. Webhook ohitetaan.`);
    return [];
  }
  return [{ ...webhook, url }];
});

for (const webhook of webhooks) {
  for (const name of webhook.feeds) {
    if (!config.feeds.some((f) => f.name === name)) {
      console.log(`Varoitus: webhookin "${webhook.name}" uutiskanavaa "${name}" ei löydy config.jsonin feeds-listasta.`);
    }
  }
}

const CheckRSS = async () => {
  for (const news_info of config.feeds) {
    try {
      const feed = await parser.parseURL(news_info.rssUrl);
      const item = feed.items[0];

      const lastDate = lastPublished.get(news_info.name);
      if (!item?.pubDate || (lastDate && lastDate === item.pubDate)) {
        console.log(`${news_info.name}: Ei uusia uutisia.`);
        continue;
      }

      const rssResults = parseItem(item, news_info.rssOptions.fields);

      if (news_info.name === "Yle-Uutiset" && rssResults.image) {
        rssResults.image = getFullSizeYleImage(rssResults.image);
      }

      const embed = embedMessage(
        rssResults.title,
        rssResults.url,
        rssResults.category,
        news_info.avatarUrl,
        rssResults.description,
        rssResults.image,
        news_info.color,
        news_info.defaultImage,
      );

      const publishedAt = dayjs(item.pubDate).format("D.M.YYYY HH:mm:ss");
      for (const webhook of webhooks) {
        if (!webhook.feeds.includes(news_info.name)) continue;
        // per-webhook try: one failing webhook must not block the others
        try {
          const res = await fetch(webhook.url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: null, avatar_url: news_info.avatarUrl, embeds: [embed] }),
          });
          await res.arrayBuffer();
          console.log(
            `Uusi uutinen julkaistu. Julkaisija: ${news_info.name}. Julkaistu: ${publishedAt}. Webhook: ${webhook.name}. Status: ${res.status}`,
          );
        } catch (error) {
          console.log(`${news_info.name} -> ${webhook.name}:`, error);
        }
      }

      lastPublished.set(news_info.name, item.pubDate);
    } catch (error) {
      console.log(`${news_info.name}:`, error);
    }
  }
};

const embedMessage = (
  title: string | null,
  link: string | null,
  author_name: string | null,
  author_icon: string,
  description: string | null,
  image_url: string | null,
  color: number,
  defaultImage: string,
) => {
  if (!title || !link) return null;
  const nowTime = dayjs();
  const capitalizedAuthor = author_name
    ? author_name.replace(/^(\w)/, (match) => match.toUpperCase())
    : "";
  const fixedImageUrl = image_url || defaultImage;

  return {
    color: color,
    title: title,
    url: link,
    author: {
      name: capitalizedAuthor,
      icon_url: author_icon,
    },
    description: description,
    image: {
      url: fixedImageUrl,
    },
    footer: {
      text: nowTime.format("D.M.YYYY HH:mm:ss"),
      icon_url: author_icon,
    },
  };
};

function getField(item: unknown, path: string): string | null {
  const parts = path.split(".");
  let value: any = item;

  for (const p of parts) {
    if (!value || typeof value !== "object") return null;

    const match = p.match(/^(\w+)\[(\d+)\]$/);
    if (match) {
      const key = match[1]!;
      const index = parseInt(match[2]!);
      value = value[key];
      if (!Array.isArray(value)) return null;
      value = value[index];
    } else {
      value = value[p];
    }
  }

  return value ?? null;
}

function parseItem(
  item: unknown,
  fields: Bot["rssOptions"]["fields"],
): RssResults {
  const result = {} as RssResults;
  for (const key in fields) {
    const k = key as keyof RssResults;
    result[k] = getField(item, fields[k]);
  }
  return result;
}

function getFullSizeYleImage(url: string): string {
  return url.replace(/(\/image\/upload\/)[^/]+\/(.*)/, "$1$2");
}

// Installation
const Init = async () => {
  try {
    await CheckRSS();
    const used = process.memoryUsage().heapUsed / 1024 / 1024;
    console.log(`Muisti: ${Math.round(used * 100) / 100} MB`);
  } finally {
    setTimeout(Init, Number(config.refreshtime) * 60000);
  }
};

Init();

import { Prisma } from "@prisma/client";
import { invalid } from "../utils/errors.js";

export const MAX_TOPICS = 3;

// 15 мавзӯи R-067 ва ҳештегҳои ҳамном бо се забон. Client номҳоро дар shared/i18n/topics.ts дорад.
const TAGS = {
  PHOTOGRAPHY: ["photography", "фотография", "аксбардорӣ"],
  TECHNOLOGY: ["technology", "технологии", "технология"],
  SPORTS: ["sports", "спорт", "варзиш"],
  GAMING: ["gaming", "игры", "бозиҳо"],
  CARS: ["cars", "автомобили", "мошинҳо"],
  FOOD: ["food", "еда", "хӯрок"],
  TRAVEL: ["travel", "путешествия", "саёҳат"],
  FITNESS: ["fitness", "фитнес"],
  FASHION: ["fashion", "мода", "мӯд"],
  MUSIC: ["music", "музыка", "мусиқӣ"],
  EDUCATION: ["education", "образование", "таълим"],
  ART: ["art", "искусство", "санъат"],
  COMEDY: ["comedy", "юмор", "ҳаҷв"],
  ANIMALS: ["animals", "животные", "ҳайвонот"],
  NATURE: ["nature", "природа", "табиат"],
};
export const TOPICS = Object.keys(TAGS);

export function readTopics(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || new Set(value).size !== value.length)
    throw invalid("topics");
  if (value.length > MAX_TOPICS) throw invalid("topics", "MAX");
  if (!value.every((topic) => TOPICS.includes(topic))) throw invalid("topics");
  return value;
}

export async function saveTopics(tx, postId, topics) {
  await tx.postTopic.deleteMany({ where: { postId } });
  await tx.postTopic.createMany({
    data: topics.map((topic) => ({ postId, topic })),
  });
}

// Маводи як мавзӯъ: интихоби муаллиф ё ҳештеги ҳамном (R-067).
export const hasTopic = (topic) => ({
  OR: [
    { topics: { some: { topic } } },
    {
      tags: {
        some: { tag: { in: TAGS[topic].map((tag) => tag.normalize("NFC")) } },
      },
    },
  ],
});

const pairs = Prisma.join(
  Object.entries(TAGS).flatMap(([topic, tags]) =>
    tags.map(
      (tag) => Prisma.sql`(${tag.normalize("NFC")}::text, ${topic}::text)`,
    ),
  ),
);
// Мавзӯъҳои ҳар пост: интихоби муаллиф ва ҳештеги ҳамном якҷоя. UNION такрорро мебардорад.
export const postTopics = Prisma.sql`
  SELECT "postId", "topic"::text AS topic FROM "PostTopic"
  UNION
  SELECT t."postId", n.topic FROM "PostTag" t
    JOIN (VALUES ${pairs}) AS n(tag, topic) ON n.tag = t."tag"`;

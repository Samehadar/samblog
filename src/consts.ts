export const SITE = {
  domain: "https://lyutarevich.com",
  media: "https://media.lyutarevich.com",
  author: {
    ru: "Виталий Лютаревич",
    en: "Vitaly Lyutarevich",
    pl: "Witalis Lutorowicz",
  },
  socials: {
    linkedin: "https://www.linkedin.com/in/lyutarevich/",
    telegram: "https://t.me/lyutarevich",
    github: "https://github.com/Samehadar",
    instagram: "https://www.instagram.com/samehadar",
  },
} as const;

// Talk recordings that are on the media host; TalkVideo renders nothing for any other slug.
export const publishedTalkVideos: string[] = [
  "bishkek-java-integration-tests",
  "bishkek-developers-testers-battle",
  "merge-2025-observability",
  "first-datstalk",
  "talk-cop-aeilus",
  "talk-testing-tbd",
  "talk-teamlead-responsibility",
  "talk-java-guild-interview",
  "talk-jvm-guild-meetup",
  "talk-english-through-music",
];

// Seconds, rounded down. The player does not preload metadata, so it takes the length from here.
export const talkVideoDurations: Record<string, number> = {
  "bishkek-java-integration-tests": 1690,
  "bishkek-developers-testers-battle": 2894,
  "merge-2025-observability": 2060,
  "first-datstalk": 4991,
  "talk-cop-aeilus": 3864,
  "talk-testing-tbd": 2589,
  "talk-teamlead-responsibility": 5945,
  "talk-java-guild-interview": 766,
  "talk-jvm-guild-meetup": 3890,
  "talk-english-through-music": 2146,
};

export type Locale = "ru" | "en" | "pl";
export const locales: Locale[] = ["en", "ru", "pl"];
export const defaultLocale: Locale = "en";

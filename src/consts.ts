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
  "merge-2025-observability",
  "first-datstalk",
  "talk-cop-aeilus",
  "talk-testing-tbd",
  "talk-teamlead-responsibility",
  "talk-java-guild-interview",
  "talk-jvm-guild-meetup",
  "talk-english-through-music",
];

export type Locale = "ru" | "en" | "pl";
export const locales: Locale[] = ["en", "ru", "pl"];
export const defaultLocale: Locale = "en";

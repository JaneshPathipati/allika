// Shared shapes of the Upload & Schedule flow

export type Media = {
  id: string;
  path: string;
  name?: string;
  thumbnail?: string;
  thumbnailTimestamp?: number;
  alt?: string;
  type?: string;
  fileSize?: number;
};

// A channel's limits and habits, from its provider (GET /captions/limits)
export type Limits = {
  name: string;
  identifier: string;
  maxLength: number;
  maxHashtags?: number;
  visibleCharacters?: number;
  titleMaxLength?: number;
  titleSettingsKey?: string;
  tagsMaxTotalLength?: number;
  tagsSettingsKey?: string;
  aspectRatios?: string[];
  maxVideoSeconds?: number;
  defaultSettings?: Record<string, any>;
  requiredChoice?: { key: string; label: string; function: string };
  postTypes?: { key: string; label: string; options: { value: string; label: string }[] };
  hashtagsInFirstComment?: boolean;
  postingTimes?: string[];
};

export type Draft = {
  id: string;
  integrationId: string;
  provider: string;
  title: string | null;
  text: string;
  hashtags: string[];
  tags: string[];
  limits: Limits;
  // a setting the user picked, like a Pinterest board
  choice?: string;
  // the kind of post (like a story), when the platform has more than one
  postType?: string;
};

export type Brief = {
  brief: string;
  // the video's script (videos only, optional)
  script: string;
  niche: string;
  audience: string;
  tone: string;
  language: string;
  callToAction: string;
  mustInclude: string;
  hashtagsInComment: boolean;
};

export type Research = {
  hashtags: { tag: string; score: number; reason: string }[];
  hooks: string[];
  angles: string[];
  warnings: string[];
  sources: { web: boolean; youtube: boolean; ownPosts: number };
};

export type ContentCard = {
  topic?: string;
  spokenLanguage?: string;
  transcript?: string;
  research?: Research | null;
};

export type Rule = {
  id: string;
  text: string;
  provider: string | null;
  field: string | null;
  status: string;
  source: string;
  evidence?: number;
  confidence?: number;
  niche?: string | null;
};

// What the file is: read from the file itself in the browser
export type MediaInfo = {
  width?: number;
  height?: number;
  seconds?: number;
};

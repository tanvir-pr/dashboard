export const PACKAGING_LIMITS = {
  YOUTUBE_SHORTS: { title: 100, description: 5000, tagsTotal: 500 },
  FACEBOOK_REELS: { description: 2200 },
  INSTAGRAM_REELS: { caption: 2200, hashtags: 30, mentions: 20 },
  TIKTOK: { caption: 2200 },
} as const;

export function checkPackagingLimits(
  platform: keyof typeof PACKAGING_LIMITS,
  data: { title?: string; caption?: string; hashtags?: string[]; tags?: string[] },
): string[] {
  const issues: string[] = [];
  const limits = PACKAGING_LIMITS[platform];
  if ("title" in limits && data.title && limits.title && data.title.length > limits.title) {
    issues.push(`Title exceeds ${limits.title} characters`);
  }
  const desc = data.caption ?? "";
  if ("description" in limits && desc.length > limits.description) {
    issues.push(`Description exceeds ${limits.description} characters`);
  }
  if ("caption" in limits && desc.length > limits.caption) {
    issues.push(`Caption exceeds ${limits.caption} characters`);
  }
  if ("tagsTotal" in limits && data.tags) {
    const total = data.tags.join("").length;
    if (total > limits.tagsTotal) issues.push(`Tags exceed ${limits.tagsTotal} characters total`);
  }
  if ("hashtags" in limits && data.hashtags && data.hashtags.length > limits.hashtags) {
    issues.push(`More than ${limits.hashtags} hashtags`);
  }
  if (data.title?.match(/[<>]/)) issues.push("Title cannot contain < or >");
  if (desc.match(/[<>]/)) issues.push("Caption cannot contain < or >");
  return issues;
}
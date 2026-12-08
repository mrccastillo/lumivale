export const BLOG_IMAGE_ALIGNMENTS = ["left", "center", "right"] as const;

const ALIGNMENT_TITLE_PREFIX = "lumivale-align:";

export function getBlogImageAlignment(value: string | null | undefined) {
  return BLOG_IMAGE_ALIGNMENTS.find((alignment) => alignment === value);
}

export function getBlogImageMarkdownTitle(value: string | null, title: string | null) {
  const alignment = getBlogImageAlignment(value);
  if (!alignment) return title;

  const marker = ALIGNMENT_TITLE_PREFIX + alignment;
  return title ? marker + " " + title : marker;
}

export function parseBlogImageMarkdownTitle(value: string | undefined) {
  if (value?.startsWith(ALIGNMENT_TITLE_PREFIX)) {
    const [marker, ...title] = value.slice(ALIGNMENT_TITLE_PREFIX.length).split(" ");
    const alignment = getBlogImageAlignment(marker);
    if (alignment) return { alignment, title: title.join(" ") || undefined };
  }

  return { alignment: undefined, title: value };
}

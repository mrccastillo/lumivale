import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

import BlogDetailPage, {
  dynamic,
} from "@/app/blogs/[slug]/page";
import { getPublicBlogPostBySlug, getPublicBlogPosts } from "@/lib/blogs";

vi.mock("@/lib/mongodb", () => ({
  getMongoDb: vi.fn().mockResolvedValue("test-db"),
}));

vi.mock("@/lib/blogs", () => ({
  getPublicBlogPosts: vi.fn().mockResolvedValue([]),
  getPublicBlogPostBySlug: vi.fn(),
}));

const publishedPost = {
  id: "post-1",
  slug: "published-post",
  category: "CMS",
  title: "Published Post",
  excerpt: "A published MongoDB post.",
  body: "## Launch notes\n\nMarkdown body content.",
  readTime: "5 min read",
  tags: ["cms"],
  seoTitle: "Published Post SEO",
  seoDescription: "Published SEO description",
  status: "published" as const,
  coverImageUrl: "https://res.cloudinary.com/demo/image/upload/cover-1.jpg",
  coverAlt: "Published post cover",
  createdAt: new Date("2026-05-03T08:00:00.000Z"),
  updatedAt: new Date("2026-05-03T08:00:00.000Z"),
};

describe("blog data and detail pages", () => {
  test("renders articles dynamically for cookie-aware navigation and new slugs", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  test("renders the full blog detail page from MongoDB content", async () => {
    vi.mocked(getPublicBlogPostBySlug).mockResolvedValue(publishedPost);

    render(
      await BlogDetailPage({
        params: Promise.resolve({ slug: publishedPost.slug }),
      }),
    );

    expect(
      screen.getByRole("heading", { level: 1, name: publishedPost.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: publishedPost.coverAlt })).toHaveAttribute(
      "src",
      publishedPost.coverImageUrl,
    );
    expect(screen.getByText(publishedPost.excerpt)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Launch notes" })).toBeInTheDocument();
    expect(screen.getByText("Markdown body content.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /All articles/ })).toHaveAttribute("href", "/blogs");
  });

  test("builds the table of contents from article headings", async () => {
    vi.mocked(getPublicBlogPostBySlug).mockResolvedValue({
      ...publishedPost,
      body:
        "## Launch notes\n\nFirst section.\n\n### Setup checklist\n\nNested section.\n\n## Launch notes\n\nSecond section.",
    });

    const { container } = render(
      await BlogDetailPage({
        params: Promise.resolve({ slug: publishedPost.slug }),
      }),
    );

    expect(screen.getByText("Table of Contents")).toBeInTheDocument();
    expect(container.querySelector("a[href='#launch-notes']")).toHaveTextContent(
      "Launch notes",
    );
    expect(container.querySelector("a[href='#setup-checklist']")).toHaveTextContent(
      "Setup checklist",
    );
    expect(container.querySelector("a[href='#launch-notes-2']")).toHaveTextContent(
      "Launch notes",
    );
    expect(container.querySelector("#launch-notes")).toHaveTextContent("Launch notes");
    expect(container.querySelector("#setup-checklist")).toHaveTextContent("Setup checklist");
    expect(container.querySelector("#launch-notes-2")).toHaveTextContent("Launch notes");
  });

  test("renders an aligned image alongside an older Markdown image", async () => {
    vi.mocked(getPublicBlogPostBySlug).mockResolvedValue({
      ...publishedPost,
      body: '![Aligned](https://example.com/aligned.png "lumivale-align:center")\n\n![Titled](https://example.com/titled.png "lumivale-align:right Image title")\n\n![Legacy](https://example.com/legacy.png "Existing title")',
    });

    render(await BlogDetailPage({ params: Promise.resolve({ slug: publishedPost.slug }) }));

    const aligned = screen.getByRole("img", { name: "Aligned" });
    expect(aligned).toHaveAttribute("data-blog-image-align", "center");
    expect(aligned).not.toHaveAttribute("title");
    const titled = screen.getByRole("img", { name: "Titled" });
    expect(titled).toHaveAttribute("data-blog-image-align", "right");
    expect(titled).toHaveAttribute("title", "Image title");
    const legacy = screen.getByRole("img", { name: "Legacy" });
    expect(legacy).not.toHaveAttribute("data-blog-image-align");
    expect(legacy).toHaveAttribute("title", "Existing title");
  });

  test("does not serve hardcoded placeholder slugs absent from the database", async () => {
    vi.mocked(getPublicBlogPostBySlug).mockResolvedValue(null);
    await expect(BlogDetailPage({ params: Promise.resolve({ slug: "comment-campaigns-warmer-inbound-attention" }) })).rejects.toThrow();
  });

  test("does not fill related articles with placeholder content", async () => {
    vi.mocked(getPublicBlogPostBySlug).mockResolvedValue(publishedPost);
    vi.mocked(getPublicBlogPosts).mockResolvedValue([]);
    render(await BlogDetailPage({ params: Promise.resolve({ slug: publishedPost.slug }) }));
    expect(screen.queryByRole("heading", { name: "Related Articles" })).not.toBeInTheDocument();
  });

  test("rejects unknown blog slugs", async () => {
    vi.mocked(getPublicBlogPostBySlug).mockResolvedValue(null);

    await expect(
      BlogDetailPage({
        params: Promise.resolve({ slug: "missing-post" }),
      }),
    ).rejects.toThrow();
  });
});

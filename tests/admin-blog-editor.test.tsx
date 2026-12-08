import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { BlogForm } from "@/app/admin/blogs/blog-form";

const existingPost = {
  id: "post-1",
  slug: "rich-editor",
  category: "Growth",
  title: "Rich Editor",
  excerpt: "A post with rich formatting.",
  body: "## Existing section\n\nIntro copy.",
  readTime: "4 min read",
  tags: ["growth"],
  seoTitle: "",
  seoDescription: "",
  status: "draft" as const,
  coverImageUrl: "",
  coverAlt: "",
  createdAt: new Date("2026-05-03T08:00:00.000Z"),
  updatedAt: new Date("2026-05-03T08:00:00.000Z"),
};

describe("admin blog editor", () => {
  test("renders the blog editor sections, toolbar, and preview layout", () => {
    render(<BlogForm post={existingPost} />);

    expect(screen.getByText("Blog Link Ending")).toBeInTheDocument();
    expect(screen.getByText("Short Summary")).toBeInTheDocument();
    expect(screen.getByText("Body Content")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Paragraph" })).toHaveTextContent("p");
    expect(screen.getByRole("button", { name: "Heading 1" })).toHaveTextContent("h1");
    expect(screen.getByRole("button", { name: "Heading 2" })).toHaveTextContent("h2");
    expect(screen.getByRole("button", { name: "Heading 3" })).toHaveTextContent("h3");
    expect(screen.getByRole("button", { name: "HTML" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bold" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bulleted list" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Numbered list" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Unset link" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Code block" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Image" }).querySelector("svg")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Align image right" })).toBeDisabled();
    expect(screen.getByLabelText("Insert image between sections")).toHaveAttribute(
      "accept",
      "image/png,image/jpeg,image/webp,image/gif",
    );
    expect(
      screen.getByText(
        /Select an image to align it left, center, or right\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Rich Editor")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Blog preview" })).getByText(
        "A post with rich formatting.",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Blog preview" })).getByText(
        "/blog/rich-editor",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Blog preview" })).getByRole(
        "heading",
        { level: 2, name: "Existing section" },
      ),
    ).toBeInTheDocument();
  });

  test("html mode updates the submitted body content and preview", async () => {
    const { container } = render(<BlogForm />);

    fireEvent.click(screen.getByRole("button", { name: "HTML" }));

    const htmlEditor = screen.getByRole("textbox", { name: "HTML editor" });
    fireEvent.change(htmlEditor, {
      target: { value: "<h1>Launch notes</h1><p>Body paragraph.</p>" },
    });

    const bodyField = container.querySelector('textarea[name="body"]');

    expect(bodyField).toHaveValue("# Launch notes\n\nBody paragraph.");
    await waitFor(() => {
      expect(
        within(screen.getByRole("region", { name: "Blog preview" })).getByRole(
          "heading",
          { level: 1, name: "Launch notes" },
        ),
      ).toBeInTheDocument();
    });
  });

  test("keeps an aligned image from a list when converting HTML to Markdown", () => {
    const { container } = render(<BlogForm />);
    fireEvent.click(screen.getByRole("button", { name: "HTML" }));
    fireEvent.change(screen.getByRole("textbox", { name: "HTML editor" }), {
      target: {
        value: '<ul><li>Checklist item<img src="/diagram.png" alt="Diagram" data-blog-image-align="right"></li></ul>',
      },
    });

    expect(container.querySelector('textarea[name="body"]')).toHaveValue(
      '- Checklist item\n\n![Diagram](/diagram.png "lumivale-align:right")',
    );
  });

  test("shows formatted blog content in the visual editor by default", () => {
    render(<BlogForm post={existingPost} />);

    const visualEditor = screen.getByRole("textbox", { name: "Visual blog editor" });

    expect(visualEditor).toHaveTextContent("Existing section");
    expect(visualEditor.querySelector("h2")).not.toBeNull();
  });

  test("aligns only the selected image and keeps its position when reopening the post", () => {
    const post = {
      ...existingPost,
      body: 'Intro.\n\n![Roadmap \\[2026\\]](https://example.com/roadmap\\(draft\\).png "Draft roadmap")\n\n![Chart](https://example.com/chart.png "Quarter \\"one\\"")',
    };
    const { container, unmount } = render(<BlogForm post={post} />);
    const visualEditor = screen.getByRole("textbox", { name: "Visual blog editor" });
    fireEvent.click(within(visualEditor).getByRole("img", { name: "Roadmap [2026]" }));

    for (const [name, alignment] of [["Center image", "center"], ["Align image left", "left"], ["Align image right", "right"]]) {
      const button = screen.getByRole("button", { name });
      fireEvent.click(button);
      expect(button).toHaveAttribute("aria-pressed", "true");
      expect(within(visualEditor).getByRole("img", { name: "Roadmap [2026]" })).toHaveAttribute("data-blog-image-align", alignment);
    }

    const body = container.querySelector<HTMLTextAreaElement>('textarea[name="body"]')!.value;
    expect(body).toContain('roadmap\\(draft\\).png "lumivale-align:right Draft roadmap"');
    expect(body).toContain('![Chart](https://example.com/chart.png "Quarter \\"one\\"")');
    unmount();

    render(<BlogForm post={{ ...post, body }} />);
    for (const surface of [screen.getByRole("textbox", { name: "Visual blog editor" }), screen.getByRole("region", { name: "Blog preview" })]) {
      const image = within(surface).getByRole("img", { name: "Roadmap [2026]" });
      expect(image).toHaveAttribute("data-blog-image-align", "right");
      expect(image).toHaveAttribute("src", "https://example.com/roadmap(draft).png");
      expect(image).toHaveAttribute("title", "Draft roadmap");
      const chart = within(surface).getByRole("img", { name: "Chart" });
      expect(chart).not.toHaveAttribute("data-blog-image-align");
      expect(chart).toHaveAttribute("title", 'Quarter "one"');
    }
  });

  test("heading buttons create matching blocks in an empty visual editor", () => {
    render(<BlogForm />);

    const visualEditor = screen.getByRole("textbox", { name: "Visual blog editor" });

    fireEvent.click(screen.getByRole("button", { name: "Heading 1" }));
    expect(visualEditor.querySelector("h1")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Heading 2" }));
    expect(visualEditor.querySelector("h2")).not.toBeNull();
    expect(visualEditor.querySelector("h1")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Heading 3" }));
    expect(visualEditor.querySelector("h3")).not.toBeNull();
    expect(visualEditor.querySelector("h2")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Paragraph" }));
    expect(visualEditor.querySelector("p")).not.toBeNull();
    expect(visualEditor.querySelector("h3")).toBeNull();
  });

  test("list buttons convert the current block into visible list markup", () => {
    const { container } = render(<BlogForm />);

    fireEvent.click(screen.getByRole("button", { name: "HTML" }));
    fireEvent.change(screen.getByRole("textbox", { name: "HTML editor" }), {
      target: { value: "<p>List item</p>" },
    });
    fireEvent.click(screen.getByRole("button", { name: "HTML" }));

    const visualEditor = screen.getByRole("textbox", { name: "Visual blog editor" });

    fireEvent.click(screen.getByRole("button", { name: "Bulleted list" }));
    expect(visualEditor.querySelector("ul > li")).toHaveTextContent("List item");
    expect(container.querySelector('textarea[name="body"]')).toHaveValue("- List item");
    expect(
      within(screen.getByRole("region", { name: "Blog preview" })).getByText("List item"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Numbered list" }));
    expect(visualEditor.querySelector("ol > li")).toHaveTextContent("List item");
    expect(visualEditor.querySelector("ul")).toBeNull();
    expect(container.querySelector('textarea[name="body"]')).toHaveValue("1. List item");
  });

  test("preview uses explicit rich content styling for formatted body HTML", async () => {
    const { container } = render(<BlogForm />);

    fireEvent.click(screen.getByRole("button", { name: "HTML" }));
    fireEvent.change(screen.getByRole("textbox", { name: "HTML editor" }), {
      target: {
        value:
          "<h1>Preview heading</h1><ul><li><p>Preview bullet</p></li></ul><blockquote><p>Preview quote</p></blockquote>",
      },
    });

    const previewContent = container.querySelector(".lumivale-blog-preview-content");

    expect(previewContent).not.toBeNull();
    await waitFor(() => {
      expect(previewContent?.querySelector("h1")).toHaveTextContent("Preview heading");
      expect(previewContent?.querySelector("ul > li")).toHaveTextContent("Preview bullet");
      expect(previewContent?.querySelector("blockquote")).toHaveTextContent("Preview quote");
    });
  });

  test("publish controls stay sticky and use the active Lumivale theme", () => {
    render(<BlogForm />);

    const controls = screen.getByRole("complementary", {
      name: "Publishing and media controls",
    });
    const submit = screen.getByRole("button", { name: "Create Blog Post" });

    expect(controls).toHaveClass("lg:sticky", "lg:top-28");
    expect(submit.className).toContain("var(--lumivale-accent)");
  });
});

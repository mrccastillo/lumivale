import { getPublishedReelsForSite } from "@/lib/reels";
vi.mock("@/lib/reels", () => ({ getPublishedReelsForSite: vi.fn(async () => []) }));
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import Home from "@/app/page";
import { defaultSiteContent } from "@/lib/site-content-defaults";
import { getSiteContentForSite } from "@/lib/site-content";

// Scroll pinning is verified in the browser; keep this content suite independent
// of GSAP's asynchronous browser setup and jsdom teardown timing.
vi.mock("@/components/hero-scroll-pin", () => ({
  HeroScrollPin: ({ children }: { children: ReactNode }) => <div data-hero-scroll-pin>{children}</div>,
}));

vi.mock("@/lib/site-content", () => ({
  getSiteContentForSite: vi.fn(async () => (await import("@/lib/site-content-defaults")).defaultSiteContent),
}));
import { getAllCaseStudies, getPublishedCaseStudiesForSite } from "@/lib/case-studies";
vi.mock("@/lib/case-studies", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/case-studies")>();
  return { ...original, getPublishedCaseStudiesForSite: vi.fn(async () => original.defaultCaseStudies) };
});
import { getMongoDb } from "@/lib/mongodb";
import { getPublishedFaqs } from "@/lib/faqs";
import { getHeroClients } from "@/lib/hero-clients";
import { getAllServices } from "@/lib/services";
import { CALENDLY_URL } from "@/lib/site-config";
import { getPublishedTestimonials } from "@/lib/testimonials";

vi.mock("@/lib/mongodb", () => ({
  getMongoDb: vi.fn().mockResolvedValue("test-db"),
}));

vi.mock("@/lib/testimonials", () => ({
  getPublishedTestimonials: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/faqs", () => ({
  getPublishedFaqs: vi.fn().mockResolvedValue([]),
  defaultFaqs: [
    {
      question: "Is this only for startups?",
      answer:
        "No. Lumivale is built for early teams, founders, and lean brands that need practical growth execution without agency overhead.",
      sortOrder: 1,
      status: "published",
    },
    {
      question: "Do you handle the growth channels?",
      answer:
        "Yes. Lumivale supports targeted comments, UGC content, creator collaborations, LinkedIn outreach, and B2B email campaigns.",
      sortOrder: 2,
      status: "published",
    },
    {
      question: "How does pricing work?",
      answer:
        "Packages are flat-rate so you know exactly what you are paying for before the work starts.",
      sortOrder: 3,
      status: "published",
    },
    {
      question: "How soon can Lumivale start?",
      answer:
        "Most projects can begin after a short discovery call, once the channel focus, package, and first priorities are clear.",
      sortOrder: 4,
      status: "published",
    },
    {
      question: "Can we choose only one channel?",
      answer:
        "Yes. You can start with one focused growth channel, then add more support once the activity and results are easier to repeat.",
      sortOrder: 5,
      status: "published",
    },
  ],
}));

vi.mock("@/lib/hero-clients", () => ({
  getHeroClients: vi.fn().mockResolvedValue([]),
  defaultHeroClients: [
    { clientName: "Reddit", logoUrl: "" },
    { clientName: "Quora", logoUrl: "" },
    { clientName: "X", logoUrl: "" },
    { clientName: "TikTok", logoUrl: "" },
    { clientName: "LinkedIn", logoUrl: "" },
  ],
}));

beforeEach(() => {
  // jsdom has no matchMedia; render the existing motion components in their
  // reduced-motion state while this suite checks content and interactions.
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-reduced-motion: reduce"),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  }));
});

afterEach(() => vi.unstubAllGlobals());

describe("home page", () => {
  test("omits the marquee when all managed client logos are hidden", async () => {
    vi.mocked(getHeroClients).mockResolvedValueOnce([{
      id: "hidden-client",
      clientName: "Private company",
      logoUrl: "/private-logo.png",
      showInHero: false,
      sortOrder: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    }]);

    render(await Home());
    expect(screen.queryByTestId("platform-row")).not.toBeInTheDocument();
  });

  test("preserves every results slot and section description", async () => {
    const { container } = render(await Home());
    const results = container.querySelector("#proof")!;
    for (const index of [1, 2, 3, 4] as const) {
      expect(results).toHaveTextContent(defaultSiteContent[`resultsMetric${index}Value`]);
      expect(results).toHaveTextContent(defaultSiteContent[`resultsMetric${index}Label`]);
    }
    expect(container.querySelector("#case-studies")).toHaveTextContent("Explore our success stories across awareness, content, and outbound strategies with real client outcomes backed by consistent and measurable growth.");
    expect(container.querySelector("#services")).toHaveTextContent("Stop the guesswork and choose from one of our proven channels to unlock targeted growth that turns attention into revenue.");
    expect(container.querySelector("#faqs")).toHaveTextContent("Everything you need to know about Lumivale and how we help grow your customer channels.");
  });
  test("uses published records and omits the section when none are published", async () => {
    vi.mocked(getPublishedCaseStudiesForSite).mockResolvedValueOnce([{ ...getAllCaseStudies()[0], title: "Admin story", slug: "admin-story" }]);
    const { container, unmount } = render(await Home());
    expect(screen.getByRole("link", { name: "Read the full story: Admin story" })).toHaveAttribute("href", "/case-studies/admin-story");
    expect(container.querySelectorAll("#case-studies article")).toHaveLength(1);
    unmount();
    vi.mocked(getPublishedCaseStudiesForSite).mockResolvedValueOnce([]);
    const empty = render(await Home());
    expect(empty.container.querySelector("#case-studies")).toBeNull();
  });
  test("renders editable results in place of the old principles", async () => {
    vi.mocked(getSiteContentForSite).mockResolvedValueOnce({
      ...defaultSiteContent, resultsEyebrow: "Our impact", resultsHeading: "Results from our work",
      resultsMetric1Value: "250K+", resultsMetric1Label: "People reached",
    });
    const { container } = render(await Home());
    const section = container.querySelector("#proof")!;
    expect(section).toHaveTextContent("Our impact");
    expect(section).toHaveTextContent("Results from our work");
    expect(section).toHaveTextContent("250K+");
    expect(section).toHaveTextContent("People reached");
    expect(section.querySelectorAll("article")).toHaveLength(4);
    expect(section).not.toHaveTextContent("We keep it Simple.");
  });
  test("renders saved hero copy and destination", async () => {
    vi.mocked(getSiteContentForSite).mockResolvedValueOnce({
      ...defaultSiteContent, heroHeading: "Build your next chapter", heroHighlight: "with us",
      heroDescription: "Custom description.", heroPrompt: "Let us help", heroButtonText: "Start here",
      heroButtonUrl: "https://example.com/start",
    });
    render(await Home());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Build your next chapter with us");
    expect(screen.getByText("Custom description.")).toBeInTheDocument();
    expect(screen.getByText("Let us help")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start here" })).toHaveAttribute("href", "https://example.com/start");
  });

  test("renders the landing sections in order", async () => {
    const { container } = render(await Home());

    const sections = Array.from(container.querySelectorAll("section"));

    expect(sections.map((section) => section.getAttribute("id"))).toEqual([
      "hero",
      "proof",
      "case-studies",
      "services",
      "testimonials",
      "faqs",
      "conversion",
    ]);
  });

  test("uses tighter mobile section spacing", async () => {
    const { container } = render(await Home());

    expect(container.querySelector("#hero")).toHaveClass(
      "px-4",
      "pb-6",
      "pt-[72px]",
      "sm:px-6",
      "sm:pb-8",
      "sm:pt-20",
    );
    expect(container.querySelector("#hero")?.closest("[data-homepage-concept]")).toBeNull();
    for (const id of ["proof", "case-studies", "services", "testimonials", "faqs", "conversion"]) {
      expect(container.querySelector(`#${id}`)?.closest("[data-homepage-concept]")).not.toBeNull();
    }
  });

  test("renders Lumivale growth copy and a seeded case study link", async () => {
    const { container } = render(await Home());

    const heroHeading = screen.getByRole("heading", {
      level: 1,
      name: /Light up your growth with simple execution systems/i,
    });
    expect(heroHeading).toBeInTheDocument();
    expect(heroHeading).toHaveClass("text-[length:var(--text-heading)]", "leading-[var(--heading-leading)]");
    expect(heroHeading).not.toHaveClass("text-3xl", "text-4xl", "sm:text-5xl", "lg:text-6xl");
    expect(
      screen.getByText(
        "Lumivale helps early-stage teams find the channels that actually bring customers, then turns those channels into clear, repeatable growth actions.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: defaultSiteContent.resultsHeading })).toBeInTheDocument();
    expect(screen.getByText(defaultSiteContent.resultsMetric1Label)).toBeInTheDocument();
    expect(screen.getByText(defaultSiteContent.resultsMetric2Label)).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("link", { name: "Book a call" })
        .some(
          (link) =>
            link.getAttribute("href") === CALENDLY_URL,
        ),
    ).toBe(true);

    const hero = container.querySelector("#hero");
    const heroCta = hero?.querySelector("[data-testid='hero-cta-card']");
    const platformRow = hero?.querySelector("[data-testid='platform-row']");

    expect(heroCta).toHaveClass(
      "max-w-[22rem]",
      "flex-row",
      "gap-2",
      "p-1.5",
      "sm:max-w-xl",
      "sm:gap-3",
      "sm:p-2",
    );
    expect(heroCta).not.toHaveClass("flex-col");
    expect(platformRow).toHaveClass(
      "w-[calc(100%+2rem)]",
      "-translate-x-4",
      "overflow-hidden",
      "lumivale-marquee-fade",
    );
    expect(platformRow).not.toHaveClass("flex-wrap", "gap-y-4", "text-base");

    const [featuredStudy] = getAllCaseStudies();
    expect(
      screen.getByRole("link", {
        name: `Read the full story: ${featuredStudy.title}`,
      }),
    ).toHaveAttribute("href", `/case-studies/${featuredStudy.slug}`);
  });

  test("renders the hero platform labels as an infinite marquee", async () => {
    const { container } = render(await Home());
    const hero = container.querySelector("#hero");
    const platformRow = hero?.querySelector("[data-testid='platform-row']");
    const marqueeTrack = hero?.querySelector("[data-testid='platform-track']");
    const sequences = hero?.querySelectorAll("[data-testid='platform-sequence']");
    const [primarySequence, ...duplicateSequences] = Array.from(sequences ?? []);

    expect(platformRow).toHaveClass("overflow-hidden");
    expect(marqueeTrack).toHaveClass("lumivale-marquee-track");
    expect(sequences).toHaveLength(2);
    expect(primarySequence).not.toHaveClass("min-w-full");
    const primaryLabels = Array.from(
      primarySequence?.querySelectorAll("[data-testid='platform-item']") ?? [],
    )
      .slice(0, 5)
      .map((item) => item.textContent);
    expect(primaryLabels).toEqual(["Reddit", "Quora", "X", "TikTok", "LinkedIn"]);
    expect(duplicateSequences.every((sequence) => sequence.getAttribute("aria-hidden") === "true")).toBe(true);
  });

  test("renders managed hero client logos from MongoDB", async () => {
    vi.mocked(getHeroClients).mockResolvedValueOnce([
      {
        id: "hero-client-1",
        clientName: "Northstar",
        logoUrl: "https://example.com/northstar.svg",
        sortOrder: 1,
        createdAt: new Date("2026-05-03T08:00:00.000Z"),
        updatedAt: new Date("2026-05-03T08:00:00.000Z"),
      },
      {
        id: "hero-client-2",
        clientName: "Signal Labs",
        logoUrl: "https://example.com/signal.svg",
        sortOrder: 2,
        createdAt: new Date("2026-05-03T08:01:00.000Z"),
        updatedAt: new Date("2026-05-03T08:01:00.000Z"),
      },
    ]);

    render(await Home());

    const northstarLogo = screen.getAllByAltText("Northstar logo")[0];
    const signalLogo = screen.getAllByAltText("Signal Labs logo")[0];

    expect(northstarLogo).toHaveAttribute(
      "src",
      "https://example.com/northstar.svg",
    );
    expect(signalLogo).toHaveAttribute(
      "src",
      "https://example.com/signal.svg",
    );
    expect(northstarLogo).not.toHaveClass("grayscale");
    expect(signalLogo).not.toHaveClass("grayscale");
  });

  test("renders homepage sections inside motion wrappers", async () => {
    const { container } = render(await Home());

    expect(container.querySelector("[data-testid='hero-parallax']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='proof-reveal']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='services-group']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='case-studies-group']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='testimonials-reveal']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='testimonials-spotlight']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='faqs-reveal']")).toBeInTheDocument();
    expect(container.querySelector("[data-testid='conversion-reveal']")).toBeInTheDocument();
  });

  test("does not render the old website studio positioning", async () => {
    const { container } = render(await Home());

    expect(container).not.toHaveTextContent(/premium website/i);
    expect(container).not.toHaveTextContent(/SaaS-grade/i);
    expect(container).not.toHaveTextContent(/booked calls/i);
    expect(container).not.toHaveTextContent(/website strategy/i);
  });

  test("does not render extra proof card captions", async () => {
    const { container } = render(await Home());

    expect(container).not.toHaveTextContent(/Growth principle/i);
  });

  test("renders service summaries without bullet highlights or full detail copy", async () => {
    const { container } = render(await Home());
    const serviceSection = container.querySelector("#services");

    if (!serviceSection) {
      throw new Error("Expected services section to render");
    }

    const serviceQueries = within(serviceSection as HTMLElement);

    expect(
      serviceQueries.getByRole("heading", { level: 2, name: "How We Can Help" }),
    ).toBeInTheDocument();
    expect(serviceSection).toHaveTextContent(
      "Stop the guesswork and choose from one of our proven channels to unlock targeted growth that turns attention into revenue.",
    );

    for (const service of getAllServices()) {
      expect(
        serviceQueries.getByRole("link", { name: service.title }),
      ).toHaveAttribute("href", `/services/${service.slug}`);

      expect(serviceQueries.getByLabelText(`${service.title} icon`)).toBeInTheDocument();
      expect(serviceQueries.getByText(service.summary)).toBeInTheDocument();
      expect(
        serviceQueries.getByRole("link", { name: `Learn more: ${service.title}` }),
      ).toHaveAttribute("href", `/services/${service.slug}`);

      for (const highlight of service.highlights) {
        expect(serviceQueries.queryByText(highlight)).not.toBeInTheDocument();
      }

      expect(serviceQueries.queryByText(service.description)).not.toBeInTheDocument();
    }

    expect(serviceSection.querySelector("ul")).not.toBeInTheDocument();
    expect(serviceSection.querySelectorAll("article")).toHaveLength(5);
  });

  test("renders case studies in measured impact card layout", async () => {
    const { container } = render(await Home());
    const caseStudySection = container.querySelector("#case-studies");

    expect(caseStudySection).toHaveTextContent("Measured Growth, Built with Lumivale");
    expect(caseStudySection).toHaveTextContent(
      "Explore our success stories across awareness, content, and outbound strategies with real client outcomes backed by consistent and measurable growth.",
    );
    expect(caseStudySection?.querySelectorAll("article")).toHaveLength(3);

    for (const study of getAllCaseStudies()) {
      expect(caseStudySection).toHaveTextContent(study.category);
      expect(caseStudySection).toHaveTextContent(study.clientName || study.title);
      for (const metric of study.metrics) {
        expect(caseStudySection).toHaveTextContent(metric.value);
        expect(caseStudySection).toHaveTextContent(metric.label);
      }
      expect(
        screen.getByRole("link", { name: `Read the full story: ${study.title}` }),
      ).toHaveAttribute("href", `/case-studies/${study.slug}`);
    }

    expect(
      within(caseStudySection as HTMLElement).queryByRole("link", {
        name: "Book a call",
      }),
    ).not.toBeInTheDocument();
  });

  test("renders published video testimonials alongside the text carousel", async () => {
    vi.mocked(getPublishedTestimonials).mockResolvedValueOnce([
      {
        id: "video-1",
        personName: "Jon Ramos",
        personTitle: "CEO, Signal Labs",
        quote: "The execution support helped us move faster.",
        sortOrder: 1,
        status: "published",
        type: "video",
        videoUrl: "https://res.cloudinary.com/demo/video/upload/video-1.mp4",
        createdAt: new Date("2026-05-03T08:00:00.000Z"),
        updatedAt: new Date("2026-05-03T08:00:00.000Z"),
      },
      {
        id: "video-2",
        personName: "Mina Park",
        personTitle: "Founder, Northstar",
        quote: "Their video execution helped our launch reach the right audience.",
        sortOrder: 2,
        status: "published",
        type: "video",
        videoUrl: "https://res.cloudinary.com/demo/video/upload/video-2.mp4",
        createdAt: new Date("2026-05-03T08:01:00.000Z"),
        updatedAt: new Date("2026-05-03T08:01:00.000Z"),
      },
      {
        id: "text-1",
        personName: "Maya Lee",
        personTitle: "Founder, Northstar",
        quote: "Lumivale made growth activity simpler to repeat.",
        sortOrder: 3,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:02:00.000Z"),
        updatedAt: new Date("2026-05-03T08:02:00.000Z"),
      },
      {
        id: "text-2",
        personName: "Evan Cole",
        personTitle: "Growth Lead, Signal Labs",
        quote: "The process stayed clear and practical from week one.",
        sortOrder: 4,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:03:00.000Z"),
        updatedAt: new Date("2026-05-03T08:03:00.000Z"),
      },
    ]);

    const { container } = render(await Home());
    const testimonialSection = container.querySelector("#testimonials");
    const textGrid = testimonialSection?.querySelector("[data-testid='testimonials-text-grid']");

    expect(testimonialSection).toHaveTextContent("Hear it from our clients");
    expect(textGrid).toHaveTextContent("Maya Lee");
    expect(textGrid).toHaveTextContent("Evan Cole");
    expect(textGrid).toHaveTextContent("Placeholder");
    expect(textGrid?.querySelectorAll("[data-testid='homepage-text-testimonial']")).toHaveLength(4);
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Previous testimonials" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Next testimonials" })).toHaveLength(2);
    expect(testimonialSection).toHaveTextContent("Jon Ramos");
    expect(testimonialSection).toHaveTextContent("Mina Park");
    const videos = testimonialSection?.querySelectorAll("video");
    expect(videos).toHaveLength(2);
    expect(videos?.[0]).toHaveAttribute("src", "https://res.cloudinary.com/demo/video/upload/video-1.mp4");
    expect(videos?.[1]).toHaveAttribute("src", "https://res.cloudinary.com/demo/video/upload/video-2.mp4");
    expect(container.querySelector("[data-testid='testimonials-video-grid']")).toBeInTheDocument();
    expect(testimonialSection).not.toHaveTextContent("Video placeholder");
  });

  test("renders published videos when there are no text testimonials", async () => {
    vi.mocked(getPublishedTestimonials).mockResolvedValueOnce([
      {
        id: "video-only",
        personName: "Video Client",
        personTitle: "Founder",
        quote: "A great result.",
        sortOrder: 1,
        status: "published",
        type: "video",
        videoUrl: "https://example.com/testimonial.mp4",
        createdAt: new Date("2026-05-03T08:00:00.000Z"),
        updatedAt: new Date("2026-05-03T08:00:00.000Z"),
      },
    ]);

    const { container } = render(await Home());
    const section = container.querySelector("#testimonials");

    expect(section).toHaveTextContent("Video Client");
    expect(section?.querySelectorAll("video")).toHaveLength(1);
    expect(section?.querySelector("video")).toHaveAttribute("src", "https://example.com/testimonial.mp4");
    expect(section).not.toHaveTextContent("placeholder");
    expect(section?.querySelector("[data-testid='testimonials-text-grid']")).not.toBeInTheDocument();
  });

  test("renders legacy video and text placeholders when no published testimonials are available", async () => {
    const { container } = render(await Home());
    const testimonialSection = container.querySelector("#testimonials");
    const videoGrid = testimonialSection?.querySelector("[data-testid='testimonials-video-grid']");
    const textGrid = testimonialSection?.querySelector("[data-testid='testimonials-text-grid']");

    expect(testimonialSection).toHaveTextContent("Hear it from our clients");
    expect(within(videoGrid as HTMLElement).getAllByText("Video placeholder")).toHaveLength(4);
    expect(within(textGrid as HTMLElement).getAllByText("Text placeholder")).toHaveLength(6);
    expect(videoGrid?.querySelectorAll("[data-testid='homepage-video-testimonial']")).toHaveLength(4);
    expect(textGrid?.querySelectorAll("[data-testid='homepage-text-testimonial']")).toHaveLength(6);
  });

  test("keeps the homepage available when MongoDB authentication fails", async () => {
    vi.mocked(getMongoDb).mockRejectedValueOnce(new Error("bad auth"));

    const { container } = render(await Home());
    const videoGrid = container.querySelector("[data-testid='testimonials-video-grid']");
    const textGrid = container.querySelector("[data-testid='testimonials-text-grid']");

    expect(container.querySelector("#testimonials")).toHaveTextContent("Hear it from our clients");
    expect(within(videoGrid as HTMLElement).getAllByText("Video placeholder")).toHaveLength(4);
    expect(within(textGrid as HTMLElement).getAllByText("Text placeholder")).toHaveLength(6);
  });

  test("paginates homepage text testimonials four per page with wraparound arrows", async () => {
    vi.mocked(getPublishedTestimonials).mockResolvedValueOnce([
      {
        id: "text-1",
        personName: "Maya Lee",
        personTitle: "Founder, Northstar",
        quote: "Lumivale made growth activity simpler to repeat.",
        sortOrder: 1,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:00:00.000Z"),
        updatedAt: new Date("2026-05-03T08:00:00.000Z"),
      },
      {
        id: "text-2",
        personName: "Evan Cole",
        personTitle: "Growth Lead, Signal Labs",
        quote: "The process stayed clear and practical from week one.",
        sortOrder: 2,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:01:00.000Z"),
        updatedAt: new Date("2026-05-03T08:01:00.000Z"),
      },
      {
        id: "text-3",
        personName: "Talia West",
        personTitle: "Founder, Arcrow",
        quote: "Execution got simpler fast.",
        sortOrder: 3,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:02:00.000Z"),
        updatedAt: new Date("2026-05-03T08:02:00.000Z"),
      },
      {
        id: "text-4",
        personName: "Noah Price",
        personTitle: "Growth, Halcyon",
        quote: "We had a clearer playbook in days.",
        sortOrder: 4,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:03:00.000Z"),
        updatedAt: new Date("2026-05-03T08:03:00.000Z"),
      },
      {
        id: "text-5",
        personName: "Iris Kent",
        personTitle: "CEO, Meridian",
        quote: "The channel focus finally felt obvious.",
        sortOrder: 5,
        status: "published",
        type: "text",
        videoUrl: "",
        createdAt: new Date("2026-05-03T08:04:00.000Z"),
        updatedAt: new Date("2026-05-03T08:04:00.000Z"),
      },
    ]);

    render(await Home());

    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.queryByTestId("testimonials-video-grid")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Previous testimonials" })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Next testimonials" })).toHaveLength(2);
    expect(screen.getByText("Maya Lee")).toBeInTheDocument();
    expect(screen.queryByText("Iris Kent")).not.toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "Next testimonials" })[0]);

    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("Iris Kent")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "Previous testimonials" })[0]);

    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Maya Lee")).toBeInTheDocument();
  });

  test("renders five collapsible FAQs", async () => {
    const { container } = render(await Home());
    const faqSection = container.querySelector("#faqs");

    if (!faqSection) {
      throw new Error("Expected FAQ section to render");
    }

    const faqItems = Array.from(faqSection.querySelectorAll("details"));
    const [firstFaq] = faqItems;

    expect(faqItems).toHaveLength(5);
    for (const faq of faqItems) expect(faq).toHaveAttribute("name", "homepage-faq");
    expect(faqSection.querySelectorAll("details[open]")).toHaveLength(1);
    expect(faqSection.querySelectorAll("summary")).toHaveLength(faqItems.length);
    expect(faqSection.querySelector("article")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "FAQ" })).toBeInTheDocument();
    expect(
      within(faqSection as HTMLElement).getByText(
        "Everything you need to know about Lumivale and how we help grow your customer channels.",
      ),
    ).toBeInTheDocument();
    expect(firstFaq).toHaveAttribute("open");
    expect(
      within(faqSection as HTMLElement).getByText("How soon can Lumivale start?"),
    ).toBeInTheDocument();
    expect(
      within(faqSection as HTMLElement).getByText("Can we choose only one channel?"),
    ).toBeInTheDocument();
  });

  test("renders published FAQs from MongoDB", async () => {
    vi.mocked(getPublishedFaqs).mockResolvedValueOnce([
      {
        id: "faq-1",
        question: "What does Lumivale actually handle?",
        answer: "Lumivale supports outreach, content, and awareness execution.",
        sortOrder: 1,
        status: "published",
        createdAt: new Date("2026-05-03T08:00:00.000Z"),
        updatedAt: new Date("2026-05-03T08:00:00.000Z"),
      },
      {
        id: "faq-2",
        question: "Can we start small?",
        answer: "Yes. Start with one focused channel and expand later.",
        sortOrder: 2,
        status: "published",
        createdAt: new Date("2026-05-03T08:01:00.000Z"),
        updatedAt: new Date("2026-05-03T08:01:00.000Z"),
      },
    ]);

    const { container } = render(await Home());
    const faqSection = container.querySelector("#faqs");

    expect(faqSection).toHaveTextContent("What does Lumivale actually handle?");
    expect(faqSection).toHaveTextContent(
      "Lumivale supports outreach, content, and awareness execution.",
    );
    expect(faqSection).toHaveTextContent("Can we start small?");
    expect(faqSection).not.toHaveTextContent("How soon can Lumivale start?");
  });

  test("limits published MongoDB FAQs to five visible items", async () => {
    vi.mocked(getPublishedFaqs).mockResolvedValueOnce(
      Array.from({ length: 6 }, (_, index) => ({
        id: `faq-${index + 1}`,
        question: `Published question ${index + 1}?`,
        answer: `Published answer ${index + 1}.`,
        sortOrder: index + 1,
        status: "published" as const,
        createdAt: new Date(`2026-05-03T08:0${index}:00.000Z`),
        updatedAt: new Date(`2026-05-03T08:0${index}:00.000Z`),
      })),
    );

    const { container } = render(await Home());
    const faqSection = container.querySelector("#faqs");

    expect(faqSection?.querySelectorAll("details")).toHaveLength(5);
    expect(faqSection).toHaveTextContent("Published question 5?");
    expect(faqSection).not.toHaveTextContent("Published question 6?");
  });
});


test("places published reels directly below Results and before case studies", async () => {
  vi.mocked(getPublishedReelsForSite).mockResolvedValueOnce([{ id: "test-reel", title: "Campaign clip", clientName: "Client", platform: "YouTube", url: "https://youtube.com/shorts/example", thumbnailUrl: "https://res.cloudinary.com/demo/reel.jpg", views: "10K", likes: "", comments: "", status: "published", sortOrder: 0 }]);
  const { container } = render(await Home());
  const gallery = screen.getByRole("region", { name: "Campaign reels" });
  const results = container.querySelector("#proof")!;
  expect(results).toContainElement(gallery);
  expect(results.querySelector("[data-scroll-landscape]")!.compareDocumentPosition(gallery) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(gallery.compareDocumentPosition(container.querySelector("#case-studies")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

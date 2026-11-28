import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://lumivale.net/" },
    { url: "https://lumivale.net/services/ugc-content-creation" },
    { url: "https://lumivale.net/case-studies/1-000-sign-ups" },
    { url: "https://lumivale.net/about" },
  ];
}

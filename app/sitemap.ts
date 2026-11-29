import type { MetadataRoute } from "next";
import { getPublishedCaseStudiesForSite } from "@/lib/case-studies";
import { getPublishedServicesForSite } from "@/lib/services";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [services, caseStudies] = await Promise.all([
    getPublishedServicesForSite(),
    getPublishedCaseStudiesForSite(),
  ]);

  const paths = [
    "/",
    "/about",
    ...services.map(({ slug }) => `/services/${slug}`),
    ...caseStudies.map(({ slug }) => `/case-studies/${slug}`),
  ];

  return paths.map((path) => ({ url: `https://lumivale.net${path}` }));
}

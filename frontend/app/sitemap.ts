import type { MetadataRoute } from "next";

const siteUrl = "https://learn.orion13.us";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/courses`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];
}

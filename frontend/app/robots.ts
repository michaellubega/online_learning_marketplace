import type { MetadataRoute } from "next";

const siteUrl = "https://learn.orion13.us";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin-dashboard/",
        "/dashboard/",
        "/classroom/",
        "/join/",
        "/login/",
        "/register/",
        "/profile/",
        "/subscription/",
        "/recordings/",
        "/lecturer/",
        "/mobile/",
        "/api/",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

import type { MetadataRoute } from "next";
import { getAllAreaSlugs } from "@/lib/area-page-factory";
import { getAllBlogSlugs } from "@/lib/blog-posts";
import { SITE_URL } from "@/lib/constants";

const routes = [
  "/book",
  "/shop",
  "/about",
  "/services",
  "/faq",
  "/testimonials",
  "/contact",
  "/join-our-team",
  "/privacy",
  "/terms",
  "/blog",
  "/gallery",
  "/locations",
  "/beard-studio",
  "/refer",
  ...getAllAreaSlugs().map((slug) => `/areas/${slug}`),
  ...getAllBlogSlugs().map((slug) => `/blog/${slug}`),
];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "/book" ? "hourly" : "monthly",
    priority: route === "/book" ? 1 : 0.7,
  }));
}

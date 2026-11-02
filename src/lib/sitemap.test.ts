import { describe, expect, it } from "vitest";
import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { sitemapStaticPaths, sitemapXML } from "./sitemap";

describe("public sitemap scope", () => {
  it("includes the entry page but excludes authenticated routes and the sitemap itself", () => {
    const root = createRootRoute({ staticData: { sitemap: false } });
    const entry = createRoute({ getParentRoute: () => root, path: "/", staticData: { sitemap: true } });
    const privatePage = createRoute({ getParentRoute: () => root, path: "/account", staticData: { sitemap: false } });
    const sitemap = createRoute({ getParentRoute: () => root, path: "/sitemap.xml", staticData: { sitemap: false } });
    const router = createRouter({ routeTree: root.addChildren([entry, privatePage, sitemap]) });
    expect(sitemapStaticPaths(router)).toEqual(["/"]);
    expect(sitemapXML("https://orbit-and-order-market.lovable.app", [{ path: "/" }])).toContain("<loc>https://orbit-and-order-market.lovable.app/</loc>");
  });
});
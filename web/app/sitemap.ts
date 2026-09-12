import type { MetadataRoute } from "next";
import { getData } from "@/lib/data";
import { SITE } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { banks, collected } = await getData();
  return [
    ...["", "/savings", "/loans", "/banks"].map((path) => ({ url: `${SITE.url}${path}`, lastModified: collected })),
    { url: `${SITE.url}/about` },
    ...banks.map((bank) => ({ url: `${SITE.url}/bank/${bank.code}`, lastModified: bank.collected ?? undefined })),
  ];
}

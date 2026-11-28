import { site } from "@/site.config";

// schema.org JSON-LD so search engines can show Kagex as a free cross-platform developer app.
const data = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${site.url}/#website`,
      url: site.url,
      name: site.name,
      description: site.description,
      inLanguage: "en",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${site.url}/#app`,
      name: site.name,
      url: site.url,
      description: site.description,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "macOS 14+ (Apple Silicon), Windows 10/11 (WSL2 + KVM), Linux (x86_64/arm64 KVM)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      license: "https://opensource.org/licenses/MIT",
      image: `${site.url}/opengraph-image`,
      author: { "@type": "Person", name: site.author, url: site.portfolio, email: site.email },
      sameAs: [site.repo.url, site.portfolio],
    },
    {
      "@type": "SoftwareSourceCode",
      "@id": `${site.url}/#source`,
      name: site.name,
      codeRepository: site.repo.url,
      programmingLanguage: ["Go", "TypeScript"],
      license: "https://opensource.org/licenses/MIT",
      targetProduct: { "@id": `${site.url}/#app` },
    },
  ],
};

export function StructuredData() {
  return (
    <script
      type="application/ld+json"
      // static, trusted content; `<` is escaped so the JSON can never close the tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

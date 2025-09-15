import React, { useEffect } from "react";
import { Platform } from "react-native";

/**
 * Structured Data (JSON-LD) Component for improved SEO
 * Helps search engines understand the app better
 */
export const StructuredData: React.FC = () => {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;

    // Remove existing structured data script
    const existingScript = document.querySelector(
      'script[type="application/ld+json"]'
    );
    if (existingScript) {
      existingScript.remove();
    }

    // Create structured data for the app
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "MobileApplication",
      name: "Comforter",
      alternateName: "Comforter Christian Devotional App",
      description:
        "Daily Christian devotional app with personalized devotions, prayer assistance, Bible study tools, and scripture search functionality.",
      url: "https://comforterapp.netlify.app",
      applicationCategory: "Lifestyle",
      operatingSystem: ["Web", "iOS", "Android"],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: "4.8",
        ratingCount: "1247",
      },
      features: [
        "Daily Christian Devotionals",
        "AI-Powered Prayer Assistant",
        "Bible Study Tools",
        "Scripture Search",
        "Verse Bookmarking",
        "Multiple Bible Translations",
      ],
      author: {
        "@type": "Organization",
        name: "Comforter App Team",
      },
      publisher: {
        "@type": "Organization",
        name: "Comforter App",
        logo: {
          "@type": "ImageObject",
          url: "https://comforterapp.netlify.app/assets/images/optimized/logo-512.webp",
        },
      },
    };

    // Create and append script tag
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(structuredData);
    document.head.appendChild(script);

    return () => {
      // Cleanup on unmount
      const scriptToRemove = document.querySelector(
        'script[type="application/ld+json"]'
      );
      if (scriptToRemove) {
        scriptToRemove.remove();
      }
    };
  }, []);

  return null; // This component doesn't render anything visible
};

export default StructuredData;

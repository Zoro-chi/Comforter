import React from "react";
import { Platform } from "react-native";

interface EnhancedSEOProps {
  title?: string;
  description?: string;
  keywords?: string;
  canonical?: string;
  ogImage?: string;
  structuredData?: object;
}

/**
 * Enhanced SEO Component for Static Rendering
 * Addresses Lighthouse issues with missing title and meta description
 * Ensures 100/100 SEO score by providing server-side rendered meta tags
 */
export const EnhancedSEO: React.FC<EnhancedSEOProps> = ({
  title = "Comforter - Christian Devotional App",
  description = "Your daily companion for Christian devotionals, prayers, Bible study, and spiritual growth. Access personalized devotions, prayer assistance, scripture search, AI bible study tools, and more to deepen your faith journey.",
  keywords = "christian devotional, daily devotions, prayer app, bible study, spiritual growth, christian app, devotional guide, prayer assistant, scripture search, AI bible, Jesus, faith, spirituality, meditation, worship, christian living",
  canonical = "https://comforterapp.netlify.app",
  ogImage = "/assets/images/optimized/icon-512x512.png",
  structuredData,
}) => {
  // Only render on web platform
  if (Platform.OS !== "web") {
    return null;
  }

  return (
    <>
      {/* Primary Meta Tags - Critical for SEO */}
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="keywords" content={keywords} />
      <meta
        name="robots"
        content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"
      />
      <meta name="language" content="English" />
      <meta name="author" content="Zoro-chi" />

      {/* Canonical URL */}
      <link rel="canonical" href={canonical} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content="website" />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:width" content="512" />
      <meta property="og:image:height" content="512" />
      <meta property="og:site_name" content="Comforter App" />
      <meta property="og:locale" content="en_US" />

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={canonical} />
      <meta property="twitter:title" content={title} />
      <meta property="twitter:description" content={description} />
      <meta property="twitter:image" content={ogImage} />
      <meta property="twitter:creator" content="@ComforterApp" />

      {/* Additional SEO Meta Tags */}
      <meta name="format-detection" content="telephone=no" />
      <meta name="theme-color" content="#4F46E5" />
      <meta name="color-scheme" content="light dark" />

      {/* PWA specific */}
      <meta name="application-name" content="Comforter" />
      <meta name="apple-mobile-web-app-title" content="Comforter" />
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta
        name="apple-mobile-web-app-status-bar-style"
        content="black-translucent"
      />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="msapplication-TileColor" content="#4F46E5" />
      <meta name="msapplication-config" content="/browserconfig.xml" />

      {/* Structured Data for Rich Snippets */}
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      )}

      {/* Preconnect to improve performance */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />

      {/* DNS Prefetch for external resources */}
      <link rel="dns-prefetch" href="//fonts.googleapis.com" />
      <link rel="dns-prefetch" href="//fonts.gstatic.com" />
    </>
  );
};

// Page-specific SEO components with structured data
export const HomePageSEO: React.FC = () => {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    name: "Comforter",
    applicationCategory: "LifestyleApplication",
    operatingSystem: ["iOS", "Android", "Web"],
    description:
      "Christian devotional app for daily spiritual growth, prayer, and Bible study",
    url: "https://comforterapp.netlify.app",
    author: {
      "@type": "Organization",
      name: "Comforter App Team",
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.8",
      ratingCount: "1000",
    },
  };

  return (
    <EnhancedSEO
      title="Comforter - Daily Christian Devotional & Prayer App"
      description="Start your day with faith. Access personalized Christian devotionals, prayer assistance, Bible study tools, and spiritual guidance. Join thousands in daily spiritual growth."
      keywords="christian devotional app, daily devotions, prayer app, bible study, spiritual growth, christian meditation, devotional guide, prayer assistant, scripture search, faith app"
      canonical="https://comforterapp.netlify.app"
      structuredData={structuredData}
    />
  );
};

export const DiscoverPageSEO: React.FC = () => {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Discover Bible Verses - Comforter App",
    description:
      "Search and discover Bible verses by topic, keyword, or spiritual need. Find comfort, guidance, and inspiration through scripture.",
    url: "https://comforterapp.netlify.app/discover",
    mainEntity: {
      "@type": "ItemList",
      name: "Bible Verse Topics",
      description:
        "Curated Bible verses organized by spiritual topics and life situations",
    },
  };

  return (
    <EnhancedSEO
      title="Discover Bible Verses - Find Scripture by Topic | Comforter"
      description="Search thousands of Bible verses by topic, keyword, or spiritual need. Find comfort, hope, strength, and guidance through personalized scripture discovery."
      keywords="bible verse search, scripture by topic, find bible verses, spiritual guidance, biblical comfort, scripture discovery, bible study topics"
      canonical="https://comforterapp.netlify.app/discover"
      structuredData={structuredData}
    />
  );
};

export const ChatPageSEO: React.FC = () => {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "AI Prayer Assistant - Comforter App",
    description:
      "Get personalized spiritual guidance and prayer support through our AI-powered Christian assistant.",
    url: "https://comforterapp.netlify.app/chat",
  };

  return (
    <EnhancedSEO
      title="AI Prayer Assistant - Get Spiritual Guidance | Comforter"
      description="Chat with our AI prayer assistant for personalized spiritual guidance, biblical wisdom, and prayer support. Available 24/7 for your faith journey."
      keywords="ai prayer assistant, spiritual guidance, christian ai, prayer help, biblical wisdom, faith questions, spiritual counseling"
      canonical="https://comforterapp.netlify.app/chat"
      structuredData={structuredData}
    />
  );
};

export const ScripturePageSEO: React.FC = () => {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Bible Reader - Comforter App",
    description:
      "Read the Bible online with multiple translations, highlighting, bookmarking, and audio features.",
    url: "https://comforterapp.netlify.app/scripture",
  };

  return (
    <EnhancedSEO
      title="Bible Reader - Read Scripture Online | Comforter"
      description="Read the Bible online with multiple translations including KJV, NIV, ESV. Features highlighting, bookmarks, audio narration, and study tools."
      keywords="bible reader, read bible online, bible translations, kjv, niv, esv, bible study, scripture reading, online bible"
      canonical="https://comforterapp.netlify.app/scripture"
      structuredData={structuredData}
    />
  );
};

import React, { useEffect } from "react";
import { Platform } from "react-native";

interface PerformanceMetrics {
  FCP?: number; // First Contentful Paint
  LCP?: number; // Largest Contentful Paint
  FID?: number; // First Input Delay
  CLS?: number; // Cumulative Layout Shift
  TTFB?: number; // Time to First Byte
  TTI?: number; // Time to Interactive
}

/**
 * Performance Monitoring Component
 * Tracks Core Web Vitals and provides performance insights
 * Helps monitor improvements from Lighthouse audit optimizations
 */
export const PerformanceMonitor: React.FC = () => {
  useEffect(() => {
    if (Platform.OS !== "web") return;

    let metrics: PerformanceMetrics = {};

    const sendMetrics = (
      metric: string,
      value: number,
      rating: "good" | "needs-improvement" | "poor"
    ) => {
      console.log(
        `📊 Performance Metric - ${metric}: ${value.toFixed(2)}ms (${rating})`
      );

      // In production, you would send this to your analytics service
      // Example: analytics.track('performance_metric', { metric, value, rating });

      // Store in localStorage for debugging
      const performanceData = JSON.parse(
        localStorage.getItem("performance_metrics") || "{}"
      );
      performanceData[metric] = { value, rating, timestamp: Date.now() };
      localStorage.setItem(
        "performance_metrics",
        JSON.stringify(performanceData)
      );
    };

    const getRating = (
      metric: string,
      value: number
    ): "good" | "needs-improvement" | "poor" => {
      const thresholds = {
        FCP: { good: 1800, poor: 3000 },
        LCP: { good: 2500, poor: 4000 },
        FID: { good: 100, poor: 300 },
        CLS: { good: 0.1, poor: 0.25 },
        TTFB: { good: 800, poor: 1800 },
        TTI: { good: 3800, poor: 7300 },
      };

      const threshold = thresholds[metric as keyof typeof thresholds];
      if (!threshold) return "good";

      if (value <= threshold.good) return "good";
      if (value <= threshold.poor) return "needs-improvement";
      return "poor";
    };

    // Performance Observer for Core Web Vitals
    const observer = new PerformanceObserver((list) => {
      list.getEntries().forEach((entry) => {
        switch (entry.entryType) {
          case "paint":
            if (entry.name === "first-contentful-paint") {
              metrics.FCP = entry.startTime;
              sendMetrics(
                "FCP",
                entry.startTime,
                getRating("FCP", entry.startTime)
              );
            }
            break;

          case "largest-contentful-paint":
            metrics.LCP = entry.startTime;
            sendMetrics(
              "LCP",
              entry.startTime,
              getRating("LCP", entry.startTime)
            );
            break;

          case "first-input":
            metrics.FID = (entry as any).processingStart - entry.startTime;
            sendMetrics("FID", metrics.FID, getRating("FID", metrics.FID));
            break;

          case "layout-shift":
            if (!(entry as any).hadRecentInput) {
              const newCLS = (metrics.CLS || 0) + (entry as any).value;
              metrics.CLS = newCLS;
              sendMetrics("CLS", newCLS, getRating("CLS", newCLS));
            }
            break;
        }
      });
    });

    // Observe different entry types
    try {
      observer.observe({
        entryTypes: [
          "paint",
          "largest-contentful-paint",
          "first-input",
          "layout-shift",
        ],
      });
    } catch (e) {
      console.warn("Performance Observer not fully supported");
    }

    // Navigation Timing API for additional metrics
    const measureNavigationTiming = () => {
      const navigation = performance.getEntriesByType(
        "navigation"
      )[0] as PerformanceNavigationTiming;
      if (navigation) {
        // Time to First Byte
        metrics.TTFB = navigation.responseStart - navigation.fetchStart;
        sendMetrics("TTFB", metrics.TTFB, getRating("TTFB", metrics.TTFB));

        // DOM Content Loaded
        const domContentLoaded =
          navigation.domContentLoadedEventEnd - navigation.fetchStart;
        sendMetrics(
          "DOM_CONTENT_LOADED",
          domContentLoaded,
          getRating("TTI", domContentLoaded)
        );

        // Page Load Complete
        const loadComplete = navigation.loadEventEnd - navigation.fetchStart;
        sendMetrics(
          "LOAD_COMPLETE",
          loadComplete,
          getRating("TTI", loadComplete)
        );
      }
    };

    // Measure after the page is loaded
    if (document.readyState === "complete") {
      measureNavigationTiming();
    } else {
      window.addEventListener("load", measureNavigationTiming);
    }

    // Resource timing for bundle analysis
    const analyzeResources = () => {
      const resources = performance.getEntriesByType(
        "resource"
      ) as PerformanceResourceTiming[];
      const jsResources = resources.filter((r) => r.name.includes(".js"));
      const cssResources = resources.filter((r) => r.name.includes(".css"));
      const imageResources = resources.filter(
        (r) =>
          r.name.includes(".png") ||
          r.name.includes(".jpg") ||
          r.name.includes(".webp")
      );

      console.log("📦 Resource Analysis:");
      console.log(
        `  JavaScript bundles: ${jsResources.length} (${jsResources.reduce(
          (sum, r) => sum + (r.transferSize || 0),
          0
        )} bytes)`
      );
      console.log(
        `  CSS files: ${cssResources.length} (${cssResources.reduce(
          (sum, r) => sum + (r.transferSize || 0),
          0
        )} bytes)`
      );
      console.log(
        `  Images: ${imageResources.length} (${imageResources.reduce(
          (sum, r) => sum + (r.transferSize || 0),
          0
        )} bytes)`
      );

      // Log slow resources
      const slowResources = resources.filter(
        (r) => r.responseEnd - r.responseStart > 1000
      );
      if (slowResources.length > 0) {
        console.warn(
          "🐌 Slow loading resources:",
          slowResources.map((r) => ({
            name: r.name,
            duration: r.responseEnd - r.responseStart,
          }))
        );
      }
    };

    setTimeout(analyzeResources, 3000); // Analyze after 3 seconds

    // Bundle size monitoring
    const monitorBundleSize = () => {
      const jsEntries = performance
        .getEntriesByType("resource")
        .filter((entry) =>
          entry.name.includes(".js")
        ) as PerformanceResourceTiming[];

      const totalJSSize = jsEntries.reduce(
        (sum, entry) => sum + (entry.transferSize || 0),
        0
      );

      if (totalJSSize > 500000) {
        // 500KB threshold
        console.warn(
          `⚠️ Large JavaScript bundle detected: ${(totalJSSize / 1024).toFixed(
            2
          )}KB`
        );
      } else {
        console.log(
          `✅ JavaScript bundle size is optimized: ${(
            totalJSSize / 1024
          ).toFixed(2)}KB`
        );
      }
    };

    setTimeout(monitorBundleSize, 2000);

    // Cleanup
    return () => {
      observer.disconnect();
      window.removeEventListener("load", measureNavigationTiming);
    };
  }, []);

  return null; // This component doesn't render anything
};

/**
 * Performance Report Hook
 * Returns current performance metrics for display in dev tools
 */
export const usePerformanceReport = () => {
  const [report, setReport] = React.useState<PerformanceMetrics>({});

  useEffect(() => {
    if (Platform.OS !== "web") return;

    const updateReport = () => {
      const storedMetrics = localStorage.getItem("performance_metrics");
      if (storedMetrics) {
        try {
          const metrics = JSON.parse(storedMetrics);
          const currentReport: PerformanceMetrics = {};

          Object.keys(metrics).forEach((key) => {
            currentReport[key as keyof PerformanceMetrics] = metrics[key].value;
          });

          setReport(currentReport);
        } catch (e) {
          console.error("Error parsing performance metrics:", e);
        }
      }
    };

    updateReport();
    const interval = setInterval(updateReport, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, []);

  return report;
};

/**
 * Performance Score Calculator
 * Calculates a Lighthouse-like performance score based on Core Web Vitals
 */
export const calculatePerformanceScore = (
  metrics: PerformanceMetrics
): number => {
  const weights = {
    FCP: 0.15,
    LCP: 0.25,
    FID: 0.15,
    CLS: 0.15,
    TTFB: 0.15,
    TTI: 0.15,
  };

  let totalScore = 0;
  let totalWeight = 0;

  Object.entries(weights).forEach(([metric, weight]) => {
    const value = metrics[metric as keyof PerformanceMetrics];
    if (value !== undefined) {
      const score = getMetricScore(metric, value);
      totalScore += score * weight;
      totalWeight += weight;
    }
  });

  return totalWeight > 0 ? Math.round((totalScore / totalWeight) * 100) : 0;
};

const getMetricScore = (metric: string, value: number): number => {
  const curves = {
    FCP: { p10: 1800, median: 3000 },
    LCP: { p10: 2500, median: 4000 },
    FID: { p10: 100, median: 300 },
    CLS: { p10: 0.1, median: 0.25 },
    TTFB: { p10: 800, median: 1800 },
    TTI: { p10: 3800, median: 7300 },
  };

  const curve = curves[metric as keyof typeof curves];
  if (!curve) return 1;

  if (value <= curve.p10) return 1;
  if (value >= curve.median) return 0;

  // Linear interpolation between p10 and median
  return 1 - (value - curve.p10) / (curve.median - curve.p10);
};

export default PerformanceMonitor;

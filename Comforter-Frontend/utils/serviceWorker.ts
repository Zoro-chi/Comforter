// Service Worker Registration for Web Platform
// Addresses PWA requirements from Lighthouse audit

export interface ServiceWorkerConfig {
  onUpdate?: (registration: ServiceWorkerRegistration) => void;
  onSuccess?: (registration: ServiceWorkerRegistration) => void;
  onError?: (error: Error) => void;
}

const isLocalhost = () => {
  if (typeof window === "undefined") return false;

  return Boolean(
    window.location.hostname === "localhost" ||
      window.location.hostname === "[::1]" ||
      window.location.hostname.match(
        /^127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}$/
      )
  );
};

export function registerServiceWorker(config?: ServiceWorkerConfig) {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }

  const publicUrl = new URL(process.env.PUBLIC_URL || "", window.location.href);
  if (publicUrl.origin !== window.location.origin) {
    return;
  }

  window.addEventListener("load", () => {
    const swUrl = "/sw.js";

    if (isLocalhost()) {
      checkValidServiceWorker(swUrl, config);
      navigator.serviceWorker.ready.then(() => {
        console.log(
          "This web app is being served cache-first by a service " +
            "worker. To learn more, visit https://expo.dev/offline"
        );
      });
    } else {
      registerValidServiceWorker(swUrl, config);
    }
  });
}

function registerValidServiceWorker(
  swUrl: string,
  config?: ServiceWorkerConfig
) {
  navigator.serviceWorker
    .register(swUrl)
    .then((registration) => {
      console.log("✅ Service Worker registered successfully");

      registration.onupdatefound = () => {
        const installingWorker = registration.installing;
        if (installingWorker == null) {
          return;
        }

        installingWorker.onstatechange = () => {
          if (installingWorker.state === "installed") {
            if (navigator.serviceWorker.controller) {
              console.log(
                "New content is available and will be used when all " +
                  "tabs for this page are closed."
              );

              if (config && config.onUpdate) {
                config.onUpdate(registration);
              }
            } else {
              console.log("Content is cached for offline use.");

              if (config && config.onSuccess) {
                config.onSuccess(registration);
              }
            }
          }
        };
      };
    })
    .catch((error) => {
      console.error("Error during service worker registration:", error);
      if (config && config.onError) {
        config.onError(error);
      }
    });
}

function checkValidServiceWorker(swUrl: string, config?: ServiceWorkerConfig) {
  fetch(swUrl, {
    headers: { "Service-Worker": "script" },
  })
    .then((response) => {
      const contentType = response.headers.get("content-type");
      if (
        response.status === 404 ||
        (contentType != null && contentType.indexOf("javascript") === -1)
      ) {
        navigator.serviceWorker.ready.then((registration) => {
          registration.unregister().then(() => {
            window.location.reload();
          });
        });
      } else {
        registerValidServiceWorker(swUrl, config);
      }
    })
    .catch(() => {
      console.log(
        "No internet connection found. App is running in offline mode."
      );
    });
}

export function unregisterServiceWorker() {
  if (typeof window !== "undefined" && "serviceWorker" in navigator) {
    navigator.serviceWorker.ready
      .then((registration) => {
        registration.unregister();
      })
      .catch((error) => {
        console.error(error.message);
      });
  }
}

// PWA Install Prompt Handler
export function setupPWAInstall() {
  if (typeof window === "undefined") {
    return {
      showInstallPrompt: () =>
        console.log("PWA install not available on server-side"),
    };
  }

  let deferredPrompt: any;

  window.addEventListener("beforeinstallprompt", (e) => {
    console.log("PWA install prompt triggered");
    e.preventDefault();
    deferredPrompt = e;

    // Show custom install button/banner
    showInstallPromotion();
  });

  window.addEventListener("appinstalled", () => {
    console.log("PWA was installed");
    hideInstallPromotion();
    deferredPrompt = null;
  });

  return {
    showInstallPrompt: () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult: any) => {
          if (choiceResult.outcome === "accepted") {
            console.log("User accepted the PWA install prompt");
          } else {
            console.log("User dismissed the PWA install prompt");
          }
          deferredPrompt = null;
        });
      }
    },
  };
}

function showInstallPromotion() {
  // This would show your custom install UI
  console.log("Show PWA install promotion");
}

function hideInstallPromotion() {
  // This would hide your custom install UI
  console.log("Hide PWA install promotion");
}

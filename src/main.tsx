import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './components/ui/enhanced-styles.css'
import './styles/a11y.css'

// Clean up any previously registered dev service worker so mobile browsers do not stay stuck on stale cached HTML
if (import.meta.env.DEV && typeof window !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then(async (registrations) => {
      const devRegistrations = registrations.filter((registration) => {
        const scriptUrl =
          registration.active?.scriptURL ||
          registration.waiting?.scriptURL ||
          registration.installing?.scriptURL ||
          "";
        return scriptUrl.includes("dev-sw.js");
      });

      if (devRegistrations.length === 0) return;

      await Promise.all(devRegistrations.map((registration) => registration.unregister()));

      if ("caches" in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(
          cacheKeys
            .filter((key) => key.includes("workbox-precache"))
            .map((key) => caches.delete(key))
        );
      }

      const reloadFlag = "si-manager-dev-sw-cleared";
      let alreadyReloaded = false;
      try {
        alreadyReloaded = window.sessionStorage.getItem(reloadFlag) === "1";
        if (!alreadyReloaded) {
          window.sessionStorage.setItem(reloadFlag, "1");
        }
      } catch {
        alreadyReloaded = true;
      }

      if (!alreadyReloaded) {
        window.location.reload();
      }
    })
    .catch((err) => {
      console.warn("Unable to clean up dev service worker:", err);
    });
}

// Wrap in a try-catch to handle errors during initial render
try {
  const rootElement = document.getElementById("root");
  if (!rootElement) throw new Error("Root element not found");
  
  createRoot(rootElement).render(<App />);
} catch (error) {
  console.error("Failed to render application:", error);
  
  // Provide fallback UI in case of critical error
  const rootElement = document.getElementById("root");
  if (rootElement) {
    rootElement.innerHTML = `
      <div style="padding: 20px; text-align: center;">
        <h2>Unable to load application</h2>
        <p>Please try refreshing the page</p>
      </div>
    `;
  }
}

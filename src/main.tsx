import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { lang, tr } from './i18n';
import './index.css';

document.documentElement.lang = lang;
document.title = tr('GÉNESIS · Terraformar Marte', 'GÉNESIS · Terraform Mars');

// Installable app and offline play, only in the published build.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Without a service worker the game still works online.
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);

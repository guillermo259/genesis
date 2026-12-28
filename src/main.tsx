import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { lang, tr } from './i18n';
import './index.css';

document.documentElement.lang = lang;
document.title = tr('GÉNESIS · Terraformar Marte', 'GÉNESIS · Terraform Mars');

createRoot(document.getElementById('root')!).render(<App />);

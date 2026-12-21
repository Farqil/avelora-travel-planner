import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// self-hosted fonts: no request to google, works offline
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-serif-display/400.css';
import './index.css';
import App from './App';

// mounts the app into index.html's #root
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

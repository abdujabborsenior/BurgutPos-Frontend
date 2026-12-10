import '@fontsource-variable/inter';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { currentLang, htmlLang, loadDictionary } from './i18n';
import './index.css';

/**
 * The dictionary is loaded before the app is imported: labels and validation
 * messages defined at module level are then read in the chosen language.
 */
async function start() {
  document.documentElement.lang = htmlLang(currentLang());
  await loadDictionary();
  const { App } = await import('./app/App');
  createRoot(document.getElementById('root') as HTMLElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();

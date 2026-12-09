import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { initClarity, initGTM, initGoogleVerification } from './utils/analytics';
import { initDB } from './utils/db';
import { CMSProvider } from './context/CMSContext';

// Capture and persist validated referral code from URL parameter
try {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref');
  if (ref && /^[a-zA-Z0-9_-]{1,50}$/.test(ref.trim())) {
    localStorage.setItem('aerosky_ref', ref.trim());
  }
} catch (err) {
  console.error('[Referral] Failed to store query ref code:', err);
}

// Initialize growth scripts & local fallback store
initClarity();
initGTM();
initGoogleVerification();
initDB().catch(err => {
  console.error('[Database] Failed to initialize local store:', err);
});

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found');

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <CMSProvider>
        <App />
      </CMSProvider>
    </BrowserRouter>
  </React.StrictMode>
);


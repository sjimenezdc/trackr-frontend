import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { setApiBaseUrl } from '../api/client';
import '../styles/tokens.css';
import '../styles/base.css';
import { App } from './App';
import { startNativeShell } from './native';
import { routes } from './routes';
import { signInFlow } from './signIn';
import './language';
import './themeStore';

// Before anything asks the API. Unset on the website, which asks its own origin.
setApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
startNativeShell();

const root = document.getElementById('root');
if (!root) {
  throw new Error('index.html has no #root element');
}

createRoot(root).render(
  <StrictMode>
    <App router={createBrowserRouter(routes)} />
  </StrictMode>,
);

// Asks Trackr whether this browser has a session: the cookie keeps you signed in across reloads.
void signInFlow.start();

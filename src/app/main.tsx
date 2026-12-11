import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import '../styles/tokens.css';
import '../styles/base.css';
import { App } from './App';
import { routes } from './routes';
import { signInFlow } from './signIn';
import './language';
import './themeStore';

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

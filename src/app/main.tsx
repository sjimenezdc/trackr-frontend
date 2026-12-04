import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import '../styles/tokens.css';
import '../styles/base.css';
import { App } from './App';
import { routes } from './routes';
import { signInFlow } from './signIn';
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

// Signs in again without a click, if this browser signed in before (.context/sign-in.md, D1).
void signInFlow.resume();

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { Portal } from './portal/Portal';
import { publicRoute } from './pages/PublicPages';

const path = window.location.pathname;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {path.startsWith('/portal') ? <Portal /> : (publicRoute(path) ?? <App />)}
  </StrictMode>,
);

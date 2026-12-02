import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { registerDashboardWidgets } from './modules/dashboard/widgets/registerDashboardWidgets';
import './index.css';

registerDashboardWidgets();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

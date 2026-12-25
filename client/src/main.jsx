// main.jsx — React 19 entry point.
// createRoot replaces ReactDOM.render (removed in React 18+).
// Global styles imported here once — component styles use CSS Modules.

import { createRoot } from 'react-dom/client';
import '@/styles/global.scss';
import App from './App';

const container = document.getElementById('root');
createRoot(container).render(<App />);
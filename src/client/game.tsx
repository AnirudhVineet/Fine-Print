import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// P0 placeholder — UI agent replaces with the expanded shell.
const Game = () => <div style={{ padding: 'calc(var(--top-reserve) + 16px) 16px' }}>Fine Print — expanded</div>;

createRoot(document.getElementById('root')!).render(<StrictMode><Game /></StrictMode>);

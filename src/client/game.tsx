import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LazyMotion, domAnimation } from 'motion/react';
import { App } from './game/App';

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <LazyMotion features={domAnimation}>
        <App />
      </LazyMotion>
    </StrictMode>,
  );

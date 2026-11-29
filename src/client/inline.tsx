import './index.css';
import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// P0 placeholder — UI agent replaces with the 5 inline states.
const Inline = () => (
  <div style={{ height: '100%', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-mono)' }}>
    <button style={{ minHeight: 44, padding: '0 20px' }} onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
      ✒ Draft your law
    </button>
  </div>
);

createRoot(document.getElementById('root')!).render(<StrictMode><Inline /></StrictMode>);

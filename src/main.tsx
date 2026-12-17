import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// StrictMode is intentionally not used here: it would double-run the MediaPipe
// camera/model setup in development and can trigger a second permission prompt.
createRoot(document.getElementById('root')!).render(<App />);

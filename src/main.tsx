import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import { captureAttribution } from './lib/attribution'

// Capture UTM / click IDs from the real landing page before routing can change the URL
captureAttribution();
// CHECK BRIEF FIX - NO AUTO EXECUTION
import('./utils/checkBriefFix.ts');

createRoot(document.getElementById("root")!).render(<App />);

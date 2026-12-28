import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './style.css';
import { App } from './App.jsx';
import { keepUpdated } from './update.js';

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
if (import.meta.env.PROD) keepUpdated();

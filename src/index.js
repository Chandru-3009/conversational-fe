import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Diet AI now only runs in VAD (Voice Activity Detection) mode
document.title = 'AI - Voice Assistant';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
    <App />
);


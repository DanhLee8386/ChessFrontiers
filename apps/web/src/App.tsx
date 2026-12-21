import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar.js';
import { AiGamePage } from './pages/AiGamePage.js';
import { CodexPage } from './pages/CodexPage.js';
import { GamePage } from './pages/GamePage.js';
import { HistoryPage } from './pages/HistoryPage.js';
import { HomePage } from './pages/HomePage.js';
import { LoadoutPage } from './pages/LoadoutPage.js';
import { OnlinePage } from './pages/OnlinePage.js';
import { VersusPage } from './pages/VersusPage.js';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/loadout" element={<LoadoutPage />} />
            <Route path="/versus" element={<VersusPage />} />
            <Route path="/game" element={<GamePage />} />
            <Route path="/ai" element={<AiGamePage />} />
            <Route path="/online" element={<OnlinePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/codex" element={<CodexPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

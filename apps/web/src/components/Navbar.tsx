import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Bot, Globe, History, Swords, Volume2, VolumeX, Wifi } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useSessionStore } from '../stores/sessionStore.js';
import { KingAuraLogo } from './KingAuraLogo.js';

export function Navbar() {
  const { lang, setLang, soundEnabled, toggleSound } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const location = useLocation();

  const linkCls = (path: string) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
    }`;

  return (
    <header className="sticky top-0 z-30 h-14 shrink-0 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <KingAuraLogo size={34} />
          <span className="text-lg font-bold tracking-tight text-amber-200 group-hover:text-amber-100">
            {t.appTitle}
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <Link to="/online" className={linkCls('/online')}>
            <Wifi className="h-4 w-4" />
            <span className="hidden sm:inline">Online</span>
          </Link>
          <Link to="/ai" className={linkCls('/ai')}>
            <Bot className="h-4 w-4" />
            <span className="hidden sm:inline">AI</span>
          </Link>
          <Link to="/loadout" className={linkCls('/loadout')}>
            <Swords className="h-4 w-4" />
            <span className="hidden sm:inline">{t.navLoadout}</span>
          </Link>
          <Link to="/history" className={linkCls('/history')}>
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">{lang === 'vi' ? 'Lịch sử' : 'History'}</span>
          </Link>
          <Link to="/codex" className={linkCls('/codex')}>
            <BookOpen className="h-4 w-4" />
            <span className="hidden sm:inline">{t.navCodex}</span>
          </Link>

          <div className="mx-1 h-5 w-px bg-slate-800" />

          <button
            type="button"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-500/40 hover:text-amber-200"
            title="Switch Language"
          >
            <Globe className="h-3.5 w-3.5" />
            {lang.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:border-amber-500/40 hover:text-amber-200"
            aria-label="Toggle Sound"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>
        </nav>
      </div>
    </header>
  );
}

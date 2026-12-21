import { Link } from 'react-router-dom';
import { BookOpen, Bot, Clock, Shield, Sparkles, Swords, Wifi } from 'lucide-react';
import { RULESET_VERSION } from '@skillchess/engine';
import { KingAuraLogo } from '../components/KingAuraLogo.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useSessionStore } from '../stores/sessionStore.js';

export function HomePage() {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
      {/* Hero */}
      <section className="flex flex-col items-center text-center">
        <KingAuraLogo size={84} className="mb-4" />
        <h1 className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-5xl">
          {t.appTitle}
        </h1>
        <p className="mt-3 max-w-xl text-base text-slate-300 sm:text-lg">{t.subtitle}</p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          Ruleset v{RULESET_VERSION} • 18 Skills
        </span>
      </section>

      {/* Main Action Cards */}
      <section className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/loadout"
          className="group flex flex-col justify-between rounded-2xl border border-amber-500/40 bg-gradient-to-b from-amber-500/15 to-slate-900/90 p-6 transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-[0_0_30px_rgba(251,191,36,0.18)]"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Swords className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-white">{t.playLocal}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{t.playLocalDesc}</p>
          </div>
          <span className="mt-6 inline-flex items-center text-sm font-bold text-amber-300 group-hover:translate-x-1 transition-transform">
            {t.startMatch} →
          </span>
        </Link>

        <Link
          to="/online"
          className="group flex flex-col justify-between rounded-2xl border border-emerald-500/40 bg-gradient-to-b from-emerald-500/10 to-slate-900/90 p-6 transition hover:-translate-y-0.5 hover:border-emerald-400"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Wifi className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-white">{t.playOnline}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {lang === 'vi'
                ? 'Tạo phòng riêng 6 ký tự và đấu trực tuyến 1v1 thời gian thực với bạn bè.'
                : 'Create a 6-character private room and play real-time 1v1 online with friends.'}
            </p>
          </div>
          <span className="mt-6 inline-flex items-center text-sm font-bold text-emerald-300 transition-transform group-hover:translate-x-1">
            {lang === 'vi' ? 'Vào sảnh Online' : 'Open Online Lobby'} →
          </span>
        </Link>

        <Link
          to="/ai"
          className="group flex flex-col justify-between rounded-2xl border border-violet-500/40 bg-gradient-to-b from-violet-500/15 to-slate-900/90 p-6 transition hover:-translate-y-0.5 hover:border-violet-400"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
              <Bot className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-white">
              {lang === 'vi' ? 'Chơi với Máy (AI)' : 'Play vs AI'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {lang === 'vi'
                ? 'Luyện tập cùng AI 3 mức độ khó chạy mượt trong Web Worker.'
                : 'Practice against a 3-level AI running smoothly in a Web Worker.'}
            </p>
          </div>
          <span className="mt-6 inline-flex items-center text-sm font-bold text-violet-300 transition-transform group-hover:translate-x-1">
            {lang === 'vi' ? 'Thử sức với AI' : 'Challenge AI'} →
          </span>
        </Link>

        <Link
          to="/codex"
          className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-6 transition hover:-translate-y-0.5 hover:border-slate-600"
        >
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-bold text-white">{t.openCodex}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{t.openCodexDesc}</p>
          </div>
          <span className="mt-6 inline-flex items-center text-sm font-bold text-sky-300 group-hover:translate-x-1 transition-transform">
            {t.navCodex} →
          </span>
        </Link>
      </section>

      {/* Core Rules Strip */}
      <section className="mt-10 grid gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/50 p-5 sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">6 Passive Slots</h3>
            <p className="text-xs text-slate-400">
              {lang === 'vi'
                ? 'Mỗi loại quân chọn 1 kỹ năng trước trận. Hai bên thấy loadout của nhau ở màn VS.'
                : 'Pick 1 passive skill per piece type before the match. Revealed on the VS screen.'}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sky-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">10m + 0 / 60s Move</h3>
            <p className="text-xs text-slate-400">
              {lang === 'vi'
                ? 'Đồng hồ 10 phút mỗi bên và tối đa 60 giây suy nghĩ mỗi nước để chống AFK.'
                : '10-minute main clock per player plus a 60-second per-move anti-AFK shot clock.'}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">100% Pure Engine</h3>
            <p className="text-xs text-slate-400">
              {lang === 'vi'
                ? 'Chuẩn cờ vua Perft khi chọn mặc định, hỗ trợ đầy đủ 12 kỹ năng đặc biệt.'
                : 'Perft-verified standard chess with default skills, plus 12 custom passive skills.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

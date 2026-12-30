import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Color, isInCheck, PieceType, PromoPieceType } from '@skillchess/engine';
import { getSkillMetadata } from '@skillchess/skill-data';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Crown,
  EyeOff,
  Flag,
  Handshake,
  Loader2,
  Sparkles,
  Swords,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ChessBoard } from '../components/ChessBoard.js';
import { MatchLayout } from '../components/MatchLayout.js';
import { MatchSkillPanel, MatchSkillsModal } from '../components/MatchSkillInspector.js';
import { PieceSvg } from '../components/PieceSvg.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useLoadoutStore } from '../stores/loadoutStore.js';
import { useOnlineStore } from '../stores/onlineStore.js';
import { useSessionStore } from '../stores/sessionStore.js';

const PIECE_ORDER: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];
const PROMOS: PromoPieceType[] = ['Q', 'R', 'B', 'N'];

function formatClock(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function OnlinePage() {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const { loadouts } = useLoadoutStore();
  const online = useOnlineStore();

  const [joinCode, setJoinCode] = useState('');
  const [preferredColor, setPreferredColor] = useState<'w' | 'b' | 'random'>('random');
  const [copied, setCopied] = useState(false);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);

  useEffect(() => {
    online.connect();
  }, []);

  useEffect(() => {
    if (online.phase !== 'playing') return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      online.tickClock(now - last);
      last = now;
    }, 200);
    return () => window.clearInterval(id);
  }, [online.phase, online.tickClock]);

  const handleCopyCode = () => {
    if (!online.roomCode) return;
    void navigator.clipboard.writeText(online.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // === LOBBY VIEW ===
  if (online.phase === 'idle' || online.phase === 'waiting_room' || online.phase === 'queuing') {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">
              {lang === 'vi' ? 'Phòng Riêng Online 1v1' : 'Online 1v1 Private Room'}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              {lang === 'vi'
                ? 'Tạo mã phòng 6 ký tự và gửi cho bạn bè, hoặc nhập mã để tham gia ngay.'
                : 'Create a 6-character room code to invite a friend, or join with a code.'}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              online.connected
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
            }`}
          >
            {online.connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {online.connected
              ? `${online.displayName || 'Connected'} • Elo ${online.rating}`
              : lang === 'vi'
                ? 'Đang kết nối server...'
                : 'Connecting to server...'}
          </span>
        </div>

        {online.errorMessage && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
            <span>{online.errorMessage}</span>
            <button type="button" onClick={online.clearError} className="text-xs underline">
              OK
            </button>
          </div>
        )}

        {/* Active Loadout Preview */}
        <div className="mb-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {lang === 'vi' ? 'Bộ kỹ năng bạn sẽ mang vào trận (từ mục Quân Trắng)' : 'Your Active Loadout'}
            </h2>
            <Link to="/loadout" className="text-xs font-semibold text-amber-300 hover:underline">
              {t.backToLoadout} →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
            {PIECE_ORDER.map((pt) => {
              const meta = getSkillMetadata(loadouts.w[pt]);
              return (
                <div
                  key={pt}
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-xs"
                >
                  <PieceSvg type={pt} color="w" className="h-5 w-5 shrink-0" />
                  <span className="truncate font-semibold text-slate-200">
                    {meta?.name[lang] ?? pt}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {online.phase === 'queuing' ? (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-8 text-center">
            <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-emerald-400" />
            <h2 className="text-lg font-bold text-white">
              {lang === 'vi' ? 'Đang tìm đối thủ xứng tầm...' : 'Searching for an opponent...'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Elo {online.rating} • 10+0 (60s/move)
            </p>
            <button
              type="button"
              onClick={online.leaveQueue}
              className="mt-5 rounded-xl border border-slate-700 px-5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              {t.cancel}
            </button>
          </div>
        ) : online.phase === 'waiting_room' && online.roomCode ? (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-8 text-center">
            <Loader2 className="mx-auto mb-3 h-8 w-8 animate-spin text-amber-400" />
            <h2 className="text-lg font-bold text-white">
              {lang === 'vi' ? 'Đang chờ đối thủ tham gia...' : 'Waiting for opponent...'}
            </h2>
            <div className="mt-4 inline-flex items-center gap-3 rounded-xl border border-amber-400/50 bg-slate-950 px-6 py-3">
              <span className="font-mono text-3xl font-extrabold tracking-[0.25em] text-amber-300">
                {online.roomCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
                title="Copy Code"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <div className="mt-5">
              <button
                type="button"
                onClick={online.cancelRoom}
                className="rounded-xl border border-slate-700 px-5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Quick Ranked Matchmaking */}
            <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-500/15 to-slate-900/90 p-6 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {lang === 'vi' ? 'Ghép trận tự động (Ranked Elo)' : 'Quick Matchmaking (Ranked Elo)'}
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  {lang === 'vi'
                    ? 'Tự động tìm đối thủ có Elo gần bạn • Thời gian 10 phút + 0 (60s/nước).'
                    : 'Auto-match with a player near your Elo • 10+0 (60s per move).'}
                </p>
              </div>
              <button
                type="button"
                disabled={!online.connected}
                onClick={() => online.joinQueue(loadouts.w)}
                className="shrink-0 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                {lang === 'vi' ? 'Tìm trận ngay' : 'Find Match'}
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
            {/* Create Room */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
              <h2 className="text-lg font-bold text-white">
                {lang === 'vi' ? 'Tạo phòng mới' : 'Create Private Room'}
              </h2>
              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  {lang === 'vi' ? 'Chọn màu quân' : 'Preferred Color'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['random', 'w', 'b'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPreferredColor(c)}
                      className={`rounded-lg py-2 text-xs font-semibold transition ${
                        preferredColor === c
                          ? 'bg-amber-500 text-slate-950'
                          : 'border border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {c === 'random' ? t.randomize : c === 'w' ? t.whiteShort : t.blackShort}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={!online.connected}
                onClick={() => online.createRoom(loadouts.w, preferredColor)}
                className="mt-5 w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
              >
                {lang === 'vi' ? 'Tạo mã phòng' : 'Create Room Code'}
              </button>
            </div>

            {/* Join Room */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
              <h2 className="text-lg font-bold text-white">
                {lang === 'vi' ? 'Tham gia phòng' : 'Join Private Room'}
              </h2>
              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-semibold text-slate-400">
                  {lang === 'vi' ? 'Nhập mã 6 ký tự' : 'Enter 6-character code'}
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 font-mono text-lg tracking-widest text-amber-200 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={!online.connected || joinCode.trim().length < 4}
                onClick={() => online.joinRoom(joinCode, loadouts.w)}
                className="mt-5 w-full rounded-xl border border-amber-500/50 bg-amber-500/15 py-3 text-sm font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
              >
                {lang === 'vi' ? 'Vào phòng' : 'Join Room'}
              </button>
            </div>
          </div>
          </div>
        )}
      </div>
    );
  }

  // === VERSUS SCREEN ===
  if (online.phase === 'versus' && online.loadouts && online.myColor) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="mb-6 text-center text-3xl font-extrabold text-white">
          {online.myColor === 'w' ? online.displayName : online.opponent?.displayName}{' '}
          <span className="text-amber-400">VS</span>{' '}
          {online.myColor === 'b' ? online.displayName : online.opponent?.displayName}
        </h1>
        <div className="grid gap-5 md:grid-cols-2">
          {(['w', 'b'] as Color[]).map((c) => (
            <div key={c} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
              <h2 className="mb-3 text-base font-bold text-amber-200">
                {c === 'w' ? t.white : t.black}{' '}
                {online.myColor === c ? (lang === 'vi' ? '(Bạn)' : '(You)') : ''}
              </h2>
              <div className="space-y-2">
                {PIECE_ORDER.map((pt) => {
                  const meta = getSkillMetadata(online.loadouts![c][pt]);
                  return (
                    <div key={pt} className="flex items-center gap-3 rounded-lg bg-slate-950/60 p-2.5 text-xs">
                      <PieceSvg type={pt} color={c} className="h-6 w-6 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-100">{meta?.name[lang]}</div>
                        <div className="text-slate-400">{meta?.summary[lang]}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <button
            type="button"
            disabled={online.readySent}
            onClick={online.sendReady}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-8 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            <Swords className="h-4 w-4" />
            {online.readySent
              ? lang === 'vi'
                ? 'Đã sẵn sàng — chờ đối thủ...'
                : 'Ready — waiting for opponent...'
              : t.readyBattle}
          </button>
        </div>
      </div>
    );
  }

  // === PLAYING / FINISHED ===
  if (!online.state || !online.myColor) return null;

  const flipped = online.myColor === 'b';
  const topColor: Color = flipped ? 'w' : 'b';
  const bottomColor: Color = flipped ? 'b' : 'w';
  const activeCheck = online.phase === 'playing' && isInCheck(online.state, online.state.turn);

  const renderBar = (color: Color) => {
    const isActive = online.phase === 'playing' && online.state!.turn === color;
    const isMe = color === online.myColor;
    const label = isMe
      ? `${online.displayName} (${color === 'w' ? t.whiteShort : t.blackShort})`
      : `${online.opponent?.displayName ?? 'Opponent'} (${color === 'w' ? t.whiteShort : t.blackShort})`;

    return (
      <div
        className={`flex h-10 items-center justify-between gap-2 rounded-lg border px-3 ${
          isActive ? 'border-amber-400/70 bg-amber-500/10' : 'border-slate-800 bg-slate-900/70'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-3 w-3 shrink-0 rounded-full border ${
              color === 'w' ? 'border-slate-400 bg-slate-100' : 'border-slate-400 bg-slate-800'
            }`}
          />
          <span className="truncate text-sm font-bold text-white">{label}</span>
          {isActive && activeCheck && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
              <AlertTriangle className="h-3 w-3" />
              {t.inCheck}
            </span>
          )}
          {!isMe && online.opponentInvisibleCount > 0 && online.phase === 'playing' && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded bg-violet-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-violet-200"
              title={t.invisibleAlert}
            >
              <EyeOff className="h-3 w-3" />
              <span className="hidden sm:inline">{t.stealthActiveLabel}</span>
            </span>
          )}
          {!isMe && online.opponentDisconnected && online.phase === 'playing' && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200">
              <WifiOff className="h-3 w-3" />
              60s
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 font-mono">
          {isActive && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-xs font-bold text-slate-200">
              {Math.ceil(online.moveClockMs / 1000)}s
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-bold ${
              isActive ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {formatClock(online.clocksMs[color])}
          </span>
        </div>
      </div>
    );
  };

  // Group history into pairs (White + Black)
  const movePairs: { moveNum: number; w?: string; b?: string }[] = [];
  for (let i = 0; i < online.history.length; i += 2) {
    movePairs.push({
      moveNum: i / 2 + 1,
      w: online.history[i]?.notation,
      b: online.history[i + 1]?.notation,
    });
  }

  return (
    <MatchLayout
      leftPanel={
        <MatchSkillPanel
          state={online.state}
          viewerColor={online.myColor}
          opponentInvisibleCount={online.opponentInvisibleCount}
          onOpenCompare={() => setSkillsModalOpen(true)}
        />
      }
      topBar={renderBar(topColor)}
      board={
        <ChessBoard
          fitParent
          override={{
            state: online.state,
            selectedSq: online.selectedSq,
            legalFromSelected: online.legalFromSelected,
            lastMove: online.lastMove,
            flipped,
            onSelectSquare: online.selectSquare,
            alreadySanitized: true,
          }}
        />
      }
      bottomBar={renderBar(bottomColor)}
      rightPanel={
        <>
          {online.result && (
            <div className="shrink-0 rounded-xl border border-amber-400/60 bg-gradient-to-br from-amber-500/20 to-slate-900 p-3.5">
              <div className="flex items-center gap-2 text-amber-300">
                <Trophy className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-extrabold">
                  {online.result.winner === 'draw'
                    ? t.resultDraw
                    : online.result.winner === online.myColor
                      ? t.resultWin
                      : lang === 'vi'
                        ? 'Thất bại'
                        : 'Defeat'}
                </h2>
              </div>
              <p className="mt-1 text-xs uppercase tracking-wider text-slate-300">
                {online.result.reason}
                {online.result.ratingDelta !== undefined && (
                  <span
                    className={`ml-2 font-bold ${
                      online.result.ratingDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    ({online.result.ratingDelta >= 0 ? '+' : ''}
                    {online.result.ratingDelta} Elo)
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={online.leaveFinishedGame}
                className="mt-3 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                {lang === 'vi' ? 'Về sảnh phòng riêng' : 'Back to Lobby'}
              </button>
            </div>
          )}

          {online.drawOfferedBy && online.drawOfferedBy !== online.myColor && online.phase === 'playing' && (
            <div className="shrink-0 rounded-xl border border-sky-500/50 bg-sky-950/50 p-3 text-xs">
              <p className="font-semibold text-sky-200">
                {lang === 'vi' ? 'Đối thủ đề nghị hòa ván đấu.' : 'Opponent offered a draw.'}
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => online.respondDraw(true)}
                  className="rounded-lg bg-sky-500 px-3 py-1 font-bold text-slate-950"
                >
                  {lang === 'vi' ? 'Đồng ý' : 'Accept'}
                </button>
                <button
                  type="button"
                  onClick={() => online.respondDraw(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1 text-slate-300"
                >
                  {lang === 'vi' ? 'Từ chối' : 'Decline'}
                </button>
              </div>
            </div>
          )}

          <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSkillsModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 lg:hidden"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.viewSkillsBtn}
              </button>
              {online.phase === 'playing' && (
                <>
                  <button
                    type="button"
                    onClick={online.offerDraw}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400"
                  >
                    <Handshake className="h-3.5 w-3.5" />
                    {t.draw}
                  </button>
                  <button
                    type="button"
                    onClick={online.resign}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {t.resign}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Move History (internal scroll only) */}
          <div className="flex min-h-[140px] flex-1 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 lg:min-h-0">
            <h3 className="mb-1.5 shrink-0 text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.moveHistory}
            </h3>
            {movePairs.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noMovesYet}</p>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto pr-1 font-mono text-xs">
                {movePairs.map((pair) => (
                  <div
                    key={pair.moveNum}
                    className="grid grid-cols-[2.1rem_1fr_1fr] items-center rounded px-1.5 py-0.5 odd:bg-slate-950/40"
                  >
                    <span className="text-slate-500">{pair.moveNum}.</span>
                    <span className="text-slate-100">{pair.w ?? ''}</span>
                    <span className="text-slate-300">{pair.b ?? ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      }
      modals={
        <>
          <MatchSkillsModal
            open={skillsModalOpen}
            onClose={() => setSkillsModalOpen(false)}
            state={online.state}
            viewerColor={online.myColor}
            opponentInvisibleCount={online.opponentInvisibleCount}
          />

          {/* Online Promotion Modal */}
          {online.pendingPromotion && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5">
                <h3 className="mb-4 text-center text-base font-bold text-amber-200">
                  {t.promotionTitle}
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {PROMOS.map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => online.confirmPromotion(pt)}
                      className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 p-3 hover:border-amber-400"
                    >
                      <PieceSvg type={pt} color={online.myColor!} className="h-10 w-10" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={online.cancelPromotion}
                  className="mt-4 w-full rounded-lg border border-slate-700 py-2 text-xs text-slate-400"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}

          {/* Online Crown Modal */}
          {online.pendingCrown && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl border border-amber-500/50 bg-slate-900 p-6">
                <div className="mb-3 flex items-center gap-2 text-amber-300">
                  <Crown className="h-6 w-6" />
                  <h3 className="text-lg font-bold">{t.crownTitle}</h3>
                </div>
                <p className="mb-5 text-sm text-slate-300">{t.crownDesc}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => online.confirmCrown(true)}
                    className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950"
                  >
                    {t.crownConfirm}
                  </button>
                  {online.pendingCrown.normalCapture && (
                    <button
                      type="button"
                      onClick={() => online.confirmCrown(false)}
                      className="flex-1 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm text-slate-200"
                    >
                      {t.crownNormalCapture}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={online.cancelCrown}
                    className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-400"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      }
    />
  );
}

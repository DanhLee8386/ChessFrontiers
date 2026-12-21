import { PromoPieceType } from '@skillchess/engine';
import { Crown, EyeOff } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useGameStore } from '../stores/gameStore.js';
import { useSessionStore } from '../stores/sessionStore.js';
import { PieceSvg } from './PieceSvg.js';

const PROMO_OPTIONS: PromoPieceType[] = ['Q', 'R', 'B', 'N'];

export function GameModals() {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const {
    state,
    pendingPromotion,
    pendingCrown,
    awaitingPassScreen,
    confirmPromotion,
    cancelPromotion,
    confirmCrown,
    cancelCrown,
    dismissPassScreen,
  } = useGameStore();

  if (!state) return null;

  return (
    <>
      {/* Promotion Modal */}
      {pendingPromotion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl">
            <h3 className="mb-4 text-center text-base font-bold text-amber-200">
              {t.promotionTitle}
            </h3>
            <div className="grid grid-cols-4 gap-2">
              {PROMO_OPTIONS.map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => confirmPromotion(pt)}
                  className="flex flex-col items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 p-3 hover:border-amber-400 hover:bg-slate-700"
                >
                  <PieceSvg type={pt} color={state.turn} className="h-10 w-10" />
                  <span className="text-xs font-medium text-slate-300">{t.pieceNames[pt]}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={cancelPromotion}
              className="mt-4 w-full rounded-lg border border-slate-700 py-2 text-xs font-semibold text-slate-400 hover:text-white"
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Coronation Confirmation Modal */}
      {pendingCrown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/50 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-3 flex items-center gap-2 text-amber-300">
              <Crown className="h-6 w-6" />
              <h3 className="text-lg font-bold">{t.crownTitle}</h3>
            </div>
            <p className="mb-5 text-sm leading-relaxed text-slate-300">{t.crownDesc}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => confirmCrown(true)}
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                {t.crownConfirm}
              </button>
              {pendingCrown.normalCapture && (
                <button
                  type="button"
                  onClick={() => confirmCrown(false)}
                  className="flex-1 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
                >
                  {t.crownNormalCapture}
                </button>
              )}
              <button
                type="button"
                onClick={cancelCrown}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-400 hover:text-white"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Local Pass-Device Screen (when stealth Knight is active) */}
      {awaitingPassScreen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl border border-violet-500/40 bg-slate-900 p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-violet-500/20 text-violet-300">
              <EyeOff className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-white">{t.passTurnTitle}</h3>
            <p className="mt-1 text-sm font-semibold text-amber-300">
              {t.turn}: {state.turn === 'w' ? t.white : t.black}
            </p>
            <p className="mt-2 text-xs text-slate-400">{t.passTurnDesc}</p>
            <button
              type="button"
              onClick={dismissPassScreen}
              className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              {t.continueBtn}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

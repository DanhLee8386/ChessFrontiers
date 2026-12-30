import { ReactNode } from 'react';

interface MatchLayoutProps {
  leftPanel: ReactNode;
  topBar: ReactNode;
  board: ReactNode;
  bottomBar: ReactNode;
  rightPanel: ReactNode;
  modals?: ReactNode;
}

/**
 * Viewport-locked 3-column layout for live matches on desktop (lg+).
 * The chessboard automatically scales to the largest square that fits
 * the remaining height and width with zero page scrolling.
 */
export function MatchLayout({
  leftPanel,
  topBar,
  board,
  bottomBar,
  rightPanel,
  modals,
}: MatchLayoutProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 px-2.5 py-2 lg:h-[calc(100dvh-3.5rem)] lg:flex-row lg:items-stretch lg:gap-3 lg:overflow-hidden lg:px-4 lg:py-2.5">
      {/* Left: Live Skill Inspector (desktop sidebar) */}
      <aside className="hidden lg:flex lg:w-[270px] lg:min-h-0 lg:shrink-0 lg:flex-col xl:w-[300px]">
        {leftPanel}
      </aside>

      {/* Center: Top Player Bar + Auto-Fitted Square Board + Bottom Player Bar */}
      <section className="flex min-w-0 flex-1 flex-col gap-1.5 lg:min-h-0">
        <div className="shrink-0">{topBar}</div>
        <div className="flex w-full items-center justify-center lg:min-h-0 lg:flex-1 lg:[container-type:size]">
          <div className="aspect-square w-full max-w-[min(100%,calc(100dvh-12rem))] lg:h-[min(100cqw,100cqh)] lg:w-[min(100cqw,100cqh)] lg:max-w-none">
            {board}
          </div>
        </div>
        <div className="shrink-0">{bottomBar}</div>
      </section>

      {/* Right: Match Controls, Status Banners & Scrollable Move History */}
      <aside className="flex flex-col gap-2 lg:w-[248px] lg:min-h-0 lg:shrink-0 lg:overflow-hidden xl:w-[272px]">
        {rightPanel}
      </aside>

      {modals}
    </div>
  );
}

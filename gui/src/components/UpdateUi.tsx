import { useEffect, useRef } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { UpdateProgressEvent, UpdateCheckResult } from '../types/schema';
import { formatBytes, formatSpeed } from '../lib/formatters';
import { backend } from '../lib/backend';

export function UpdateProgressBar({ progress }: { progress: UpdateProgressEvent }) {
  const pct = progress.percent ?? 0;
  const speed = formatSpeed(progress.speedBps);
  const stageLabel =
    progress.stage === 'verifying'
      ? 'Verifying checksum'
      : progress.stage === 'installing'
      ? 'Installing & restarting'
      : progress.stage === 'error'
      ? 'Update failed'
      : 'Downloading';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-medium">
          {progress.stage === 'verifying' ? (
            <ShieldCheck size={13} style={{ color: 'var(--status-ok)' }} aria-hidden="true" />
          ) : progress.stage === 'installing' ? (
            <CheckCircle2 size={13} style={{ color: 'var(--accent)' }} aria-hidden="true" />
          ) : progress.stage === 'error' ? (
            <X size={13} style={{ color: 'var(--status-err)' }} aria-hidden="true" />
          ) : (
            <Loader2 size={13} className="animate-spin" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          )}
          <span>{stageLabel}</span>
          <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
            — {progress.message}
          </span>
        </span>
        <span className="font-mono text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
          {progress.stage === 'downloading' && (
            <>
              {formatBytes(progress.downloadedBytes)}
              {progress.totalBytes ? ` / ${formatBytes(progress.totalBytes)}` : ''}
              {speed ? ` · ${speed}` : ''}
              {progress.percent != null ? ` · ${progress.percent}%` : ''}
            </>
          )}
          {progress.stage !== 'downloading' && progress.percent != null ? `${progress.percent}%` : ''}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent ?? undefined}
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ background: 'var(--surface-subtle)' }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-150 ease-out"
          style={{
            width: progress.stage === 'downloading' ? `${Math.max(4, pct)}%` : '100%',
            background:
              progress.stage === 'error'
                ? 'var(--status-err)'
                : progress.stage === 'verifying' || progress.stage === 'installing'
                ? 'var(--status-ok)'
                : 'var(--accent-grad)',
          }}
        />
      </div>
    </div>
  );
}

export function UpdateBanner({
  result,
  installing,
  progress,
  onInstall,
  onViewNotes,
  onDismiss,
}: {
  result: UpdateCheckResult;
  installing: boolean;
  progress: UpdateProgressEvent | null;
  onInstall: () => void;
  onViewNotes: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Application update available"
      className="studio-update-banner shrink-0 border-b px-4 py-2"
    >
      {installing && progress ? (
        <UpdateProgressBar progress={progress} />
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Sparkles size={15} aria-hidden="true" />
            </span>
            <div className="min-w-0 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">
                  Update v{result.latestVersion} available
                </span>
                {result.isPrerelease && (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      background: 'color-mix(in oklab, var(--status-warn) 16%, transparent)',
                      color: 'var(--status-warn)',
                    }}
                  >
                    Beta
                  </span>
                )}
                <span className="hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                  Current: v{result.currentVersion}
                  {result.assetSize ? ` · ${formatBytes(result.assetSize)}` : ''}
                </span>
                {result.expectedSha256 && (
                  <span
                    className="hidden items-center gap-1 md:inline-flex"
                    style={{ color: 'var(--status-ok)' }}
                    title={`SHA-256 verified: ${result.expectedSha256}`}
                  >
                    <ShieldCheck size={12} aria-hidden="true" />
                    SHA-256 verified
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              className="studio-btn px-2.5 py-1 text-xs"
              onClick={onViewNotes}
            >
              What&apos;s New
            </button>
            <button
              type="button"
              className="studio-btn studio-btn-primary px-3 py-1 text-xs"
              disabled={!result.assetUrl || installing}
              onClick={onInstall}
            >
              <Download size={13} aria-hidden="true" />
              <span>Update Now</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss update banner"
              className="studio-btn p-1"
              onClick={onDismiss}
            >
              <X size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReleaseNotesDialog({
  open,
  result,
  installing,
  progress,
  onInstall,
  onSkip,
  onClose,
}: {
  open: boolean;
  result: UpdateCheckResult | null;
  installing: boolean;
  progress: UpdateProgressEvent | null;
  onInstall: () => void;
  onSkip: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = 'release-notes-dialog-title';

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && result && !dlg.open) dlg.showModal();
    if ((!open || !result) && dlg.open) dlg.close();
  }, [open, result]);

  if (!result) return null;

  // Strip the raw SHA256 table from the human-readable notes view so notes stay crisp
  const cleanNotes = result.releaseNotes
    .split('### SHA256 Checksums')[0]
    .trim();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="studio-dialog studio-dialog-compact"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <ArrowUpCircle size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 id={titleId} className="text-base font-semibold leading-tight">
                {result.releaseName || `Version ${result.latestVersion}`}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                v{result.currentVersion} → v{result.latestVersion}
                {result.publishedAt ? ` · ${new Date(result.publishedAt).toLocaleDateString()}` : ''}
                {result.assetSize ? ` · ${formatBytes(result.assetSize)}` : ''}
              </p>
            </div>
          </div>
          <button type="button" aria-label="Close release notes" className="studio-btn p-1.5" onClick={onClose}>
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        <div
          className="scroller max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border p-3.5 text-xs leading-relaxed"
          style={{
            background: 'var(--surface-input)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-primary)',
          }}
        >
          {cleanNotes || 'No release notes provided for this build.'}
        </div>

        {installing && progress && <UpdateProgressBar progress={progress} />}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="studio-btn px-2.5 py-1.5 text-xs"
              onClick={() => void backend.openUrl(result.releaseUrl)}
            >
              <ExternalLink size={13} aria-hidden="true" />
              GitHub Release
            </button>
            {!installing && (
              <button
                type="button"
                className="studio-btn px-2.5 py-1.5 text-xs"
                onClick={onSkip}
              >
                Skip v{result.latestVersion}
              </button>
            )}
          </div>
          <button
            type="button"
            className="studio-btn studio-btn-primary px-4 py-1.5 text-xs"
            disabled={!result.assetUrl || installing}
            onClick={onInstall}
          >
            <Download size={14} aria-hidden="true" />
            <span>{installing ? 'Updating…' : 'Update & Restart'}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}

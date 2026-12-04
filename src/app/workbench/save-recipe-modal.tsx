import { useEffect, useState } from "react";
import { createDefaultRecipeTitle } from "./helpers";

type SaveRecipeModalProps = {
  open: boolean;
  prompt: string;
  saving: boolean;
  message: string;
  onClose: () => void;
  onSave: (title: string) => void;
};

export function SaveRecipeModal({
  open,
  prompt,
  saving,
  message,
  onClose,
  onSave
}: SaveRecipeModalProps) {
  const [title, setTitle] = useState(() => createDefaultRecipeTitle(prompt));

  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-4 backdrop-blur-xs max-sm:p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        aria-label="保存配置"
        aria-modal="true"
        className="w-full max-w-[480px] overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-modal)]"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4 max-sm:px-4">
          <div>
            <h2 className="m-0 text-[17px] font-bold tracking-tight text-[var(--text-primary)]">
              保存配置
            </h2>
            <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">
              只保存 prompt 和参数，不保存图片或参考图。
            </p>
          </div>
          <button
            className="min-h-9 shrink-0 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            onClick={onClose}
            type="button"
          >
            关闭
          </button>
        </div>

        <div className="px-5 py-4 max-sm:px-4">
          <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>配置名称</span>
            <input
              aria-label="配置名称"
              className="min-h-10 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              value={title}
            />
          </label>

          {prompt ? (
            <div className="mt-3.5">
              <p className="m-0 mb-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                将保存的提示词预览
              </p>
              <p className="template-scrollbar m-0 max-h-28 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3 text-[13px] leading-relaxed text-[var(--text-primary)]">
                {prompt}
              </p>
            </div>
          ) : null}

          {message ? (
            <p className="mt-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-text)]">
              {message}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-5 py-3 max-sm:px-4">
          <button
            className="min-h-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            onClick={onClose}
            type="button"
          >
            取消
          </button>
          <button
            className="min-h-9 rounded-[10px] bg-[var(--accent)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)] disabled:cursor-not-allowed disabled:opacity-45"
            disabled={saving}
            onClick={() => onSave(title)}
            type="button"
          >
            {saving ? "保存中..." : "保存"}
          </button>
        </div>
      </div>
    </div>
  );
}

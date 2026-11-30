import { useState } from "react";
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

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/60 p-4 backdrop-blur-xs max-sm:p-3">
      <div
        aria-label="保存配置"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-[#DADADB] bg-[#F8F8F9] p-5 text-[#080808] shadow-[0_28px_80px_rgba(8,8,8,0.28)] max-sm:p-4"
        role="dialog"
      >
        <h2 className="m-0 text-xl font-bold tracking-tight text-[#080808]">保存配置</h2>
        <p className="mt-2 text-sm text-[#525256]">只保存 prompt 和参数，不保存图片或参考图。</p>
        <label className="mt-4 grid gap-2 text-sm font-semibold text-[#080808]">
          <span>配置名称</span>
          <input
            aria-label="配置名称"
            className="min-h-11 rounded-xl border border-[#DADADB] bg-white px-3.5 text-sm text-[#080808] transition hover:border-[#080808]/35 focus:border-[#080808] focus:outline-none focus:ring-4 focus:ring-[#47C86D]/25"
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </label>
        {message ? (
          <p className="mt-3 rounded-xl border border-[#47C86D]/45 bg-[#47C86D]/14 px-3 py-2 text-sm font-semibold text-[#14532D]">
            {message}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-3">
          <button
            className="min-h-10 rounded-xl border border-[#DADADB] bg-white px-4 text-sm font-semibold text-[#080808] transition hover:border-[#080808]/35 hover:bg-[#DADADB]/45 active:bg-[#DADADB]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={onClose}
            type="button"
          >
            取消
          </button>
          <button
            className="min-h-10 rounded-xl border border-[#080808]/14 bg-[#47C86D] px-4 text-sm font-bold text-[#080808] shadow-[0_6px_16px_rgba(71,200,109,0.25)] transition hover:bg-[#54D379] active:bg-[#39B35D] disabled:cursor-not-allowed disabled:border-[#DADADB] disabled:bg-[#DADADB] disabled:text-[#080808]/40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#080808] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F8F9]"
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

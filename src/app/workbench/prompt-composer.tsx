import { type ChangeEvent, type FormEvent, type KeyboardEvent, useEffect, useRef } from "react";
import { LoaderIcon, SendIcon, UploadIcon, XIcon } from "./icons";
import type { GenerationMode } from "./types";

const QUICK_STYLE_CHIPS = [
  { label: "+ 午后暖金光", append: "，午后暖金逆光与自然窗影" },
  { label: "+ 冷白棚拍", append: "，干净冷白棚拍柔和漫反射" },
  { label: "+ 竖版 3:4", append: "，3:4 竖版电商主图构图，主体居中留白" },
  { label: "+ 横版 16:10", append: "，16:10 横版宽幅构图，信息层级清晰" },
  { label: "+ 霓虹夜景", append: "，赛博霓虹雨夜氛围与镜面反光" }
] as const;

type PromptComposerProps = {
  mode: GenerationMode;
  prompt: string;
  referenceImage: File | null;
  referencePreviewUrl: string;
  generating: boolean;
  focusTrigger?: number;
  onModeChange: (mode: GenerationMode) => void;
  onPromptChange: (prompt: string) => void;
  onReferenceImageChange: (file: File | null) => void;
  onSubmit: () => void;
};

export function PromptComposer({
  mode,
  prompt,
  referenceImage,
  referencePreviewUrl,
  generating,
  focusTrigger = 0,
  onModeChange,
  onPromptChange,
  onReferenceImageChange,
  onSubmit
}: PromptComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(156, Math.max(54, textarea.scrollHeight))}px`;
  }, [prompt]);

  useEffect(() => {
    if (focusTrigger > 0 && textareaRef.current) {
      const textarea = textareaRef.current;
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    }
  }, [focusTrigger]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      if (!generating && prompt.trim().length > 0) {
        onSubmit();
      }
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    onReferenceImageChange(event.target.files?.[0] ?? null);
    event.target.value = "";
  }

  function appendQuickStyle(appendText: string) {
    const base = prompt.trim();
    const cleanAppend = appendText.replace(/^，/, "");
    const next = !base
      ? cleanAppend
      : /[，；、,]$/.test(base)
        ? `${base}${cleanAppend}`
        : `${base.replace(/[。.]$/, "")}，${cleanAppend}`;
    onPromptChange(next.slice(0, 4000));
    textareaRef.current?.focus();
  }

  return (
    <section
      aria-label="提示词编辑与生成区"
      className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-header)] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md max-sm:px-2.5 max-sm:pt-2"
    >
      <div className="mx-auto max-w-[840px]">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div
            aria-label="生图模式"
            className="inline-flex gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-[3px]"
            role="group"
          >
            <button
              aria-pressed={mode === "text-to-image"}
              className={`min-h-[30px] rounded-full px-3 text-[12.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                mode === "text-to-image"
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
              onClick={() => onModeChange("text-to-image")}
              type="button"
            >
              文生图
            </button>
            <button
              aria-pressed={mode === "image-edit"}
              className={`min-h-[30px] rounded-full px-3 text-[12.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                mode === "image-edit"
                  ? "bg-[var(--text-primary)] text-[var(--bg-surface)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
              onClick={() => onModeChange("image-edit")}
              type="button"
            >
              图生图
            </button>
          </div>

          <div
            aria-label="自然语言风格补充快捷词"
            className="chip-strip-scroll flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {QUICK_STYLE_CHIPS.map((chip) => (
              <button
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]"
                key={chip.label}
                onClick={() => appendQuickStyle(chip.append)}
                type="button"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <form
          className="rounded-[18px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2.5 shadow-[var(--shadow-sm)] transition focus-within:border-[var(--accent)] focus-within:shadow-[0_10px_28px_rgba(23,23,23,0.08),0_0_0_3px_var(--accent-soft)] max-sm:px-2.5 max-sm:py-2"
          onSubmit={handleSubmit}
        >
          {mode === "image-edit" ? (
            <div className="mb-2 flex min-w-0 flex-wrap items-center gap-2 border-b border-dashed border-[var(--border-subtle)] pb-2.5">
              <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-[var(--accent)]">
                <UploadIcon className="h-4 w-4" />
                <span>上传参考图</span>
                <input
                  aria-label="参考图文件"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  key={referenceImage ? referenceImage.name : "empty-reference"}
                  onChange={handleFileChange}
                  type="file"
                />
              </label>

              {referenceImage ? (
                <span className="inline-flex min-w-0 max-w-full items-center gap-2 overflow-hidden rounded-[10px] border border-[var(--accent-border)] bg-[var(--accent-soft)] py-1 pl-1 pr-2 text-xs font-semibold text-[var(--accent-text)]">
                  {referencePreviewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt="参考图预览"
                      className="h-[30px] w-[30px] shrink-0 rounded-[7px] bg-[var(--bg-mat)] object-cover"
                      src={referencePreviewUrl}
                    />
                  ) : null}
                  <span className="min-w-0 truncate" title={referenceImage.name}>
                    {referenceImage.name}
                  </span>
                  <button
                    aria-label="移除参考图"
                    className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-black/10 text-current transition hover:bg-black/20"
                    onClick={() => onReferenceImageChange(null)}
                    type="button"
                  >
                    <XIcon className="h-3.5 w-3.5" />
                  </button>
                </span>
              ) : (
                <span className="text-xs text-[var(--text-secondary)]">
                  图生图参考图仅用于本次请求，不入库保存。
                </span>
              )}
            </div>
          ) : null}

          <div className="flex items-end gap-2.5">
            <label className="sr-only" htmlFor="workbench-prompt">
              Prompt
            </label>
            <textarea
              aria-label="Prompt"
              className="template-scrollbar max-h-[156px] min-h-[54px] min-w-0 flex-1 resize-none border-0 bg-transparent px-0.5 py-0.5 text-[14.5px] leading-[1.6] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
              id="workbench-prompt"
              maxLength={4000}
              onChange={(event) => onPromptChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="用自然语言描述画面、光影、材质与比例（例如：为透明玻璃冷萃杯生成 3:4 竖版主图，午后暖金逆光...）"
              ref={textareaRef}
              rows={2}
              value={prompt}
            />
            <button
              aria-label="生成图片"
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 text-[13px] font-semibold text-white transition hover:bg-[var(--accent-hover)] active:translate-y-px active:bg-[var(--accent-active)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              disabled={generating || prompt.trim().length === 0}
              type="submit"
            >
              {generating ? (
                <LoaderIcon className="h-4 w-4 animate-spin" />
              ) : (
                <SendIcon className="h-4 w-4" />
              )}
              <span>{generating ? "生成中..." : "生成图片"}</span>
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-tertiary)]">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="tnum">{prompt.length} / 4000 字</span>
              <span className="hidden sm:inline">
                快捷键 <kbd className="font-mono-num">⌘ / Ctrl + Enter</kbd> 发送
              </span>
            </div>
            <span>图片仅作临时预览，不入库</span>
          </div>
        </form>
      </div>
    </section>
  );
}

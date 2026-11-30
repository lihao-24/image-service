import type { ChangeEvent, FormEvent } from "react";
import { LoaderIcon, SendIcon, UploadIcon } from "./icons";
import type { GenerationMode } from "./types";

type PromptComposerProps = {
  mode: GenerationMode;
  prompt: string;
  referenceImage: File | null;
  referencePreviewUrl: string;
  generating: boolean;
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
  onModeChange,
  onPromptChange,
  onReferenceImageChange,
  onSubmit
}: PromptComposerProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    onReferenceImageChange(event.target.files?.[0] ?? null);
    event.target.value = "";
  }

  return (
    <div className="shrink-0 border-t border-[#DADADB] bg-gradient-to-t from-[#F4F4F5] via-[#F4F4F5]/95 to-[#F4F4F5]/75 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md max-sm:px-3">
      <form className="mx-auto max-w-4xl" onSubmit={handleSubmit}>
        <div className="mb-2.5 inline-flex rounded-full border border-[#DADADB] bg-[#DADADB]/65 p-1">
          <button
            aria-pressed={mode === "text-to-image"}
            className={`min-h-9 rounded-full px-3.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] ${
              mode === "text-to-image"
                ? "bg-[#080808] text-[#F5F5F5] shadow-xs"
                : "text-[#080808]/72 hover:bg-white/60 hover:text-[#080808] active:bg-white/80"
            }`}
            onClick={() => onModeChange("text-to-image")}
            type="button"
          >
            文生图
          </button>
          <button
            aria-pressed={mode === "image-edit"}
            className={`min-h-9 rounded-full px-3.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] ${
              mode === "image-edit"
                ? "bg-[#080808] text-[#F5F5F5] shadow-xs"
                : "text-[#080808]/72 hover:bg-white/60 hover:text-[#080808] active:bg-white/80"
            }`}
            onClick={() => onModeChange("image-edit")}
            type="button"
          >
            图生图
          </button>
        </div>

        <div className="rounded-[22px] border border-[#DADADB] bg-white/95 p-3 shadow-[0_12px_32px_rgba(8,8,8,0.06)] transition focus-within:border-[#080808] focus-within:shadow-[0_14px_36px_rgba(8,8,8,0.09),0_0_0_3px_rgba(71,200,109,0.22)] max-sm:rounded-[18px] max-sm:p-2.5">
          {mode === "image-edit" ? (
            <div className="mb-3 flex min-w-0 flex-wrap items-center gap-2.5">
              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#DADADB] bg-[#F4F4F5] px-3 text-sm font-semibold text-[#080808] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/55 active:bg-[#DADADB]/80 focus-within:ring-2 focus-within:ring-[#47C86D]">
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
                <span className="flex min-w-0 max-w-full items-center gap-2 overflow-hidden rounded-xl border border-[#DADADB] bg-[#F4F4F5] px-2.5 py-1 text-sm text-[#080808]">
                  {referencePreviewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt="参考图预览"
                      className="h-9 w-9 shrink-0 rounded-md bg-[#E8E8E9] object-cover"
                      src={referencePreviewUrl}
                    />
                  ) : null}
                  <span className="min-w-0 truncate" title={referenceImage.name}>
                    {referenceImage.name}
                  </span>
                </span>
              ) : (
                <span className="text-sm text-[#525256]">图生图参考图只用于本次请求。</span>
              )}
            </div>
          ) : null}

          <div className="flex items-end gap-3 max-sm:gap-2">
            <label className="sr-only" htmlFor="workbench-prompt">
              Prompt
            </label>
            <textarea
              aria-label="Prompt"
              className="max-h-48 min-h-24 min-w-0 flex-1 resize-none border-0 bg-transparent px-2 py-2 text-base leading-7 text-[#080808] outline-none placeholder:text-[#6E6E73] max-sm:min-h-20 max-sm:px-1.5 max-sm:py-1.5"
              id="workbench-prompt"
              maxLength={4000}
              onChange={(event) => onPromptChange(event.target.value)}
              placeholder="描述你想生成的画面..."
              value={prompt}
            />
            <button
              aria-label="生成图片"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#080808]/14 bg-[#47C86D] text-sm font-bold text-[#080808] shadow-[0_6px_18px_rgba(71,200,109,0.3)] transition hover:bg-[#54D379] hover:shadow-[0_8px_22px_rgba(71,200,109,0.4)] active:scale-[0.97] active:bg-[#39B35D] disabled:cursor-not-allowed disabled:border-[#DADADB] disabled:bg-[#DADADB] disabled:text-[#080808]/40 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#080808] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              disabled={generating || prompt.trim().length === 0}
              type="submit"
            >
              {generating ? <LoaderIcon className="h-5 w-5 animate-spin" /> : <SendIcon />}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

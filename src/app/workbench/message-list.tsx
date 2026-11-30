import { useEffect, useState } from "react";
import {
  CollapseIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  ExpandIcon,
  RefreshIcon,
  SaveIcon,
  SparkIcon
} from "./icons";
import type { WorkbenchMessage, WorkbenchUserMessage } from "./types";

type ImagePreview = {
  alt: string;
  src: string;
};

type MessageListProps = {
  messages: WorkbenchMessage[];
  providerLabels: Record<string, string>;
  onOpenTemplateCategory: (categoryId: string, title: string) => void;
  onEditUserMessage: (message: WorkbenchUserMessage) => void;
  onEditAssistantMessage: (messageId: string) => void;
  onRegenerate: (messageId: string) => void;
  onSaveRecipe: (messageId: string) => void;
  onToggleCollapse: (messageId: string) => void;
};

export function MessageList({
  messages,
  providerLabels,
  onOpenTemplateCategory,
  onEditAssistantMessage,
  onEditUserMessage,
  onRegenerate,
  onSaveRecipe,
  onToggleCollapse
}: MessageListProps) {
  const [preview, setPreview] = useState<ImagePreview | null>(null);

  useEffect(() => {
    if (!preview) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPreview(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [preview]);

  if (messages.length === 0) {
    return (
      <section className="mx-auto flex h-full max-w-4xl flex-col items-center justify-center px-5 py-10 text-center max-sm:px-4 max-sm:py-6">
        <h1 className="m-0 text-3xl font-bold leading-tight tracking-tight text-[#080808] sm:text-4xl">
          今天想生成什么？
        </h1>
        <p className="mt-3 max-w-xl text-base leading-7 text-[#525256] max-sm:text-sm max-sm:leading-6">
          直接描述画面，或从一个模板开始。图片仅供临时预览，请及时下载保存。
        </p>
        <div className="mt-8 grid w-full max-w-2xl gap-3 sm:grid-cols-3 max-sm:mt-6 max-sm:gap-2.5">
          <button
            className="group min-h-12 rounded-2xl border border-[#DADADB] bg-white/90 px-4 text-sm font-semibold text-[#080808] shadow-[0_2px_10px_rgba(8,8,8,0.04)] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/40 active:scale-[0.99] active:bg-[#DADADB]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={() => onOpenTemplateCategory("ecommerce-product", "电商产品模板")}
            type="button"
          >
            电商主图
          </button>
          <button
            className="group min-h-12 rounded-2xl border border-[#DADADB] bg-white/90 px-4 text-sm font-semibold text-[#080808] shadow-[0_2px_10px_rgba(8,8,8,0.04)] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/40 active:scale-[0.99] active:bg-[#DADADB]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={() => onOpenTemplateCategory("ui-interface", "UI与界面模板")}
            type="button"
          >
            UI界面
          </button>
          <button
            className="group min-h-12 rounded-2xl border border-[#DADADB] bg-white/90 px-4 text-sm font-semibold text-[#080808] shadow-[0_2px_10px_rgba(8,8,8,0.04)] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/40 active:scale-[0.99] active:bg-[#DADADB]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={() => onOpenTemplateCategory("image-edit", "图生图模板")}
            type="button"
          >
            图生图
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 max-sm:gap-5 max-sm:px-3 max-sm:py-4">
      {messages.map((message) =>
        message.role === "user" ? (
          <UserMessage
            key={message.id}
            message={message}
            providerLabels={providerLabels}
            onEdit={() => onEditUserMessage(message)}
            onPreviewImage={(image) => setPreview(image)}
            onToggle={() => onToggleCollapse(message.id)}
          />
        ) : (
          <AssistantMessage
            key={message.id}
            message={message}
            providerLabels={providerLabels}
            onEdit={() => onEditAssistantMessage(message.id)}
            onPreviewImage={(image) => setPreview(image)}
            onRegenerate={() => onRegenerate(message.id)}
            onSaveRecipe={() => onSaveRecipe(message.id)}
          />
        )
      )}
      {preview ? (
        <ImagePreviewDialog image={preview} onClose={() => setPreview(null)} />
      ) : null}
    </section>
  );
}

function UserMessage({
  message,
  providerLabels,
  onEdit,
  onPreviewImage,
  onToggle
}: {
  message: WorkbenchUserMessage;
  providerLabels: Record<string, string>;
  onEdit: () => void;
  onPreviewImage: (image: ImagePreview) => void;
  onToggle: () => void;
}) {
  const isLong = message.prompt.length > 140 || message.prompt.split("\n").length > 4;
  const text = message.collapsed && isLong ? `${message.prompt.slice(0, 140)}...` : message.prompt;

  return (
    <article className="ml-auto max-w-[82%] rounded-2xl border border-[#DADADB]/14 bg-[#080808] p-4 text-[#F5F5F5] shadow-[0_8px_24px_rgba(8,8,8,0.12)] max-sm:max-w-[92%] max-sm:p-3.5">
      <p className="m-0 whitespace-pre-wrap break-words text-[15px] leading-7">{text}</p>
      {message.referencePreviewUrl ? (
        <div className="mt-3 flex min-w-0 items-center gap-3 rounded-xl border border-[#DADADB]/14 bg-[#DADADB]/10 p-2">
          <button
            aria-label="预览参考图"
            className="grid h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#1A1A1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={() =>
              onPreviewImage({
                alt: "参考图预览",
                src: message.referencePreviewUrl ?? ""
              })
            }
            type="button"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="参考图缩略图"
              className="h-full w-full object-cover"
              src={message.referencePreviewUrl}
            />
          </button>
          <span className="min-w-0 truncate text-sm text-[#DADADB]" title={message.referenceFileName}>
            {message.referenceFileName}
          </span>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#DADADB]/78">
          <span className="rounded-md bg-[#DADADB]/10 px-2 py-0.5">
            {message.mode === "image-edit" ? "图生图" : "文生图"}
          </span>
          <span className="py-0.5">
            {formatModelLabel(message.params.provider, message.params.model, providerLabels)}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {isLong ? (
            <button
              aria-label={message.collapsed ? "展开" : "收起"}
              className="grid h-10 w-10 place-items-center rounded-xl text-[#DADADB] transition hover:bg-[#DADADB]/12 hover:text-[#47C86D] active:bg-[#DADADB]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
              onClick={onToggle}
              type="button"
            >
              {message.collapsed ? (
                <ExpandIcon className="h-4 w-4" />
              ) : (
                <CollapseIcon className="h-4 w-4" />
              )}
            </button>
          ) : null}
          <button
            aria-label="编辑用户消息"
            className="grid h-10 w-10 place-items-center rounded-xl text-[#DADADB] transition hover:bg-[#DADADB]/12 hover:text-[#47C86D] active:bg-[#DADADB]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={onEdit}
            type="button"
          >
            <EditIcon className="h-4 w-4" />
          </button>
          <button
            aria-label="复制 Prompt"
            className="grid h-10 w-10 place-items-center rounded-xl text-[#DADADB] transition hover:bg-[#DADADB]/12 hover:text-[#47C86D] active:bg-[#DADADB]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={() => void navigator.clipboard?.writeText(message.prompt)}
            type="button"
          >
            <CopyIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

function AssistantMessage({
  message,
  providerLabels,
  onEdit,
  onPreviewImage,
  onRegenerate,
  onSaveRecipe
}: {
  message: Extract<WorkbenchMessage, { role: "assistant" }>;
  providerLabels: Record<string, string>;
  onEdit: () => void;
  onPreviewImage: (image: ImagePreview) => void;
  onRegenerate: () => void;
  onSaveRecipe: () => void;
}) {
  const modelLabel = formatModelLabel(message.params.provider, message.params.model, providerLabels);
  const previewAspectRatio = "1 / 1";

  if (message.status === "loading") {
    return (
      <article className="mr-auto w-full max-w-[520px]">
        <div
          aria-label="图片生成占位状态"
          className="relative max-h-[min(42dvh,420px)] min-h-[220px] w-full overflow-hidden rounded-2xl border border-[#DADADB] bg-[#E8E8E9] text-[#080808] shadow-xs"
          style={{ aspectRatio: previewAspectRatio }}
        >
          <div className="absolute inset-0 animate-[focal-shimmer_1.4s_ease-in-out_infinite] bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.68),transparent)]" />
          <div className="relative grid h-full place-items-center p-6">
            <div className="grid gap-3 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-[#080808] text-[#47C86D] shadow-sm">
                <SparkIcon className="h-5 w-5" />
              </span>
              <span className="font-semibold text-[#080808]">AI 正在生成图片...</span>
              <span className="text-sm text-[#525256]">{modelLabel}</span>
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (message.status === "error") {
    return (
      <article className="mr-auto max-w-[520px] rounded-2xl border border-red-300/80 bg-[#FEF2F2] p-4 shadow-xs">
        <p className="m-0 font-bold text-[#7F1D1D]">{message.errorMessage}</p>
        <p className="m-0 mt-2 text-sm leading-6 text-[#991B1B]">请调整 prompt 或稍后重试。</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            aria-label="编辑失败请求"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-red-300 bg-white px-3.5 text-sm font-semibold text-[#7F1D1D] transition hover:bg-red-100/70 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            onClick={onEdit}
            type="button"
          >
            <EditIcon className="h-4 w-4" />
            编辑
          </button>
          <button
            aria-label="复制失败请求 Prompt"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-red-300 bg-white px-3.5 text-sm font-semibold text-[#7F1D1D] transition hover:bg-red-100/70 active:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
            onClick={() => void navigator.clipboard?.writeText(message.prompt)}
            type="button"
          >
            <CopyIcon className="h-4 w-4" />
            复制 Prompt
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="group mr-auto w-full max-w-[520px]">
      <button
        aria-label="预览生成图片"
        className="block max-h-[min(42dvh,420px)] min-h-[220px] w-full overflow-hidden rounded-2xl border border-[#DADADB] bg-[#E8E8E9] text-left shadow-xs transition hover:border-[#080808]/45 hover:shadow-[0_10px_28px_rgba(8,8,8,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F4F5]"
        onClick={() => {
          if (message.image?.src) {
            onPreviewImage({ alt: "AI 生成图片预览", src: message.image.src });
          }
        }}
        style={{ aspectRatio: previewAspectRatio }}
        type="button"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="AI 生成图片" className="h-full w-full object-contain" src={message.image?.src} />
      </button>
      <div className="mt-3 flex flex-wrap gap-2 opacity-100 transition md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        <a
          aria-label="下载"
          className="grid h-10 w-10 place-items-center rounded-xl border border-[#DADADB] bg-white text-[#080808] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/45 active:bg-[#DADADB]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
          download={message.image?.filename}
          href={message.image?.downloadSrc ?? message.image?.src ?? "#"}
        >
          <DownloadIcon />
        </a>
        <button
          aria-label="重新生成"
          className="grid h-10 w-10 place-items-center rounded-xl border border-[#DADADB] bg-white text-[#080808] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/45 active:bg-[#DADADB]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
          onClick={onRegenerate}
          type="button"
        >
          <RefreshIcon />
        </button>
        <button
          aria-label="复制 Prompt"
          className="grid h-10 w-10 place-items-center rounded-xl border border-[#DADADB] bg-white text-[#080808] transition hover:border-[#080808]/40 hover:bg-[#DADADB]/45 active:bg-[#DADADB]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
          onClick={() => void navigator.clipboard?.writeText(message.prompt)}
          type="button"
        >
          <CopyIcon />
        </button>
        <button
          aria-label="保存配置"
          className="grid h-10 w-10 place-items-center rounded-xl bg-[#080808] text-[#47C86D] transition hover:bg-[#1C1C1E] active:bg-[#2A2A2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F4F5]"
          onClick={onSaveRecipe}
          type="button"
        >
          <SaveIcon />
        </button>
      </div>
    </article>
  );
}

function formatModelLabel(providerId: string, modelId: string, providerLabels: Record<string, string>) {
  const providerLabel = providerLabels[providerId];
  return providerLabel ? `${providerLabel} · ${modelId}` : modelId;
}

function ImagePreviewDialog({
  image,
  onClose
}: {
  image: ImagePreview;
  onClose: () => void;
}) {
  return (
    <div
      aria-label="图片预览"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-[#080808]/90 p-4 backdrop-blur-xs max-sm:p-3"
      role="dialog"
    >
      <button
        aria-label="关闭预览背景"
        className="absolute inset-0 cursor-zoom-out"
        onClick={onClose}
        type="button"
      />
      <div className="relative z-10 flex max-h-full w-full max-w-6xl flex-col gap-3">
        <div className="flex justify-end">
          <button
            aria-label="关闭预览"
            className="min-h-10 rounded-xl bg-[#DADADB] px-4 text-sm font-semibold text-[#080808] shadow-sm transition hover:bg-white active:bg-[#C6C6C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={onClose}
            type="button"
          >
            关闭
          </button>
        </div>
        <div className="grid max-h-[calc(100dvh-6rem)] place-items-center overflow-hidden rounded-2xl border border-[#DADADB]/16 bg-[#161617]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={image.alt}
            className="max-h-[calc(100dvh-6rem)] max-w-full object-contain"
            src={image.src}
          />
        </div>
      </div>
    </div>
  );
}

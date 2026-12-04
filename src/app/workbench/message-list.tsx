import { useEffect, useState } from "react";
import { computeAspectLabel, deriveTurnTitle, formatTimeShort } from "./helpers";
import {
  CheckIcon,
  CompareIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  RefreshIcon,
  SaveIcon
} from "./icons";
import type { WorkbenchAssistantMessage, WorkbenchMessage, WorkbenchUserMessage } from "./types";

export type LightboxImage = {
  alt: string;
  src: string;
  title?: string;
  subtitle?: string;
};

type MessageListProps = {
  messages: WorkbenchMessage[];
  providerLabels: Record<string, string>;
  compareAId: string | null;
  compareBId: string | null;
  copiedKey: string | null;
  onOpenTemplateCategory: (categoryId: string, title: string) => void;
  onEditUserMessage: (message: WorkbenchUserMessage) => void;
  onEditAssistantMessage: (messageId: string) => void;
  onRegenerate: (messageId: string) => void;
  onRetryError: (messageId: string) => void;
  onCancelGeneration: (messageId: string) => void;
  onSaveRecipe: (messageId: string) => void;
  onToggleCollapse: (messageId: string) => void;
  onPinCompare: (messageId: string) => void;
  onCompareWithSource?: (messageId: string) => void;
  onCopyPrompt: (prompt: string, key: string) => void;
  onImageDimensions?: (messageId: string, width: number, height: number) => void;
  onPreviewImage: (image: LightboxImage) => void;
};

export function MessageList({
  messages,
  providerLabels,
  compareAId,
  compareBId,
  copiedKey,
  onOpenTemplateCategory,
  onEditAssistantMessage,
  onEditUserMessage,
  onRegenerate,
  onRetryError,
  onCancelGeneration,
  onSaveRecipe,
  onToggleCollapse,
  onPinCompare,
  onCompareWithSource,
  onCopyPrompt,
  onImageDimensions,
  onPreviewImage
}: MessageListProps) {
  if (messages.length === 0) {
    return (
      <section className="mx-auto flex min-h-full max-w-[680px] flex-col items-center justify-center px-5 py-10 text-center max-sm:px-3.5 max-sm:py-6">
        <div className="mb-3.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)]">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_0_3px_var(--accent-soft)]"
          />
          <span>自然语言优先 · 临时预览请及时下载</span>
        </div>

        <h1 className="m-0 text-[30px] font-bold leading-tight tracking-[-0.02em] text-[var(--text-primary)] max-sm:text-[26px]">
          今天想生成什么？
        </h1>
        <p className="mt-2.5 max-w-[500px] text-[14.5px] leading-[1.65] text-[var(--text-secondary)] max-sm:text-sm">
          直接描述主体、光影与比例，或从下方场景卡片载入可编辑模板。图片仅供临时预览，生成多版后可一键滑块对比。
        </p>

        <div className="mt-6 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
          <button
            aria-label="电商主图"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left shadow-[var(--shadow-xs)] transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            onClick={() => onOpenTemplateCategory("ecommerce-product", "电商产品模板")}
            type="button"
          >
            <span className="mb-2 inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
              商品与电商 · 3:4
            </span>
            <span className="block text-sm font-bold text-[var(--text-primary)]">电商主图</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--text-secondary)]">
              棚拍冷白或午后暖金逆光，突出材质与构图留白。
            </span>
          </button>

          <button
            aria-label="UI界面"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left shadow-[var(--shadow-xs)] transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            onClick={() => onOpenTemplateCategory("ui-interface", "UI与界面模板")}
            type="button"
          >
            <span className="mb-2 inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
              UI 与界面 · 16:10
            </span>
            <span className="block text-sm font-bold text-[var(--text-primary)]">UI界面</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--text-secondary)]">
              社媒封面、应用界面与清晰信息层级视觉。
            </span>
          </button>

          <button
            aria-label="图生图"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-left shadow-[var(--shadow-xs)] transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            onClick={() => onOpenTemplateCategory("image-edit", "图生图模板")}
            type="button"
          >
            <span className="mb-2 inline-block rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
              参考图改造
            </span>
            <span className="block text-sm font-bold text-[var(--text-primary)]">图生图</span>
            <span className="mt-1 block text-xs leading-relaxed text-[var(--text-secondary)]">
              上传参考图保持构图不变，重塑光影、氛围或局部细节。
            </span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-[840px] flex-col gap-5 px-5 py-5 max-sm:gap-4 max-sm:px-3 max-sm:py-3.5">
      {messages.map((message) =>
        message.role === "user" ? (
          <UserMessage
            copied={copiedKey === `u_${message.id}`}
            key={message.id}
            message={message}
            providerLabels={providerLabels}
            onCopy={() => onCopyPrompt(message.prompt, `u_${message.id}`)}
            onEdit={() => onEditUserMessage(message)}
            onPreviewImage={onPreviewImage}
            onToggle={() => onToggleCollapse(message.id)}
          />
        ) : (
          <AssistantMessage
            copied={copiedKey === `a_${message.id}`}
            key={message.id}
            message={message}
            pinRole={
              compareAId === message.id
                ? "对比 A"
                : compareBId === message.id
                  ? "对比 B"
                  : ""
            }
            providerLabels={providerLabels}
            onCancel={() => onCancelGeneration(message.id)}
            onCompareWithSource={
              onCompareWithSource ? () => onCompareWithSource(message.id) : undefined
            }
            onCopy={() => onCopyPrompt(message.prompt, `a_${message.id}`)}
            onEdit={() => onEditAssistantMessage(message.id)}
            onImageDimensions={onImageDimensions}
            onPinCompare={() => onPinCompare(message.id)}
            onPreviewImage={onPreviewImage}
            onRegenerate={() => onRegenerate(message.id)}
            onRetryError={() => onRetryError(message.id)}
            onSaveRecipe={() => onSaveRecipe(message.id)}
          />
        )
      )}
    </section>
  );
}

function UserMessage({
  message,
  providerLabels,
  copied,
  onCopy,
  onEdit,
  onPreviewImage,
  onToggle
}: {
  message: WorkbenchUserMessage;
  providerLabels: Record<string, string>;
  copied: boolean;
  onCopy: () => void;
  onEdit: () => void;
  onPreviewImage: (image: LightboxImage) => void;
  onToggle: () => void;
}) {
  const isLong = message.prompt.length > 96 || message.prompt.split("\n").length > 3;
  const shortTime = formatTimeShort(message.createdAt);

  return (
    <article className="ml-auto w-[min(100%,620px)] rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-user-bubble)] px-4 py-3.5 text-[var(--text-primary)] shadow-[var(--shadow-xs)] max-sm:px-3.5 max-sm:py-3">
      <p
        className={`m-0 max-w-[66ch] whitespace-pre-wrap break-words text-[14.5px] leading-[1.68] text-[var(--text-primary)] ${
          message.collapsed && isLong ? "prompt-clamp" : ""
        }`}
      >
        {message.prompt}
      </p>

      {message.referencePreviewUrl ? (
        <div className="mt-2.5 inline-flex max-w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-1.5 pl-1.5 pr-2.5">
          <button
            aria-label="预览参考图"
            className="grid h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[var(--bg-mat)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            onClick={() =>
              onPreviewImage({
                alt: "参考图预览",
                src: message.referencePreviewUrl ?? "",
                title: message.referenceFileName || "参考图"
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
          <span
            className="min-w-0 truncate text-xs font-semibold text-[var(--text-primary)]"
            title={message.referenceFileName}
          >
            {message.referenceFileName}
          </span>
        </div>
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
            {message.mode === "image-edit" ? "图生图" : "文生图"}
          </span>
          <span className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
            {formatModelLabel(message.params.provider, message.params.model, providerLabels)}
          </span>
          {shortTime ? <span className="tnum text-[11.5px]">{shortTime}</span> : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {isLong ? (
            <button
              aria-label={message.collapsed ? "展开" : "收起"}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
              onClick={onToggle}
              type="button"
            >
              {message.collapsed ? "展开全文" : "收起"}
            </button>
          ) : null}
          <button
            aria-label="编辑用户消息"
            className="inline-flex min-h-[30px] items-center gap-1 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            onClick={onEdit}
            type="button"
          >
            <EditIcon className="h-3.5 w-3.5" />
            <span>载入编辑</span>
          </button>
          <button
            aria-label="复制 Prompt"
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-[9px] border px-2.5 text-xs font-semibold transition ${
              copied
                ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            }`}
            onClick={onCopy}
            type="button"
          >
            {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
            <span>{copied ? "已复制" : "复制"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function AssistantMessage({
  message,
  providerLabels,
  pinRole,
  copied,
  onCancel,
  onCompareWithSource,
  onCopy,
  onEdit,
  onImageDimensions,
  onPinCompare,
  onPreviewImage,
  onRegenerate,
  onRetryError,
  onSaveRecipe
}: {
  message: WorkbenchAssistantMessage;
  providerLabels: Record<string, string>;
  pinRole: string;
  copied: boolean;
  onCancel: () => void;
  onCompareWithSource?: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onImageDimensions?: (messageId: string, width: number, height: number) => void;
  onPinCompare: () => void;
  onPreviewImage: (image: LightboxImage) => void;
  onRegenerate: () => void;
  onRetryError: () => void;
  onSaveRecipe: () => void;
}) {
  const modelLabel = formatModelLabel(message.params.provider, message.params.model, providerLabels);

  if (message.status === "loading") {
    return (
      <LoadingResultCard
        modelLabel={modelLabel}
        onCancel={onCancel}
        startedAtMs={message.startedAtMs}
      />
    );
  }

  if (message.status === "error") {
    return (
      <article
        className="mr-auto w-full max-w-[580px] rounded-[18px] border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 shadow-[var(--shadow-xs)]"
        role="alert"
      >
        <p className="m-0 text-[14.5px] font-bold text-[var(--danger-text)]">
          {message.errorMessage}
        </p>
        <p className="m-0 mt-1.5 text-[13px] leading-relaxed text-[var(--danger-text)] opacity-90">
          请调整 prompt 或稍后重试。
        </p>
        <div className="mt-3.5 flex flex-wrap gap-2">
          {message.mode === "text-to-image" ? (
            <button
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
              onClick={onRetryError}
              type="button"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>立即重试</span>
            </button>
          ) : null}
          <button
            aria-label="编辑失败请求"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[var(--danger-border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--danger-text)] transition hover:bg-[var(--bg-surface-soft)]"
            onClick={onEdit}
            type="button"
          >
            <EditIcon className="h-3.5 w-3.5" />
            <span>回填编辑</span>
          </button>
          <button
            aria-label="复制失败请求 Prompt"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[var(--danger-border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--danger-text)] transition hover:bg-[var(--bg-surface-soft)]"
            onClick={onCopy}
            type="button"
          >
            {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
            <span>{copied ? "已复制" : "复制 Prompt"}</span>
          </button>
        </div>
      </article>
    );
  }

  const versionBadge =
    message.versionLabel || (message.versionNumber ? `v${message.versionNumber}` : "作品");
  const title = message.title || deriveTurnTitle(message.prompt);
  const aspectLabel =
    message.image?.aspectLabel || computeAspectLabel(message.image?.width, message.image?.height);

  return (
    <article className="mr-auto w-full max-w-[600px] rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-sm)] max-sm:p-2.5">
      {/* 卡片头部：版本标识 + 标题 + 对比徽章 */}
      <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--text-primary)]">
            {versionBadge}
          </span>
          <span className="truncate text-[12.5px] font-medium text-[var(--text-secondary)]">
            {title}
          </span>
        </div>
        {pinRole ? (
          <span className="shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
            {pinRole}
          </span>
        ) : null}
      </div>

      {/* 自适应纵横比画幅舞台 */}
      <button
        aria-label="预览生成图片"
        className="relative inline-block max-w-full overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-mat)] p-0 text-left transition hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        onClick={() => {
          if (message.image?.src) {
            onPreviewImage({
              alt: "AI 生成图片预览",
              src: message.image.src,
              title: `${versionBadge} · ${title}`,
              subtitle: [
                modelLabel,
                message.image.width && message.image.height
                  ? `${message.image.width}×${message.image.height}`
                  : "",
                aspectLabel ? `(${aspectLabel})` : ""
              ]
                .filter(Boolean)
                .join(" · ")
            });
          }
        }}
        type="button"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt="AI 生成图片"
          className="block max-h-[380px] w-auto max-w-full bg-[var(--bg-mat)] object-contain"
          onLoad={(event) => {
            const img = event.currentTarget;
            if (img.naturalWidth > 0 && img.naturalHeight > 0 && onImageDimensions) {
              onImageDimensions(message.id, img.naturalWidth, img.naturalHeight);
            }
          }}
          src={message.image?.src}
        />
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-[#171717]/72 px-2.5 py-1 text-[11.5px] font-semibold text-white backdrop-blur-xs">
          点击放大{aspectLabel ? ` · ${aspectLabel}` : ""}
        </span>
      </button>

      {/* 常驻文字工具栏：下载为主（翡翠绿），其余清晰带文字标签 */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <a
          aria-label="下载"
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-[13px] font-semibold text-white no-underline transition hover:bg-[var(--accent-hover)] active:translate-y-px active:bg-[var(--accent-active)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          download={message.image?.filename}
          href={message.image?.downloadSrc ?? message.image?.src ?? "#"}
        >
          <DownloadIcon className="h-[15px] w-[15px]" />
          <span>下载原图</span>
        </a>

        <button
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
          onClick={onEdit}
          type="button"
        >
          <EditIcon className="h-[14px] w-[14px]" />
          <span>基于此微调</span>
        </button>

        {message.mode === "image-edit" ? (
          message.sourceReference?.src ? (
            <button
              className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 text-[12.5px] font-semibold text-[var(--amber-text)] transition hover:brightness-95"
              onClick={onCompareWithSource}
              title={`与本次提交原图对比${message.sourceReference.fileName ? `：${message.sourceReference.fileName}` : ""}`}
              type="button"
            >
              <CompareIcon className="h-[14px] w-[14px]" />
              <span>对比原图</span>
            </button>
          ) : (
            <button
              className="inline-flex min-h-9 cursor-not-allowed items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 text-[12.5px] font-semibold text-[var(--text-tertiary)] opacity-75"
              disabled
              title="旧记录未保留提交时的上传原图，无法进行原图对比"
              type="button"
            >
              <CompareIcon className="h-[14px] w-[14px]" />
              <span>无原图可对比</span>
            </button>
          )
        ) : null}

        <button
          className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-[12.5px] font-semibold transition ${
            pinRole
              ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
          }`}
          onClick={onPinCompare}
          type="button"
        >
          <CompareIcon className="h-[14px] w-[14px]" />
          <span>{pinRole ? `已加入${pinRole} · 去对比` : "加入对比"}</span>
        </button>

        <button
          aria-label="重新生成"
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
          onClick={onRegenerate}
          type="button"
        >
          <RefreshIcon className="h-[14px] w-[14px]" />
          <span>重新生成</span>
        </button>

        <button
          aria-label="复制 Prompt"
          className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-[12.5px] font-semibold transition ${
            copied
              ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
          }`}
          onClick={onCopy}
          type="button"
        >
          {copied ? <CheckIcon className="h-[14px] w-[14px]" /> : <CopyIcon className="h-[14px] w-[14px]" />}
          <span>{copied ? "已复制" : "复制"}</span>
        </button>

        <button
          aria-label="保存配置"
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
          onClick={onSaveRecipe}
          type="button"
        >
          <SaveIcon className="h-[14px] w-[14px]" />
          <span>存为模板</span>
        </button>
      </div>

      {/* 底部元信息 */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-dashed border-[var(--border-subtle)] pt-2 text-[11.5px] text-[var(--text-tertiary)]">
        <span className="tnum">
          {[
            message.durationSec ? `耗时 ${message.durationSec.toFixed(1)}s` : "",
            message.image?.width && message.image?.height
              ? `尺寸 ${message.image.width}×${message.image.height}${aspectLabel ? ` (${aspectLabel})` : ""}`
              : "",
            modelLabel
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span>临时预览 · 建议及时下载保存</span>
      </div>
    </article>
  );
}

function LoadingResultCard({
  modelLabel,
  startedAtMs,
  onCancel
}: {
  modelLabel: string;
  startedAtMs?: number;
  onCancel: () => void;
}) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const start = startedAtMs ?? Date.now();
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(0, (Date.now() - start) / 1000));
    }, 150);
    return () => window.clearInterval(timer);
  }, [startedAtMs]);

  return (
    <article className="mr-auto w-full max-w-[600px] rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-sm)]">
      <div
        aria-label="图片生成占位状态"
        className="relative flex min-h-[180px] flex-col justify-center gap-3.5 overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-mat)] px-5 py-6"
      >
        <div className="focal-loading-shimmer pointer-events-none absolute inset-0" />

        <div className="relative flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 text-[14.5px] font-bold text-[var(--text-primary)]">
            <span
              aria-hidden="true"
              className="h-[18px] w-[18px] shrink-0 animate-spin rounded-full border-2 border-[var(--accent-border)] border-t-[var(--accent)]"
            />
            <span>AI 正在生成图片...</span>
          </div>
          <span className="font-mono-num shrink-0 text-xs font-bold text-[var(--accent-text)]">
            已等待 {elapsedSec.toFixed(1)}s
          </span>
        </div>

        <div
          aria-hidden="true"
          className="relative h-1.5 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="focal-indeterminate-bar h-full rounded-full bg-[var(--accent)]" />
        </div>

        <p className="relative m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
          正在等待模型服务返回结果，期间可随时取消并恢复输入内容。
        </p>

        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">{modelLabel}</span>
          <button
            className="inline-flex min-h-8 items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            onClick={onCancel}
            type="button"
          >
            取消并恢复输入
          </button>
        </div>
      </div>
    </article>
  );
}

export function ImagePreviewDialog({
  image,
  onClose
}: {
  image: LightboxImage;
  onClose: () => void;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      aria-label="图片预览"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--bg-overlay)] p-4 backdrop-blur-xs max-sm:p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
    >
      <div className="flex max-h-[90dvh] w-full max-w-[880px] flex-col overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-modal)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5 max-sm:px-4">
          <div className="min-w-0">
            <h2 className="m-0 truncate text-base font-bold text-[var(--text-primary)]">
              {image.title || "图片预览"}
            </h2>
            {image.subtitle ? (
              <p className="m-0 mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                {image.subtitle}
              </p>
            ) : null}
          </div>
          <button
            aria-label="关闭预览"
            className="min-h-9 shrink-0 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            onClick={onClose}
            type="button"
          >
            关闭（Esc）
          </button>
        </div>
        <div className="p-4 max-sm:p-3">
          <div className="grid max-h-[calc(88dvh-110px)] place-items-center overflow-hidden rounded-xl bg-[var(--bg-mat)] p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={image.alt}
              className="max-h-[calc(88dvh-126px)] max-w-full rounded-lg object-contain"
              src={image.src}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function formatModelLabel(
  providerId: string,
  modelId: string,
  providerLabels: Record<string, string>
) {
  const providerLabel = providerLabels[providerId];
  return providerLabel ? `${providerLabel} · ${modelId}` : modelId;
}

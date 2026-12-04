import { useEffect, useState } from "react";
import type {
  BuiltinTemplateRecord,
  MineTemplateRecord,
  TemplateCategory,
  TemplateModalState,
  WorkbenchAssistantMessage
} from "./types";
import { usagePercent } from "./helpers";
import { FocalMarkIcon, XIcon } from "./icons";

type ChatSidebarProps = {
  className?: string;
  userLabel: string;
  usageText: string;
  categories: TemplateCategory[];
  builtinTemplates: BuiltinTemplateRecord[];
  mineTemplates: MineTemplateRecord[];
  compareA?: WorkbenchAssistantMessage | null;
  compareB?: WorkbenchAssistantMessage | null;
  sourceCompareCount?: number;
  onOpenCompare: () => void;
  onOpenTemplates: (state: Extract<TemplateModalState, { open: true }>) => void;
  onClose?: () => void;
};

type TemplateListView = "default" | "mine";

export function ChatSidebar({
  className = "flex h-full w-[276px] shrink-0 flex-col overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3.5 text-[var(--text-primary)]",
  userLabel,
  usageText,
  categories,
  builtinTemplates,
  mineTemplates,
  compareA,
  compareB,
  sourceCompareCount = 0,
  onOpenCompare,
  onOpenTemplates,
  onClose
}: ChatSidebarProps) {
  const [templateListView, setTemplateListView] = useState<TemplateListView>("default");
  const [usageOpen, setUsageOpen] = useState(false);

  useEffect(() => {
    if (!usageOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setUsageOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [usageOpen]);

  const categoryCountMap = new Map<string, number>();
  for (const tpl of builtinTemplates) {
    categoryCountMap.set(tpl.category, (categoryCountMap.get(tpl.category) ?? 0) + 1);
  }

  return (
    <aside aria-label="工作台侧边栏" className={className}>
      {/* 品牌锁头 */}
      <div className="flex items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] px-0.5 pb-3 pt-0.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]">
            <FocalMarkIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="m-0 text-[15px] font-bold leading-tight tracking-tight text-[var(--text-primary)]">
              Focal
            </p>
            <p className="m-0 mt-0.5 text-xs leading-tight text-[var(--text-secondary)]">
              AI 生图工作台
            </p>
          </div>
        </div>
        {onClose ? (
          <button
            aria-label="关闭侧边栏面板"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-transparent text-[var(--text-secondary)] transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            onClick={onClose}
            type="button"
          >
            <XIcon className="h-[18px] w-[18px]" />
          </button>
        ) : null}
      </div>

      {/* 结果对比槽位速览 */}
      <section aria-label="结果对比槽位" className="mt-3.5 shrink-0">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
            结果对比槽位
          </h2>
          <button
            className="border-0 bg-transparent p-0 text-[11.5px] font-bold text-[var(--accent-text)] transition hover:underline"
            onClick={onOpenCompare}
            type="button"
          >
            打开对比 →
          </button>
        </div>
        <div className="rounded-[13px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 shadow-[var(--shadow-xs)]">
          <div className="text-xs text-[var(--text-secondary)]">
            {compareA && compareB
              ? sourceCompareCount > 0
                ? `已选 2 版 · 另有 ${sourceCompareCount} 组原图对比`
                : "已选 2 版用于滑块 / 并排对比"
              : sourceCompareCount > 0
                ? `已就绪 ${sourceCompareCount} 组图生图原图对比`
                : "生成 2 张或图生图后可同屏对比"}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[
              { tag: "版本 A", item: compareA },
              { tag: "版本 B", item: compareB }
            ].map((slot) => (
              <div
                className="flex min-w-0 items-center gap-1.5 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-1.5 py-1.5"
                key={slot.tag}
              >
                {slot.item?.image?.src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt={slot.tag}
                    className="h-7 w-7 shrink-0 rounded-md bg-[var(--bg-mat)] object-cover"
                    src={slot.item.image.src}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--bg-mat)] text-[10px] font-bold text-[var(--text-tertiary)]"
                  >
                    {slot.tag.slice(-1)}
                  </span>
                )}
                <div className="min-w-0">
                  <span className="block text-[10px] font-bold text-[var(--accent-text)]">
                    {slot.tag}
                  </span>
                  <span className="block truncate text-[11.5px] font-semibold text-[var(--text-primary)]">
                    {slot.item
                      ? slot.item.versionLabel || `v${slot.item.versionNumber ?? 1}`
                      : "未选择"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 提示词模板库与我的配方 */}
      <section
        aria-label="模板"
        className="mt-3.5 flex min-h-[220px] min-w-0 flex-1 flex-col overflow-hidden"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="m-0 min-w-0 truncate text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-tertiary)]">
            提示词模板
          </h2>
          <span className="tnum shrink-0 text-[11px] font-semibold text-[var(--text-tertiary)]">
            {templateListView === "default"
              ? `${categories.length} 分类`
              : `${mineTemplates.length} 配方`}
          </span>
        </div>

        <div className="mb-2.5 grid min-w-0 shrink-0 grid-cols-2 gap-1 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-[3px]">
          <button
            aria-label="默认"
            aria-pressed={templateListView === "default"}
            className={`min-h-9 min-w-0 rounded-lg px-2.5 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              templateListView === "default"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
            onClick={() => setTemplateListView("default")}
            type="button"
          >
            默认
          </button>
          <button
            aria-label="我的"
            aria-pressed={templateListView === "mine"}
            className={`min-h-9 min-w-0 rounded-lg px-2.5 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
              templateListView === "mine"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
            onClick={() => setTemplateListView("mine")}
            type="button"
          >
            我的{mineTemplates.length > 0 ? ` (${mineTemplates.length})` : ""}
          </button>
        </div>

        <div
          className="template-scrollbar min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto pr-0.5"
          data-template-scroll
        >
          {templateListView === "default" ? (
            <div className="grid min-w-0 gap-1">
              {categories.map((category) => {
                const count = categoryCountMap.get(category.id) ?? 0;
                return (
                  <button
                    aria-label={`打开模板分类 ${category.name}`}
                    className="min-h-10 min-w-0 w-full overflow-hidden rounded-[11px] border border-transparent bg-transparent px-2.5 py-2 text-left transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    key={category.id}
                    onClick={() =>
                      onOpenTemplates({
                        open: true,
                        source: "category",
                        title: `${category.name}模板`,
                        categoryId: category.id
                      })
                    }
                    type="button"
                  >
                    <span className="flex min-w-0 items-center justify-between gap-1.5">
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold leading-snug text-[var(--text-primary)]">
                        {category.name}
                      </span>
                      {count > 0 ? (
                        <span className="tnum shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-1.5 py-0.5 text-[11px] font-semibold leading-none text-[var(--text-tertiary)]">
                          {count}
                        </span>
                      ) : null}
                    </span>
                    {category.description ? (
                      <span className="mt-0.5 block min-w-0 truncate overflow-hidden text-xs font-normal leading-snug text-[var(--text-secondary)]">
                        {category.description}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid min-w-0 gap-1">
              {mineTemplates.length === 0 ? (
                <p className="m-0 min-w-0 overflow-hidden rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] px-3 py-3 text-xs leading-5 text-[var(--text-secondary)]">
                  暂无我的模板
                </p>
              ) : null}
              {mineTemplates.map((template) => (
                <button
                  aria-label={`打开我的模板 ${template.title}`}
                  className="min-h-10 min-w-0 w-full overflow-hidden rounded-[11px] border border-transparent bg-transparent px-2.5 py-2 text-left transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  key={template.id}
                  onClick={() =>
                    onOpenTemplates({
                      open: true,
                      source: "mine",
                      title: "我的模板",
                      preselectId: template.id
                    })
                  }
                  type="button"
                >
                  <span className="flex min-w-0 items-center justify-between gap-1.5">
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {template.title}
                    </span>
                    <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--text-tertiary)]">
                      {template.mode === "image-edit" ? "图生图" : "文生图"}
                    </span>
                  </span>
                  <span className="mt-0.5 block min-w-0 truncate overflow-hidden text-xs font-normal text-[var(--text-secondary)]">
                    {template.provider ? `${template.provider} · ` : ""}
                    {template.model}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 底部账号与用量 */}
      <footer className="mt-3 shrink-0 border-t border-[var(--border-subtle)] pt-3">
        <button
          aria-label="查看今日用量"
          className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-left transition hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          onClick={() => setUsageOpen(true)}
          type="button"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <span className="min-w-0 truncate text-[var(--text-primary)]">{userLabel}</span>
            <span className="tnum shrink-0 text-[var(--accent-text)]">用量</span>
          </div>
          <span
            aria-hidden="true"
            className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--bg-surface-soft)]"
          >
            <span
              className="block h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
              style={{ width: `${usagePercent(usageText)}%` }}
            />
          </span>
          <span className="tnum mt-1.5 block truncate text-[11.5px] text-[var(--text-secondary)]">
            {usageText || "今日尚未生成"}
          </span>
        </button>

        <form action="/auth/logout" method="post">
          <button
            className="mt-2 min-h-9 w-full rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            type="submit"
          >
            退出登录
          </button>
        </form>
      </footer>

      {usageOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[var(--bg-overlay)] px-4 backdrop-blur-xs"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setUsageOpen(false);
            }
          }}
        >
          <div
            aria-label="今日用量"
            aria-modal="true"
            className="w-full max-w-sm overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-modal)]"
            role="dialog"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
              <h2 className="m-0 text-base font-bold text-[var(--text-primary)]">今日用量</h2>
              <button
                className="min-h-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                onClick={() => setUsageOpen(false)}
                type="button"
              >
                关闭
              </button>
            </div>
            <div className="px-5 py-4">
              <p className="m-0 flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)] shadow-[0_0_0_3px_var(--accent-soft)]"
                />
                <span className="tnum">{usageText || "今日尚未生成"}</span>
              </p>
              <p className="m-0 mt-3 text-[13px] leading-6 text-[var(--text-secondary)]">
                GPT Image 系列当前仅统计用量，不做每日额度拦截。
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

import Image from "next/image";
import { useState } from "react";
import type { PublicImageConfig, PublicProviderConfig } from "@/lib/config";
import type {
  GenerationMode,
  GenerationParamsSnapshot,
  MineTemplateRecord,
  TemplateCategory,
  TemplateModalState
} from "./types";
import { usagePercent } from "./helpers";
import { XIcon } from "./icons";

type ChatSidebarProps = {
  className?: string;
  config: PublicImageConfig;
  provider?: PublicProviderConfig;
  mode: GenerationMode;
  params: GenerationParamsSnapshot;
  userLabel: string;
  usageText: string;
  onParamChange: (params: Partial<GenerationParamsSnapshot>) => void;
  categories: TemplateCategory[];
  mineTemplates: MineTemplateRecord[];
  onOpenTemplates: (state: Extract<TemplateModalState, { open: true }>) => void;
  onClose?: () => void;
};

type TemplateListView = "default" | "mine";

export function ChatSidebar({
  className = "flex h-full w-[280px] shrink-0 flex-col overflow-hidden border-r border-[#DADADB]/15 bg-[#080808] px-4 py-4 text-[#DADADB] shadow-[8px_0_32px_rgba(8,8,8,0.18)]",
  config,
  provider,
  mode,
  params,
  userLabel,
  usageText,
  onParamChange,
  categories,
  mineTemplates,
  onOpenTemplates,
  onClose
}: ChatSidebarProps) {
  const [templateListView, setTemplateListView] = useState<TemplateListView>("default");
  const [usageOpen, setUsageOpen] = useState(false);
  const modelOptions =
    provider?.models.filter((item) =>
      mode === "image-edit" ? item.supportsImageToImage : item.supportsTextToImage
    ) ?? [];

  return (
    <aside
      aria-label="工作台侧边栏"
      className={className}
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Image
            alt="Focal"
            className="h-11 w-11 rounded-xl ring-1 ring-[#DADADB]/18"
            height={44}
            priority
            src="/focal-icon-light.png"
            width={44}
          />
          <div className="min-w-0">
            <p className="m-0 text-sm font-bold tracking-tight text-[#F5F5F5]">Focal</p>
            <p className="m-0 text-xs text-[#DADADB]/70">AI 生图工作台</p>
          </div>
        </div>
        {onClose ? (
          <button
            aria-label="关闭侧边栏面板"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#DADADB] transition hover:bg-[#DADADB]/12 hover:text-white active:bg-[#DADADB]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            onClick={onClose}
            type="button"
          >
            <XIcon />
          </button>
        ) : null}
      </div>

      <section className="shrink-0 rounded-2xl border border-[#DADADB]/14 bg-[#DADADB]/[0.05] p-3">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <h2 className="m-0 text-xs font-semibold tracking-wider text-[#DADADB]/80">设置</h2>
        </div>

        <div className="grid gap-2.5">
          <label className="grid gap-1.5 text-xs font-semibold text-[#DADADB]/85">
            <span>供应商</span>
            <select
              aria-label="供应商"
              className="min-h-10 min-w-0 w-full max-w-full truncate rounded-xl border border-[#DADADB]/16 bg-[#131314] px-3 text-sm text-[#F5F5F5] transition hover:border-[#DADADB]/32 focus:border-[#47C86D] focus:outline-none focus:ring-2 focus:ring-[#47C86D]/30"
              onChange={(event) => onParamChange({ provider: event.target.value })}
              value={params.provider}
            >
              {config.providers.map((item) => (
                <option className="bg-[#131314] text-[#F5F5F5]" key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-[#DADADB]/85">
            <span>模型</span>
            <select
              aria-label="模型"
              className="min-h-10 min-w-0 w-full max-w-full truncate rounded-xl border border-[#DADADB]/16 bg-[#131314] px-3 text-sm text-[#F5F5F5] transition hover:border-[#DADADB]/32 focus:border-[#47C86D] focus:outline-none focus:ring-2 focus:ring-[#47C86D]/30"
              onChange={(event) => onParamChange({ model: event.target.value })}
              value={params.model}
            >
              {modelOptions.map((item) => (
                <option className="bg-[#131314] text-[#F5F5F5]" key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section
        aria-label="模板"
        className="mt-4 flex min-h-[220px] min-w-0 flex-1 flex-col overflow-hidden"
      >
        <h2 className="mb-2 min-w-0 truncate text-xs font-semibold tracking-wider text-[#DADADB]/80">
          模板
        </h2>
        <div className="mb-2.5 grid min-w-0 shrink-0 grid-cols-2 gap-1.5 rounded-xl border border-[#DADADB]/12 bg-[#DADADB]/[0.05] p-1">
          <button
            aria-pressed={templateListView === "default"}
            className={`min-h-9 min-w-0 rounded-lg px-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] ${
              templateListView === "default"
                ? "bg-[#DADADB] text-[#080808] shadow-xs"
                : "text-[#DADADB]/78 hover:bg-[#DADADB]/10 hover:text-white active:bg-[#DADADB]/16"
            }`}
            onClick={() => setTemplateListView("default")}
            type="button"
          >
            默认
          </button>
          <button
            aria-pressed={templateListView === "mine"}
            className={`min-h-9 min-w-0 rounded-lg px-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] ${
              templateListView === "mine"
                ? "bg-[#DADADB] text-[#080808] shadow-xs"
                : "text-[#DADADB]/78 hover:bg-[#DADADB]/10 hover:text-white active:bg-[#DADADB]/16"
            }`}
            onClick={() => setTemplateListView("mine")}
            type="button"
          >
            我的
          </button>
        </div>
        <div
          className="template-scrollbar template-scrollbar-dark min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto pr-1"
          data-template-scroll
        >
          {templateListView === "default" ? (
            <div className="grid min-w-0 gap-1.5">
              {categories.map((category) => (
                <button
                  aria-label={`打开模板分类 ${category.name}`}
                  className="min-h-10 min-w-0 w-full overflow-hidden rounded-xl border border-transparent px-2.5 py-2 text-left text-sm font-semibold text-[#DADADB] transition hover:border-[#DADADB]/12 hover:bg-[#DADADB]/[0.08] hover:text-white active:bg-[#DADADB]/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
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
                  <span className="block min-w-0 truncate overflow-hidden">{category.name}</span>
                  {category.description ? (
                    <span className="mt-0.5 block min-w-0 truncate overflow-hidden text-xs font-normal text-[#DADADB]/65">
                      {category.description}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid min-w-0 gap-1.5">
              {mineTemplates.length === 0 ? (
                <p className="m-0 min-w-0 overflow-hidden rounded-xl border border-dashed border-[#DADADB]/18 bg-[#DADADB]/[0.04] px-3 py-3 text-sm leading-5 text-[#DADADB]/72">
                  暂无我的模板
                </p>
              ) : null}
              {mineTemplates.map((template) => (
                <button
                  aria-label={`打开我的模板 ${template.title}`}
                  className="min-h-10 min-w-0 w-full overflow-hidden rounded-xl border border-transparent px-2.5 py-2 text-left text-sm font-semibold text-[#DADADB] transition hover:border-[#DADADB]/12 hover:bg-[#DADADB]/[0.08] hover:text-white active:bg-[#DADADB]/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
                  key={template.id}
                  onClick={() =>
                    onOpenTemplates({
                      open: true,
                      source: "mine",
                      title: "我的模板"
                    })
                  }
                  type="button"
                >
                  <span className="block min-w-0 truncate overflow-hidden">{template.title}</span>
                  <span className="mt-0.5 block min-w-0 truncate overflow-hidden text-xs font-normal text-[#DADADB]/65">
                    {template.provider ? `${template.provider} · ` : ""}
                    {template.model}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mt-4 shrink-0 border-t border-[#DADADB]/14 pt-3">
        <p className="m-0 truncate text-sm font-semibold text-[#F5F5F5]">{userLabel}</p>
        <button
          aria-label="查看今日用量"
          className="mt-2 block w-full rounded-xl px-1.5 py-1.5 text-left transition hover:bg-[#DADADB]/[0.07] active:bg-[#DADADB]/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
          onClick={() => setUsageOpen(true)}
          type="button"
        >
          <span className="block h-2 overflow-hidden rounded-full bg-[#DADADB]/15">
            <span
              className="block h-full rounded-full bg-[#47C86D] transition-[width] duration-300"
              style={{ width: `${usagePercent(usageText)}%` }}
            />
          </span>
          <span className="mt-2 block truncate text-xs text-[#DADADB]/75">
            {usageText || "今日尚未生成"}
          </span>
        </button>
        <form action="/auth/logout" method="post">
          <button
            className="mt-2.5 min-h-10 w-full rounded-xl border border-[#DADADB]/18 bg-[#DADADB]/[0.04] px-3 text-sm font-semibold text-[#DADADB] transition hover:border-[#DADADB]/34 hover:bg-[#DADADB]/12 hover:text-white active:bg-[#DADADB]/18 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
            type="submit"
          >
            退出
          </button>
        </form>
      </section>

      {usageOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#080808]/75 px-4 backdrop-blur-xs">
          <div
            aria-label="今日用量"
            aria-modal="true"
            className="w-full max-w-sm rounded-2xl border border-[#DADADB]/18 bg-[#101011] p-5 text-[#DADADB] shadow-[0_24px_64px_rgba(8,8,8,0.65)]"
            role="dialog"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-base font-bold text-[#F5F5F5]">今日用量</h2>
              <button
                className="min-h-9 rounded-lg border border-[#DADADB]/16 px-3 text-sm font-semibold text-[#DADADB] transition hover:bg-[#DADADB]/12 hover:text-white active:bg-[#DADADB]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
                onClick={() => setUsageOpen(false)}
                type="button"
              >
                关闭
              </button>
            </div>
            <p className="m-0 mt-4 flex items-center gap-2 text-sm font-semibold text-[#F5F5F5]">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[#47C86D]" />
              <span>{usageText || "今日尚未生成"}</span>
            </p>
            <p className="m-0 mt-3 text-sm leading-6 text-[#DADADB]/75">
              GPT Image 系列当前仅统计用量，不做每日额度拦截。
            </p>
          </div>
        </div>
      ) : null}
    </aside>
  );
}

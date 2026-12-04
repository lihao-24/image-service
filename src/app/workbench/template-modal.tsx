import { useEffect, useMemo, useState } from "react";
import { renderPromptTemplate } from "@/lib/prompt-templates";
import {
  filterTemplates,
  readInitialVariableValues,
  readTemplateParams,
  toBuiltinPromptTemplate
} from "./helpers";
import type {
  GenerationMode,
  GenerationParamsSnapshot,
  TemplateLibrary,
  TemplateModalState,
  TemplateRecord
} from "./types";

type TemplateModalProps = {
  library: TemplateLibrary | null;
  modal: TemplateModalState;
  currentParams: GenerationParamsSnapshot;
  onClose: () => void;
  onUseTemplate: (payload: {
    prompt: string;
    mode: GenerationMode;
    params: GenerationParamsSnapshot;
  }) => void;
};

export function TemplateModal({
  library,
  modal,
  currentParams,
  onClose,
  onUseTemplate
}: TemplateModalProps) {
  const [query, setQuery] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateRecord | null>(null);
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const templates = useMemo(() => filterTemplates(library, modal, query), [library, modal, query]);

  const activeTemplate = useMemo(() => {
    if (selectedTemplate && templates.some((item) => item.id === selectedTemplate.id)) {
      return selectedTemplate;
    }
    if (modal.open && modal.preselectId) {
      const preselected = templates.find((item) => item.id === modal.preselectId);
      if (preselected) {
        return preselected;
      }
    }
    return templates[0] ?? null;
  }, [modal, selectedTemplate, templates]);

  useEffect(() => {
    if (!modal.open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modal.open, onClose]);

  const effectiveVariableValues = useMemo(() => {
    if (!activeTemplate || activeTemplate.source !== "builtin") {
      return {};
    }
    const defaults = readInitialVariableValues(activeTemplate);
    if (selectedTemplate?.id === activeTemplate.id) {
      return { ...defaults, ...variableValues };
    }
    return defaults;
  }, [activeTemplate, selectedTemplate?.id, variableValues]);

  const livePreviewPrompt = useMemo(() => {
    if (!activeTemplate) {
      return "";
    }
    if (activeTemplate.source !== "builtin") {
      return activeTemplate.prompt;
    }
    const rendered = renderPromptTemplate(
      toBuiltinPromptTemplate(activeTemplate),
      effectiveVariableValues
    );
    if (rendered.ok) {
      return rendered.prompt;
    }
    return activeTemplate.prompt.replace(/\{\{([^}]+)\}\}/g, (_, key: string) => {
      const val = (effectiveVariableValues[key] ?? "").trim();
      return val || `【${key}】`;
    });
  }, [activeTemplate, effectiveVariableValues]);

  if (!modal.open) {
    return null;
  }

  function selectTemplate(template: TemplateRecord) {
    setSelectedTemplate(template);
    setVariableValues(readInitialVariableValues(template));
    setError("");
  }

  function useTemplate() {
    if (!activeTemplate) {
      setError("请先选择一个模板。");
      return;
    }

    const rendered =
      activeTemplate.source === "builtin"
        ? renderPromptTemplate(toBuiltinPromptTemplate(activeTemplate), effectiveVariableValues)
        : { ok: true as const, prompt: activeTemplate.prompt };

    if (!rendered.ok) {
      setError(rendered.message);
      return;
    }

    onUseTemplate({
      prompt: rendered.prompt,
      mode: activeTemplate.mode,
      params: readTemplateParams(activeTemplate, currentParams)
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[var(--bg-overlay)] p-4 backdrop-blur-xs max-md:items-start max-md:overflow-y-auto max-sm:p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        aria-label={modal.title}
        aria-modal="true"
        className="grid max-h-[86dvh] w-full max-w-5xl grid-cols-[minmax(0,0.9fr)_minmax(320px,0.75fr)] overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-modal)] max-md:max-h-none max-md:grid-cols-1 max-md:overflow-visible"
        role="dialog"
      >
        <div className="min-h-0 border-r border-[var(--border-subtle)] p-5 max-md:border-b max-md:border-r-0 max-sm:p-4">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="m-0 break-words text-[18px] font-bold tracking-tight text-[var(--text-primary)]">
                {modal.title}
              </h2>
              <p className="m-0 mt-1 text-xs text-[var(--text-secondary)]">
                选用模板只会填入提示词与模式，不会自动发起生成。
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

          <label className="grid gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>搜索模板</span>
            <input
              className="min-h-10 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题、标签或 prompt"
              value={query}
            />
          </label>

          <div className="template-scrollbar mt-4 grid max-h-[52dvh] gap-2 overflow-auto pr-1">
            {templates.length === 0 ? (
              <p className="m-0 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] p-4 text-sm leading-6 text-[var(--text-secondary)]">
                暂无匹配模板。换个关键词试试，或从左侧选择其他分类。
              </p>
            ) : null}
            {templates.map((template) => (
              <button
                aria-label={template.title}
                className={`min-w-0 rounded-xl border p-3.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                  activeTemplate?.id === template.id
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                }`}
                key={template.id}
                onClick={() => selectTemplate(template)}
                type="button"
              >
                <span className="block min-w-0 truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                  {template.title}
                </span>
                <span className="mt-1 block text-xs text-[var(--text-secondary)]">
                  {template.category_name} · {template.mode === "image-edit" ? "图生图" : "文生图"}
                </span>
                {template.tags.length > 0 ? (
                  <span className="mt-1.5 block text-[11.5px] font-semibold text-[var(--text-tertiary)]">
                    {template.tags.slice(0, 3).join(" / ")}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        <div className="template-scrollbar flex min-h-0 flex-col justify-between overflow-auto p-5 max-sm:p-4">
          <div>
            {activeTemplate ? (
              <>
                <h3 className="m-0 break-words text-base font-bold tracking-tight text-[var(--text-primary)]">
                  {activeTemplate.title}
                </h3>
                <p className="template-scrollbar mt-3 max-h-36 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3 text-[13px] leading-relaxed text-[var(--text-primary)]">
                  {livePreviewPrompt}
                </p>

                {activeTemplate.source === "builtin" && activeTemplate.variables.length > 0 ? (
                  <div className="mt-4 grid gap-3">
                    {activeTemplate.variables.map((variable) => (
                      <label
                        className="grid gap-1.5 text-xs font-semibold text-[var(--text-primary)]"
                        key={variable.key}
                      >
                        <span>
                          {variable.label}
                          {variable.required ? " *" : ""}
                        </span>
                        <input
                          aria-label={variable.label}
                          className="min-h-10 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:bg-[var(--bg-surface)] focus:outline-none"
                          maxLength={variable.maxLength}
                          onChange={(event) => {
                            const nextVal = event.target.value;
                            if (selectedTemplate?.id !== activeTemplate.id) {
                              setSelectedTemplate(activeTemplate);
                              setVariableValues({
                                ...readInitialVariableValues(activeTemplate),
                                [variable.key]: nextVal
                              });
                            } else {
                              setVariableValues((current) => ({
                                ...current,
                                [variable.key]: nextVal
                              }));
                            }
                          }}
                          placeholder={variable.placeholder}
                          value={effectiveVariableValues[variable.key] ?? ""}
                        />
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3 text-xs text-[var(--text-secondary)]">
                    我的模板会直接套用保存时的 prompt 和参数。
                  </p>
                )}
              </>
            ) : (
              <p className="m-0 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-soft)] p-4 text-sm text-[var(--text-secondary)]">
                请选择一个模板。
              </p>
            )}

            {error ? (
              <p className="mt-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--danger-text)]">
                {error}
              </p>
            ) : null}
          </div>

          <div className="mt-5 flex justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <button
              className="min-h-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
              onClick={onClose}
              type="button"
            >
              取消
            </button>
            <button
              className="min-h-9 rounded-[10px] bg-[var(--accent)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)] disabled:cursor-not-allowed disabled:opacity-45"
              disabled={!activeTemplate}
              onClick={useTemplate}
              type="button"
            >
              使用模板
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

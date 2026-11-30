import { useMemo, useState } from "react";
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

  if (!modal.open) {
    return null;
  }

  function selectTemplate(template: TemplateRecord) {
    setSelectedTemplate(template);
    setVariableValues(readInitialVariableValues(template));
    setError("");
  }

  function useTemplate() {
    if (!selectedTemplate) {
      setError("请先选择一个模板。");
      return;
    }

    const rendered =
      selectedTemplate.source === "builtin"
        ? renderPromptTemplate(toBuiltinPromptTemplate(selectedTemplate), variableValues)
        : { ok: true as const, prompt: selectedTemplate.prompt };

    if (!rendered.ok) {
      setError(rendered.message);
      return;
    }

    onUseTemplate({
      prompt: rendered.prompt,
      mode: selectedTemplate.mode,
      params: readTemplateParams(selectedTemplate, currentParams)
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#080808]/60 p-4 backdrop-blur-xs max-md:items-start max-md:overflow-y-auto max-sm:p-3">
      <div
        aria-label={modal.title}
        aria-modal="true"
        className="grid max-h-[86dvh] w-full max-w-5xl grid-cols-[minmax(0,0.9fr)_minmax(320px,0.7fr)] overflow-hidden rounded-2xl border border-[#DADADB] bg-[#F8F8F9] text-[#080808] shadow-[0_28px_80px_rgba(8,8,8,0.28)] max-md:max-h-none max-md:grid-cols-1 max-md:overflow-visible"
        role="dialog"
      >
        <div className="min-h-0 border-r border-[#DADADB] p-5 max-md:border-b max-md:border-r-0 max-sm:p-4">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="m-0 break-words text-xl font-bold tracking-tight text-[#080808]">
                {modal.title}
              </h2>
              <p className="m-0 mt-1 text-sm text-[#525256]">使用模板只会填入 prompt 和参数。</p>
            </div>
            <button
              className="min-h-9 shrink-0 rounded-xl border border-[#DADADB] bg-white px-3 text-sm font-semibold text-[#080808] transition hover:border-[#080808]/35 hover:bg-[#DADADB]/45 active:bg-[#DADADB]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D]"
              onClick={onClose}
              type="button"
            >
              关闭
            </button>
          </div>

          <label className="grid gap-2 text-sm font-semibold text-[#080808]">
            <span>搜索模板</span>
            <input
              className="min-h-11 rounded-xl border border-[#DADADB] bg-white px-3.5 text-sm text-[#080808] placeholder:text-[#6E6E73] transition hover:border-[#080808]/35 focus:border-[#080808] focus:outline-none focus:ring-4 focus:ring-[#47C86D]/25"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题、标签或 prompt"
              value={query}
            />
          </label>

          <div className="template-scrollbar mt-4 grid max-h-[52dvh] gap-2 overflow-auto pr-1">
            {templates.length === 0 ? (
              <p className="m-0 rounded-xl border border-dashed border-[#DADADB] bg-[#EFEFF0] p-4 text-sm leading-6 text-[#525256]">
                暂无匹配模板。换个关键词试试，或从左侧选择其他分类。
              </p>
            ) : null}
            {templates.map((template) => (
              <button
                aria-label={template.title}
                className={`min-w-0 rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#47C86D] ${
                  selectedTemplate?.id === template.id
                    ? "border-[#080808] bg-[#DADADB]/45 shadow-[inset_3px_0_0_#47C86D]"
                    : "border-[#DADADB] bg-white hover:border-[#080808]/35 hover:bg-[#EFEFF0]"
                }`}
                key={template.id}
                onClick={() => selectTemplate(template)}
                type="button"
              >
                <span className="block min-w-0 truncate font-bold text-[#080808]">
                  {template.title}
                </span>
                <span className="mt-1 block text-sm text-[#525256]">
                  {template.category_name} · {template.mode === "image-edit" ? "图生图" : "文生图"}
                </span>
                <span className="mt-2 block text-xs font-semibold text-[#525256]">
                  {template.tags.slice(0, 3).join(" / ")}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="template-scrollbar min-h-0 overflow-auto p-5 max-sm:p-4">
          {selectedTemplate ? (
            <>
              <h3 className="m-0 break-words text-lg font-bold tracking-tight text-[#080808]">
                {selectedTemplate.title}
              </h3>
              <p className="template-scrollbar mt-3 max-h-32 overflow-auto rounded-xl border border-[#DADADB] bg-[#EFEFF0] p-3 text-sm leading-6 text-[#27272A]">
                {selectedTemplate.prompt}
              </p>

              {selectedTemplate.source === "builtin" && selectedTemplate.variables.length > 0 ? (
                <div className="mt-4 grid gap-3">
                  {selectedTemplate.variables.map((variable) => (
                    <label
                      className="grid gap-2 text-sm font-semibold text-[#080808]"
                      key={variable.key}
                    >
                      <span>
                        {variable.label}
                        {variable.required ? " *" : ""}
                      </span>
                      <input
                        aria-label={variable.label}
                        className="min-h-11 rounded-xl border border-[#DADADB] bg-white px-3.5 text-sm text-[#080808] placeholder:text-[#6E6E73] transition hover:border-[#080808]/35 focus:border-[#080808] focus:outline-none focus:ring-4 focus:ring-[#47C86D]/25"
                        maxLength={variable.maxLength}
                        onChange={(event) =>
                          setVariableValues((current) => ({
                            ...current,
                            [variable.key]: event.target.value
                          }))
                        }
                        placeholder={variable.placeholder}
                        value={variableValues[variable.key] ?? ""}
                      />
                    </label>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-[#DADADB] bg-[#EFEFF0] p-3 text-sm text-[#525256]">
                  我的模板会直接套用保存时的 prompt 和参数。
                </p>
              )}
            </>
          ) : (
            <p className="m-0 rounded-xl border border-dashed border-[#DADADB] bg-[#EFEFF0] p-4 text-sm text-[#525256]">
              请选择一个模板。
            </p>
          )}

          {error ? (
            <p className="mt-3 rounded-xl border border-red-300 bg-[#FEF2F2] px-3 py-2 text-sm font-semibold text-[#991B1B]">
              {error}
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
              disabled={!selectedTemplate}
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

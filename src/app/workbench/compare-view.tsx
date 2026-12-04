import { useRef, useState } from "react";
import { computeAspectLabel, computeClauseDiff, deriveTurnTitle } from "./helpers";
import { DownloadIcon, EditIcon, SwapIcon } from "./icons";
import type { CompareMode, WorkbenchAssistantMessage } from "./types";

type CompareLayout = "slider" | "side";

type ComparePane = {
  key: string;
  roleBadge: string;
  sliderBadge: string;
  rangeLabel: string;
  title: string;
  subtitle?: string;
  src: string;
  alt: string;
  aspect?: string;
  width?: number;
  height?: number;
  downloadHref?: string;
  downloadFilename?: string;
  onEdit?: () => void;
  onImageLoad?: (width: number, height: number) => void;
  onImageError?: () => void;
  badgeTone: "accent" | "source";
  footerNote?: string;
};

type CompareViewProps = {
  items: WorkbenchAssistantMessage[];
  compareMode?: CompareMode;
  compareAId: string | null;
  compareBId: string | null;
  sourceCompareId?: string | null;
  providerLabels: Record<string, string>;
  onChangeCompareMode?: (mode: CompareMode) => void;
  onSelectA: (id: string) => void;
  onSelectB: (id: string) => void;
  onSelectSourceTarget?: (id: string) => void;
  onSwap: () => void;
  onEditMessage: (id: string) => void;
  onBackToStream: () => void;
  onSourceReferenceDimensions?: (messageId: string, width: number, height: number) => void;
  onPreviewImage?: (image: { alt: string; src: string; title?: string; subtitle?: string }) => void;
};

export function CompareView({
  items,
  compareMode: controlledCompareMode,
  compareAId,
  compareBId,
  sourceCompareId: controlledSourceCompareId,
  providerLabels,
  onChangeCompareMode,
  onSelectA,
  onSelectB,
  onSelectSourceTarget,
  onSwap,
  onEditMessage,
  onBackToStream,
  onSourceReferenceDimensions,
  onPreviewImage
}: CompareViewProps) {
  const [uncontrolledMode, setUncontrolledMode] = useState<CompareMode>("versions");
  const [uncontrolledSourceId, setUncontrolledSourceId] = useState<string | null>(null);
  const [layout, setLayout] = useState<CompareLayout>("slider");
  const [sliderPercent, setSliderPercent] = useState(50);
  const [swapSourceOrder, setSwapSourceOrder] = useState(false);
  const [failedSourceKeys, setFailedSourceKeys] = useState<Record<string, true>>({});

  const compareMode = controlledCompareMode ?? uncontrolledMode;
  const sourceCompareId = controlledSourceCompareId ?? uncontrolledSourceId;

  function setCompareMode(nextMode: CompareMode) {
    if (onChangeCompareMode) {
      onChangeCompareMode(nextMode);
    } else {
      setUncontrolledMode(nextMode);
    }
  }

  function setSourceTarget(id: string) {
    if (onSelectSourceTarget) {
      onSelectSourceTarget(id);
    } else {
      setUncontrolledSourceId(id);
    }
  }

  const imageEditItems = items.filter((item) => item.mode === "image-edit");
  const sourceComparableItems = imageEditItems.filter((item) => Boolean(item.sourceReference?.src));

  const activeSourceTurn =
    imageEditItems.find((item) => item.id === sourceCompareId) ??
    sourceComparableItems[sourceComparableItems.length - 1] ??
    imageEditItems[imageEditItems.length - 1] ??
    null;

  const canCompareVersions = items.length >= 2;

  const modeSwitcher = (
    <div
      aria-label="对比模式"
      className="inline-flex gap-1 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-[3px]"
      role="tablist"
    >
      <button
        aria-selected={compareMode === "versions"}
        className={`min-h-8 rounded-lg px-3 text-xs font-semibold transition ${
          compareMode === "versions"
            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        }`}
        onClick={() => setCompareMode("versions")}
        role="tab"
        type="button"
      >
        版本对比
      </button>
      <button
        aria-selected={compareMode === "source"}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
          compareMode === "source"
            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        }`}
        onClick={() => setCompareMode("source")}
        role="tab"
        type="button"
      >
        <span>原图对比</span>
        {sourceComparableItems.length > 0 ? (
          <span className="tnum rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[var(--accent-text)]">
            {sourceComparableItems.length}
          </span>
        ) : null}
      </button>
    </div>
  );

  const layoutSwitcher = (
    <div
      aria-label="对比显示方式"
      className="inline-flex gap-1 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-[3px]"
      role="tablist"
    >
      <button
        aria-selected={layout === "slider"}
        className={`min-h-8 rounded-lg px-3 text-xs font-semibold transition ${
          layout === "slider"
            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        }`}
        onClick={() => setLayout("slider")}
        role="tab"
        type="button"
      >
        滑块叠图
      </button>
      <button
        aria-selected={layout === "side"}
        className={`min-h-8 rounded-lg px-3 text-xs font-semibold transition ${
          layout === "side"
            ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        }`}
        onClick={() => setLayout("side")}
        role="tab"
        type="button"
      >
        并排对比
      </button>
    </div>
  );

  if (compareMode === "source") {
    if (!activeSourceTurn) {
      return (
        <section
          aria-label="结果对比工作台"
          className="mx-auto flex w-full max-w-[980px] flex-col gap-4 px-5 py-5 max-sm:px-3 max-sm:py-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[var(--shadow-xs)]">
            {modeSwitcher}
            <button
              className="inline-flex min-h-8 items-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
              onClick={onBackToStream}
              type="button"
            >
              返回创作流
            </button>
          </div>

          <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-10 text-center shadow-[var(--shadow-sm)]">
            <h2 className="m-0 text-lg font-bold text-[var(--text-primary)]">
              暂无图生图结果可对比原图
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--text-secondary)]">
              在创作流切换到「图生图」上传参考图并生成结果后，即可将每个成功结果与该次提交时的真实上传原图进行滑块叠图或并排对比。
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]"
                onClick={onBackToStream}
                type="button"
              >
                返回创作流
              </button>
              {canCompareVersions ? (
                <button
                  className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                  onClick={() => setCompareMode("versions")}
                  type="button"
                >
                  切换到版本对比
                </button>
              ) : null}
            </div>
          </div>
        </section>
      );
    }

    const turnIndex = items.indexOf(activeSourceTurn);
    const turnLabel = formatVersionLabel(activeSourceTurn, turnIndex + 1);
    const turnTitle = activeSourceTurn.title || deriveTurnTitle(activeSourceTurn.prompt);
    const sourceRef = activeSourceTurn.sourceReference;
    const sourceErrorKey = `${activeSourceTurn.id}:${sourceRef?.src ?? ""}`;
    const hasUsableSource = Boolean(sourceRef?.src) && !failedSourceKeys[sourceErrorKey];

    const originalFileName = sourceRef?.fileName || "已上传原图";
    const originalAspect =
      sourceRef?.aspectLabel || computeAspectLabel(sourceRef?.width, sourceRef?.height);
    const resultAspect =
      activeSourceTurn.image?.aspectLabel ||
      computeAspectLabel(activeSourceTurn.image?.width, activeSourceTurn.image?.height);

    const modelLabel = formatModelLabel(
      activeSourceTurn.params.provider,
      activeSourceTurn.params.model,
      providerLabels
    );

    const originalPane: ComparePane = {
      key: `source-original-${activeSourceTurn.id}`,
      roleBadge: "上传原图",
      sliderBadge: "上传原图",
      rangeLabel: "上传原图",
      title: originalFileName,
      subtitle: "本次提交原图 · 仅当前会话本地临时预览",
      src: sourceRef?.src ?? "",
      alt: `上传原图 · ${originalFileName}`,
      aspect: originalAspect,
      width: sourceRef?.width,
      height: sourceRef?.height,
      badgeTone: "source",
      onImageLoad: (width, height) => {
        onSourceReferenceDimensions?.(activeSourceTurn.id, width, height);
      },
      onImageError: () => {
        setFailedSourceKeys((current) => ({ ...current, [sourceErrorKey]: true }));
      },
      footerNote: `已绑定 ${turnLabel} 提交时的真实上传原图，换图或清空输入不会变更`
    };

    const resultPane: ComparePane = {
      key: `source-result-${activeSourceTurn.id}`,
      roleBadge: "生成结果",
      sliderBadge: `生成结果 · ${turnLabel}`,
      rangeLabel: `生成结果 (${turnLabel})`,
      title: `${turnLabel} · ${turnTitle}`,
      subtitle: modelLabel,
      src: activeSourceTurn.image?.src ?? "",
      alt: `生成结果 · ${turnTitle}`,
      aspect: resultAspect,
      width: activeSourceTurn.image?.width,
      height: activeSourceTurn.image?.height,
      downloadHref: activeSourceTurn.image?.downloadSrc ?? activeSourceTurn.image?.src ?? "#",
      downloadFilename: activeSourceTurn.image?.filename,
      onEdit: () => onEditMessage(activeSourceTurn.id),
      badgeTone: "accent"
    };

    const leftPane = swapSourceOrder ? resultPane : originalPane;
    const rightPane = swapSourceOrder ? originalPane : resultPane;

    return (
      <section
        aria-label="结果对比工作台"
        className="mx-auto flex w-full max-w-[980px] flex-col gap-4 px-5 py-5 max-sm:px-3 max-sm:py-4"
      >
        {/* 对比控制条 */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[var(--shadow-xs)]">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {modeSwitcher}

            <label className="inline-flex min-w-0 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold">
              <span className="shrink-0 text-[var(--accent-text)]">图生图结果</span>
              <select
                aria-label="选择图生图结果"
                className="max-w-[240px] truncate border-0 bg-transparent text-xs font-semibold text-[var(--text-primary)] outline-none max-sm:max-w-[165px]"
                onChange={(event) => setSourceTarget(event.target.value)}
                value={activeSourceTurn.id}
              >
                {imageEditItems.map((item) => {
                  const idx = items.indexOf(item);
                  const version = formatVersionLabel(item, idx + 1);
                  const title = item.title || deriveTurnTitle(item.prompt);
                  const sourceTag = item.sourceReference?.src
                    ? item.sourceReference.fileName || "已绑定原图"
                    : "无原图";
                  return (
                    <option
                      className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                      key={item.id}
                      value={item.id}
                    >
                      {version} · {title}（{sourceTag}）
                    </option>
                  );
                })}
              </select>
            </label>

            {hasUsableSource ? (
              <button
                aria-label="交换原图与生成结果"
                className="inline-flex min-h-8 items-center gap-1 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                onClick={() => setSwapSourceOrder((current) => !current)}
                title="交换左右展示位置"
                type="button"
              >
                <SwapIcon className="h-3.5 w-3.5" />
                <span>交换位置</span>
              </button>
            ) : null}
          </div>

          {hasUsableSource ? layoutSwitcher : null}
        </div>

        {/* 舞台或旧记录无原图降级提示 */}
        {hasUsableSource ? (
          <CompareStage
            layout={layout}
            leftPane={leftPane}
            onPreviewImage={onPreviewImage}
            onSliderChange={setSliderPercent}
            rightPane={rightPane}
            sliderPercent={sliderPercent}
          />
        ) : (
          <div
            className="rounded-[20px] border border-[var(--amber-border)] bg-[var(--bg-surface)] px-5 py-8 text-center shadow-[var(--shadow-sm)]"
            role="status"
          >
            <span className="inline-flex items-center rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--amber-text)]">
              {turnLabel} · 原图未保留
            </span>
            <h2 className="m-0 mt-3 text-base font-bold text-[var(--text-primary)]">
              该次图生图记录没有可用的上传原图
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--text-secondary)]">
              上传原图仅在提交时绑定于当前浏览器会话内存（不入库、不写入本地存储）。旧记录或原图临时引用已释放的结果暂不支持原图对比，系统不会将其误配为当前输入框中的其他参考图。
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {sourceComparableItems.length > 0 ? (
                <button
                  className="inline-flex min-h-9 items-center justify-center rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
                  onClick={() =>
                    setSourceTarget(sourceComparableItems[sourceComparableItems.length - 1].id)
                  }
                  type="button"
                >
                  查看可对比原图的最新结果
                </button>
              ) : null}
              {canCompareVersions ? (
                <button
                  className="inline-flex min-h-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                  onClick={() => setCompareMode("versions")}
                  type="button"
                >
                  切换到版本对比
                </button>
              ) : null}
              <button
                className="inline-flex min-h-9 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                onClick={onBackToStream}
                type="button"
              >
                返回创作流
              </button>
            </div>
          </div>
        )}

        {/* 本次图生图提示词与提交信息 */}
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <strong className="text-sm font-bold text-[var(--text-primary)]">
                本次图生图提示词与原图信息
              </strong>
              <span className="ml-2 text-xs text-[var(--text-secondary)] max-sm:ml-0 max-sm:mt-0.5 max-sm:block">
                原图仅保存在当前会话内存中，不入库、不写入本地存储，刷新或关闭页面后释放
              </span>
            </div>
            <button
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
              onClick={() => onEditMessage(activeSourceTurn.id)}
              type="button"
            >
              <EditIcon className="h-3.5 w-3.5" />
              <span>基于此版继续微调提示词</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                <span className="truncate">上传原图 · {originalFileName}</span>
                <span className="tnum shrink-0 font-normal text-[var(--text-secondary)]">
                  {[
                    sourceRef?.width && sourceRef?.height
                      ? `${sourceRef.width}×${sourceRef.height}`
                      : "",
                    originalAspect
                  ]
                    .filter(Boolean)
                    .join(" · ") || (hasUsableSource ? "提交时本地快照" : "无原图快照")}
                </span>
              </div>
              <p className="m-0 text-xs leading-relaxed text-[var(--text-secondary)]">
                {hasUsableSource
                  ? `该原图在提交 ${turnLabel} 时固定绑定，后续更换参考图、移除参考图或清空输入框均不会改变此对比关系。`
                  : "当前记录缺少提交时的本地原图引用，无法展示原图对比。"}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
                <span className="truncate">
                  生成结果 · {turnLabel} ({modelLabel})
                </span>
                <span className="tnum shrink-0 font-normal text-[var(--text-secondary)]">
                  {[
                    activeSourceTurn.durationSec ? `${activeSourceTurn.durationSec.toFixed(1)}s` : "",
                    activeSourceTurn.image?.width && activeSourceTurn.image?.height
                      ? `${activeSourceTurn.image.width}×${activeSourceTurn.image.height}`
                      : "",
                    resultAspect
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <p className="m-0 break-words text-[13px] leading-relaxed text-[var(--text-primary)]">
                {activeSourceTurn.prompt}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 版本间对比（原有 A/B 对比完整保留）
  if (items.length < 2) {
    return (
      <section
        aria-label="结果对比工作台"
        className="mx-auto flex w-full max-w-[980px] flex-col gap-4 px-5 py-7 max-sm:px-3 max-sm:py-4"
      >
        {imageEditItems.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[var(--shadow-xs)]">
            {modeSwitcher}
            <button
              className="inline-flex min-h-8 items-center rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
              onClick={onBackToStream}
              type="button"
            >
              返回创作流
            </button>
          </div>
        ) : null}

        <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-10 text-center shadow-[var(--shadow-sm)]">
          <h2 className="m-0 text-lg font-bold text-[var(--text-primary)]">
            至少需要 2 张生成结果才能对比
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--text-secondary)]">
            先在创作流中生成两版作品（或点击任意作品下方的「基于此微调」再生成一版），即可在此进行滑块叠图、并排对比与提示词差异检查。
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {sourceComparableItems.length > 0 ? (
              <button
                className="inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]"
                onClick={() => setCompareMode("source")}
                type="button"
              >
                查看图生图原图对比
              </button>
            ) : null}
            <button
              className={`inline-flex min-h-10 items-center justify-center rounded-[10px] px-4 text-sm font-semibold transition ${
                sourceComparableItems.length > 0
                  ? "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                  : "bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]"
              }`}
              onClick={onBackToStream}
              type="button"
            >
              返回创作流
            </button>
          </div>
        </div>
      </section>
    );
  }

  const turnA = items.find((item) => item.id === compareAId) ?? items[0];
  const turnB =
    items.find((item) => item.id === compareBId && item.id !== turnA.id) ??
    items.find((item) => item.id !== turnA.id) ??
    items[1];

  const labelA = formatVersionLabel(turnA, items.indexOf(turnA) + 1);
  const labelB = formatVersionLabel(turnB, items.indexOf(turnB) + 1);
  const titleA = turnA.title || deriveTurnTitle(turnA.prompt);
  const titleB = turnB.title || deriveTurnTitle(turnB.prompt);
  const aspectA = turnA.image?.aspectLabel || computeAspectLabel(turnA.image?.width, turnA.image?.height);
  const aspectB = turnB.image?.aspectLabel || computeAspectLabel(turnB.image?.width, turnB.image?.height);

  const { tokensA, tokensB } = computeClauseDiff(turnA.prompt, turnB.prompt);

  const paneA: ComparePane = {
    key: `version-a-${turnA.id}`,
    roleBadge: "版本 A",
    sliderBadge: `A · ${labelA}`,
    rangeLabel: `A (${labelA})`,
    title: `${labelA} · ${titleA}`,
    subtitle: formatModelLabel(turnA.params.provider, turnA.params.model, providerLabels),
    src: turnA.image?.src ?? "",
    alt: `对比版本 A · ${titleA}`,
    aspect: aspectA,
    width: turnA.image?.width,
    height: turnA.image?.height,
    downloadHref: turnA.image?.downloadSrc ?? turnA.image?.src ?? "#",
    downloadFilename: turnA.image?.filename,
    onEdit: () => onEditMessage(turnA.id),
    badgeTone: "accent"
  };

  const paneB: ComparePane = {
    key: `version-b-${turnB.id}`,
    roleBadge: "版本 B",
    sliderBadge: `B · ${labelB}`,
    rangeLabel: `B (${labelB})`,
    title: `${labelB} · ${titleB}`,
    subtitle: formatModelLabel(turnB.params.provider, turnB.params.model, providerLabels),
    src: turnB.image?.src ?? "",
    alt: `对比版本 B · ${titleB}`,
    aspect: aspectB,
    width: turnB.image?.width,
    height: turnB.image?.height,
    downloadHref: turnB.image?.downloadSrc ?? turnB.image?.src ?? "#",
    downloadFilename: turnB.image?.filename,
    onEdit: () => onEditMessage(turnB.id),
    badgeTone: "accent"
  };

  return (
    <section
      aria-label="结果对比工作台"
      className="mx-auto flex w-full max-w-[980px] flex-col gap-4 px-5 py-5 max-sm:px-3 max-sm:py-4"
    >
      {/* 对比控制条 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 shadow-[var(--shadow-xs)]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {imageEditItems.length > 0 ? modeSwitcher : null}

          <label className="inline-flex min-w-0 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold">
            <span className="shrink-0 text-[var(--accent-text)]">版本 A</span>
            <select
              aria-label="选择对比版本 A"
              className="max-w-[190px] truncate border-0 bg-transparent text-xs font-semibold text-[var(--text-primary)] outline-none max-sm:max-w-[140px]"
              onChange={(event) => onSelectA(event.target.value)}
              value={turnA.id}
            >
              {items.map((item, index) => (
                <option
                  className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  key={item.id}
                  value={item.id}
                >
                  {formatVersionLabel(item, index + 1)} · {item.title || deriveTurnTitle(item.prompt)}
                </option>
              ))}
            </select>
          </label>

          <button
            aria-label="交换对比版本 A 和 B"
            className="inline-flex min-h-8 items-center gap-1 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
            onClick={onSwap}
            title="交换 A 与 B"
            type="button"
          >
            <SwapIcon className="h-3.5 w-3.5" />
            <span>交换</span>
          </button>

          <label className="inline-flex min-w-0 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-2.5 py-1.5 text-xs font-semibold">
            <span className="shrink-0 text-[var(--accent-text)]">版本 B</span>
            <select
              aria-label="选择对比版本 B"
              className="max-w-[190px] truncate border-0 bg-transparent text-xs font-semibold text-[var(--text-primary)] outline-none max-sm:max-w-[140px]"
              onChange={(event) => onSelectB(event.target.value)}
              value={turnB.id}
            >
              {items.map((item, index) => (
                <option
                  className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  key={item.id}
                  value={item.id}
                >
                  {formatVersionLabel(item, index + 1)} · {item.title || deriveTurnTitle(item.prompt)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {layoutSwitcher}
      </div>

      {/* 舞台：滑块叠图 or 并排对比 */}
      <CompareStage
        layout={layout}
        leftPane={paneA}
        onPreviewImage={onPreviewImage}
        onSliderChange={setSliderPercent}
        rightPane={paneB}
        sliderPercent={sliderPercent}
      />

      {/* 提示词与参数变化差异卡片 */}
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <strong className="text-sm font-bold text-[var(--text-primary)]">
              提示词与参数变化对比
            </strong>
            <span className="ml-2 text-xs text-[var(--text-secondary)] max-sm:ml-0 max-sm:mt-0.5 max-sm:block">
              绿色高亮为 B 版新增或改写分句，删除线为 A 版原表述
            </span>
          </div>
          <button
            className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3.5 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)]"
            onClick={() => onEditMessage(turnB.id)}
            type="button"
          >
            <EditIcon className="h-3.5 w-3.5" />
            <span>基于 B 版继续微调提示词</span>
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
              <span className="truncate">
                A · {labelA} ({formatModelLabel(turnA.params.provider, turnA.params.model, providerLabels)})
              </span>
              <span className="tnum shrink-0 font-normal text-[var(--text-secondary)]">
                {[turnA.durationSec ? `${turnA.durationSec.toFixed(1)}s` : "", aspectA]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <p className="m-0 break-words text-[13px] leading-relaxed text-[var(--text-primary)]">
              {tokensA.map((token, idx) =>
                token.kind === "del" ? (
                  <span
                    className="rounded-[5px] bg-[var(--danger-soft)] px-1 py-0.5 text-[var(--danger-text)] line-through"
                    key={idx}
                  >
                    {token.text}
                  </span>
                ) : (
                  <span key={idx}>{token.text}</span>
                )
              )}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[var(--text-primary)]">
              <span className="truncate">
                B · {labelB} ({formatModelLabel(turnB.params.provider, turnB.params.model, providerLabels)})
              </span>
              <span className="tnum shrink-0 font-normal text-[var(--text-secondary)]">
                {[turnB.durationSec ? `${turnB.durationSec.toFixed(1)}s` : "", aspectB]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <p className="m-0 break-words text-[13px] leading-relaxed text-[var(--text-primary)]">
              {tokensB.map((token, idx) =>
                token.kind === "add" ? (
                  <span
                    className="rounded-[5px] bg-[var(--accent-soft)] px-1 py-0.5 font-semibold text-[var(--accent-text)]"
                    key={idx}
                  >
                    {token.text}
                  </span>
                ) : (
                  <span key={idx}>{token.text}</span>
                )
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function CompareStage({
  layout,
  leftPane,
  rightPane,
  sliderPercent,
  onSliderChange,
  onPreviewImage
}: {
  layout: CompareLayout;
  leftPane: ComparePane;
  rightPane: ComparePane;
  sliderPercent: number;
  onSliderChange: (percent: number) => void;
  onPreviewImage?: (image: { alt: string; src: string; title?: string; subtitle?: string }) => void;
}) {
  const draggingRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const isPortrait =
    Boolean(leftPane.height && leftPane.width && leftPane.height > leftPane.width) &&
    Boolean(rightPane.height && rightPane.width && rightPane.height > rightPane.width);

  function updateFromClientX(clientX: number) {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0) {
      return;
    }
    const pct = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
    onSliderChange(pct);
  }

  if (layout === "slider") {
    return (
      <div className="rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-sm)]">
        <div
          aria-label="左右拖拽对比滑块"
          className={`relative mx-auto w-full cursor-ew-resize touch-none select-none overflow-hidden rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-mat)] ${
            isPortrait ? "aspect-[3/4] max-w-[380px]" : "aspect-[4/3] max-w-[680px]"
          }`}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
          onPointerDown={(event) => {
            draggingRef.current = true;
            event.currentTarget.setPointerCapture?.(event.pointerId);
            updateFromClientX(event.clientX);
          }}
          onPointerMove={(event) => {
            if (draggingRef.current) {
              updateFromClientX(event.clientX);
            }
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          ref={stageRef}
          style={{ "--split": `${sliderPercent}%` } as React.CSSProperties}
        >
          <div className="absolute inset-0 grid place-items-center bg-[var(--bg-mat)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={rightPane.alt}
              className="pointer-events-none block h-full w-full object-contain"
              onError={rightPane.onImageError}
              onLoad={(event) => {
                const img = event.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  rightPane.onImageLoad?.(img.naturalWidth, img.naturalHeight);
                }
              }}
              src={rightPane.src}
            />
          </div>

          <div className="compare-slider-before absolute inset-0 grid place-items-center bg-[var(--bg-mat)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={leftPane.alt}
              className="pointer-events-none block h-full w-full object-contain"
              onError={leftPane.onImageError}
              onLoad={(event) => {
                const img = event.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  leftPane.onImageLoad?.(img.naturalWidth, img.naturalHeight);
                }
              }}
              src={leftPane.src}
            />
          </div>

          <span
            className={`pointer-events-none absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold backdrop-blur-xs ${
              leftPane.badgeTone === "source"
                ? "bg-[#3f3a32]/85 text-[#fef3c7]"
                : "bg-[#171717]/78 text-white"
            }`}
          >
            {leftPane.sliderBadge}
          </span>
          <span
            className={`pointer-events-none absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold backdrop-blur-xs ${
              rightPane.badgeTone === "source"
                ? "bg-[#3f3a32]/85 text-[#fef3c7]"
                : "bg-[#168a4a]/90 text-white"
            }`}
          >
            {rightPane.sliderBadge}
          </span>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 top-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(23,23,23,0.35),0_0_14px_rgba(23,23,23,0.35)]"
            style={{ left: `${sliderPercent}%` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-[var(--accent)] bg-white text-sm font-bold text-[#171717] shadow-[0_6px_20px_rgba(0,0,0,0.25)]"
            style={{ left: `${sliderPercent}%` }}
          >
            ⇄
          </div>
        </div>

        <div className="mx-auto mt-3 flex max-w-[680px] items-center gap-2.5 text-xs text-[var(--text-secondary)]">
          <span className="shrink-0 font-semibold">{leftPane.rangeLabel}</span>
          <input
            aria-label="对比分割位置百分比"
            className="flex-1 accent-[var(--accent)]"
            max={100}
            min={0}
            onChange={(event) => onSliderChange(Number(event.target.value))}
            type="range"
            value={sliderPercent}
          />
          <span className="shrink-0 font-semibold">{rightPane.rangeLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
      {[leftPane, rightPane].map((pane) => (
        <div
          className="flex flex-col gap-2.5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-xs)]"
          key={pane.key}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                  pane.badgeTone === "source"
                    ? "border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber-text)]"
                    : "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                }`}
              >
                {pane.roleBadge}
              </span>
              <strong className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                {pane.title}
              </strong>
            </div>
            {pane.aspect ? (
              <span className="tnum shrink-0 text-xs text-[var(--text-secondary)]">
                {pane.aspect}
              </span>
            ) : null}
          </div>

          <button
            aria-label={`放大预览 ${pane.roleBadge} ${pane.title}`}
            className="grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-mat)] transition hover:border-[var(--border-strong)]"
            onClick={() => {
              if (pane.src && onPreviewImage) {
                onPreviewImage({
                  alt: `${pane.roleBadge} 预览`,
                  src: pane.src,
                  title: `${pane.roleBadge} · ${pane.title}`,
                  subtitle: pane.subtitle
                });
              }
            }}
            type="button"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={pane.alt}
              className="h-full w-full object-contain"
              onError={pane.onImageError}
              onLoad={(event) => {
                const img = event.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  pane.onImageLoad?.(img.naturalWidth, img.naturalHeight);
                }
              }}
              src={pane.src}
            />
          </button>

          {pane.downloadHref || pane.onEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              {pane.downloadHref ? (
                <a
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 text-xs font-semibold text-white no-underline transition hover:bg-[var(--accent-hover)]"
                  download={pane.downloadFilename}
                  href={pane.downloadHref}
                >
                  <DownloadIcon className="h-3.5 w-3.5" />
                  <span>下载此版</span>
                </a>
              ) : null}
              {pane.onEdit ? (
                <button
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
                  onClick={pane.onEdit}
                  type="button"
                >
                  <EditIcon className="h-3.5 w-3.5" />
                  <span>以此微调</span>
                </button>
              ) : null}
            </div>
          ) : pane.footerNote ? (
            <div className="flex min-h-9 items-center text-xs text-[var(--text-secondary)]">
              {pane.footerNote}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function formatVersionLabel(item: WorkbenchAssistantMessage, fallbackIndex: number) {
  if (item.versionLabel) {
    return item.versionLabel;
  }
  return `v${item.versionNumber ?? fallbackIndex}`;
}

function formatModelLabel(
  providerId: string,
  modelId: string,
  providerLabels: Record<string, string>
) {
  const providerLabel = providerLabels[providerId];
  return providerLabel ? `${providerLabel} · ${modelId}` : modelId;
}

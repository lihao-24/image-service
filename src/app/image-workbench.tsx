"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { PublicImageConfig } from "@/lib/config";
import { ChatSidebar } from "./workbench/chat-sidebar";
import { CompareView } from "./workbench/compare-view";
import {
  compressReferenceImageForUpload,
  computeAspectLabel,
  createId,
  deriveTurnTitle,
  formatUsage,
  readSafeErrorMessage,
  SAFE_PROVIDER_ERROR_MESSAGE
} from "./workbench/helpers";
import { MoonIcon, PanelIcon, SunIcon } from "./workbench/icons";
import { ImagePreviewDialog, type LightboxImage, MessageList } from "./workbench/message-list";
import { PromptComposer } from "./workbench/prompt-composer";
import { SaveRecipeModal } from "./workbench/save-recipe-modal";
import { TemplateModal } from "./workbench/template-modal";
import type {
  CompareMode,
  DailyUsage,
  GenerationMode,
  GenerationParamsSnapshot,
  TemplateLibrary,
  TemplateModalState,
  WorkbenchAssistantMessage,
  WorkbenchMessage,
  WorkbenchTheme,
  WorkbenchUserMessage,
  WorkbenchView
} from "./workbench/types";

type ImageWorkbenchProps = {
  config: PublicImageConfig;
  userLabel: string;
};

type GenerateResponse = {
  image?: {
    url?: string;
    download_url?: string;
    b64_json?: string;
    output_format?: string;
  };
  meta?: {
    mode?: GenerationMode;
    daily_usage?: DailyUsage;
  };
  message?: string;
  error?: string;
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

type ActiveGenerationHandle = {
  userMessageId: string;
  assistantMessageId: string;
  originalPrompt: string;
  referenceImage?: File | null;
  referencePreviewUrl?: string;
  controller: AbortController;
};

export default function ImageWorkbench({ config, userLabel }: ImageWorkbenchProps) {
  const isMobileViewport = useIsMobileViewport();
  const [theme, setTheme] = useState<WorkbenchTheme>("light");
  const [activeView, setActiveView] = useState<WorkbenchView>("stream");
  const [params, setParams] = useState<GenerationParamsSnapshot>({
    provider: readInitialProviderId(config),
    model: readInitialModelId(config)
  });
  const provider = useMemo(
    () => findProvider(config, params.provider) ?? config.providers[0],
    [config, params.provider]
  );
  const providerLabels = useMemo(
    () => Object.fromEntries(config.providers.map((item) => [item.id, item.label])),
    [config.providers]
  );

  const [mode, setMode] = useState<GenerationMode>("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [referenceImage, setReferenceImage] = useState<File | null>(null);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState("");
  const composerPreviewUrlRef = useRef("");
  const messagePreviewUrlsRef = useRef(new Set<string>());
  const activeGenerationRef = useRef<ActiveGenerationHandle | null>(null);
  const versionCounterRef = useRef(0);
  const lastEditedSourceIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [messages, setMessages] = useState<WorkbenchMessage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [templateModal, setTemplateModal] = useState<TemplateModalState>({ open: false });
  const [library, setLibrary] = useState<TemplateLibrary | null>(null);
  const [usageText, setUsageText] = useState("");
  const [editNotice, setEditNotice] = useState("");
  const [saveTargetId, setSaveTargetId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveMessage, setSaveMessage] = useState("");
  const [compareMode, setCompareMode] = useState<CompareMode>("versions");
  const [compareAId, setCompareAId] = useState<string | null>(null);
  const [compareBId, setCompareBId] = useState<string | null>(null);
  const [sourceCompareId, setSourceCompareId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastText, setToastText] = useState("");
  const [previewImage, setPreviewImage] = useState<LightboxImage | null>(null);
  const [composerFocusTrigger, setComposerFocusTrigger] = useState(0);

  const supportedModels = useMemo(
    () =>
      provider?.models.filter((item) =>
        mode === "image-edit" ? item.supportsImageToImage : item.supportsTextToImage
      ) ?? [],
    [provider, mode]
  );

  const successfulAssistants = useMemo(
    () =>
      messages.filter(
        (message): message is WorkbenchAssistantMessage =>
          message.role === "assistant" && message.status === "success" && Boolean(message.image?.src)
      ),
    [messages]
  );

  const sourceComparableAssistants = useMemo(
    () =>
      successfulAssistants.filter(
        (message) => message.mode === "image-edit" && Boolean(message.sourceReference?.src)
      ),
    [successfulAssistants]
  );

  const hasAnyImageEdit = useMemo(
    () => successfulAssistants.some((message) => message.mode === "image-edit"),
    [successfulAssistants]
  );

  const effectiveCompareA = useMemo(() => {
    if (successfulAssistants.length === 0) {
      return null;
    }
    return (
      successfulAssistants.find((item) => item.id === compareAId) ??
      successfulAssistants[0] ??
      null
    );
  }, [compareAId, successfulAssistants]);

  const effectiveCompareB = useMemo(() => {
    if (successfulAssistants.length < 2) {
      return null;
    }
    const found = successfulAssistants.find(
      (item) => item.id === compareBId && item.id !== effectiveCompareA?.id
    );
    return (
      found ??
      successfulAssistants.find((item) => item.id !== effectiveCompareA?.id) ??
      null
    );
  }, [compareBId, effectiveCompareA?.id, successfulAssistants]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme === "darkroom" ? "darkroom" : "light");
    return () => {
      document.documentElement.removeAttribute("data-theme");
    };
  }, [theme]);

  useEffect(() => {
    void loadTemplateLibrary();
    void loadUsage();
  }, []);

  useEffect(() => {
    const messagePreviewUrls = messagePreviewUrlsRef.current;
    return () => {
      activeGenerationRef.current?.controller.abort();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      const urlsToRevoke = new Set<string>(messagePreviewUrls);
      if (composerPreviewUrlRef.current) {
        urlsToRevoke.add(composerPreviewUrlRef.current);
      }
      for (const url of urlsToRevoke) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const saveTarget = messages.find(
    (message): message is WorkbenchAssistantMessage =>
      message.role === "assistant" && message.id === saveTargetId && message.status === "success"
  );

  function showToast(text: string) {
    setToastText(text);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastText("");
    }, 2200);
  }

  async function loadTemplateLibrary() {
    try {
      const response = await fetch("/api/prompt-templates");
      const payload = (await response.json().catch(() => ({}))) as TemplateLibrary & {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(payload.message || "提示词库加载失败，请稍后再试。");
      }

      setLibrary(payload);
    } catch {
      setLibrary({
        categories: [],
        templates: { builtin: [], mine: [] },
        favorite_template_ids: []
      });
    }
  }

  async function loadUsage() {
    try {
      const response = await fetch("/api/usage");
      const payload = (await response.json().catch(() => ({}))) as { usage?: DailyUsage };

      if (response.ok) {
        setUsageText(formatUsage(payload.usage));
      }
    } catch {
      setUsageText("");
    }
  }

  function updateParams(
    nextParams: Partial<GenerationParamsSnapshot>,
    targetMode: GenerationMode = mode
  ) {
    setParams((current) => {
      if (nextParams.provider && nextParams.provider !== current.provider) {
        const nextProvider = findProvider(config, nextParams.provider);
        if (!nextProvider) {
          const currentProvider = findProvider(config, current.provider);
          return {
            provider: current.provider,
            model: readFirstSupportedModelId(currentProvider, targetMode) ?? current.model
          };
        }
        const requestedModel = nextParams.model
          ? findModel(nextProvider, nextParams.model)?.id
          : undefined;
        return {
          provider: nextProvider.id,
          model:
            readSupportedModelId(nextProvider, requestedModel, targetMode) ??
            readFirstSupportedModelId(nextProvider, targetMode) ??
            current.model
        };
      }

      const nextProvider = findProvider(config, current.provider);
      const requestedModel = nextParams.model ?? current.model;
      return {
        provider: current.provider,
        model:
          readSupportedModelId(nextProvider, requestedModel, targetMode) ??
          readFirstSupportedModelId(nextProvider, targetMode) ??
          current.model
      };
    });
  }

  function useTemplate(payload: {
    prompt: string;
    mode: GenerationMode;
    params: GenerationParamsSnapshot;
  }) {
    setPrompt(payload.prompt);
    setMode(payload.mode);
    updateParams(payload.params, payload.mode);
    setActiveView("stream");
    setComposerFocusTrigger((count) => count + 1);
    showToast("已将模板填入输入框（不会自动生成）");
  }

  function handleModeChange(nextMode: GenerationMode) {
    setMode(nextMode);
    updateParams({}, nextMode);
  }

  function revokeComposerPreviewIfUnowned() {
    const currentUrl = composerPreviewUrlRef.current;
    if (!currentUrl) {
      return;
    }
    if (!messagePreviewUrlsRef.current.has(currentUrl)) {
      URL.revokeObjectURL(currentUrl);
    }
    composerPreviewUrlRef.current = "";
    setReferencePreviewUrl("");
  }

  function handleReferenceImageChange(file: File | null) {
    revokeComposerPreviewIfUnowned();

    if (!file) {
      setReferenceImage(null);
      return;
    }

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setReferenceImage(null);
      setEditNotice("参考图仅支持 PNG、JPEG 或 WebP。");
      return;
    }

    setReferenceImage(file);
    const nextPreviewUrl = URL.createObjectURL(file);
    composerPreviewUrlRef.current = nextPreviewUrl;
    setReferencePreviewUrl(nextPreviewUrl);
    setEditNotice("");
  }

  async function handleGenerate() {
    await startGeneration({
      prompt: prompt.trim(),
      mode,
      params,
      referenceImage,
      referencePreviewUrl,
      referenceFileName: referenceImage?.name,
      clearComposer: true,
      sourceMessageId: lastEditedSourceIdRef.current ?? undefined
    });
  }

  async function startGeneration({
    prompt: promptText,
    mode: generationMode,
    params: generationParams,
    referenceImage: generationReference,
    referencePreviewUrl: generationReferencePreviewUrl,
    referenceFileName,
    clearComposer,
    sourceMessageId
  }: {
    prompt: string;
    mode: GenerationMode;
    params: GenerationParamsSnapshot;
    referenceImage: File | null;
    referencePreviewUrl?: string;
    referenceFileName?: string;
    clearComposer: boolean;
    sourceMessageId?: string;
  }) {
    if (!promptText) {
      setEditNotice("请输入 prompt。");
      return;
    }

    if (generationMode === "image-edit" && !generationReference) {
      setEditNotice("请先选择参考图。");
      return;
    }

    const userMessageId = createId("user");
    const assistantMessageId = createId("assistant");
    const createdAt = new Date().toISOString();
    const startedAtMs = Date.now();
    versionCounterRef.current += 1;
    const versionNumber = versionCounterRef.current;
    const versionLabel = `v${versionNumber}`;
    const controller = new AbortController();

    const messageReferencePreviewUrl =
      generationMode === "image-edit" && generationReference
        ? generationReferencePreviewUrl || URL.createObjectURL(generationReference)
        : undefined;
    const resolvedReferenceFileName =
      generationMode === "image-edit" && generationReference
        ? referenceFileName || generationReference.name
        : undefined;
    if (messageReferencePreviewUrl) {
      messagePreviewUrlsRef.current.add(messageReferencePreviewUrl);
    }

    const userMessage: WorkbenchUserMessage = {
      id: userMessageId,
      role: "user",
      prompt: promptText,
      mode: generationMode,
      params: generationParams,
      referencePreviewUrl: messageReferencePreviewUrl,
      referenceFileName: resolvedReferenceFileName,
      collapsed: true,
      createdAt
    };
    const loadingMessage: WorkbenchAssistantMessage = {
      id: assistantMessageId,
      role: "assistant",
      status: "loading",
      prompt: promptText,
      mode: generationMode,
      params: generationParams,
      sourceReference: messageReferencePreviewUrl
        ? {
            src: messageReferencePreviewUrl,
            fileName: resolvedReferenceFileName
          }
        : undefined,
      createdAt,
      startedAtMs,
      versionNumber,
      versionLabel,
      title: deriveTurnTitle(promptText),
      sourceMessageId
    };

    activeGenerationRef.current = {
      userMessageId,
      assistantMessageId,
      originalPrompt: promptText,
      referenceImage: generationMode === "image-edit" ? generationReference : null,
      referencePreviewUrl: messageReferencePreviewUrl,
      controller
    };

    setActiveView("stream");
    setMessages((current) => [...current, userMessage, loadingMessage]);
    setIsGenerating(true);
    setEditNotice("");

    if (clearComposer) {
      setPrompt("");
      setReferenceImage(null);
      if (
        generationReferencePreviewUrl &&
        composerPreviewUrlRef.current === generationReferencePreviewUrl
      ) {
        composerPreviewUrlRef.current = "";
      }
      setReferencePreviewUrl("");
    }

    try {
      const response = await fetchGeneration({
        prompt: promptText,
        mode: generationMode,
        params: generationParams,
        referenceImage: generationReference,
        signal: controller.signal
      });
      if (controller.signal.aborted) {
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as GenerateResponse;
      if (controller.signal.aborted) {
        return;
      }

      if (!response.ok) {
        throw new Error(readSafeErrorMessage(payload.error, payload.message));
      }

      const b64Json = payload.image?.b64_json?.trim();
      const imageUrl = payload.image?.url?.trim();
      const format = payload.image?.output_format || "png";

      if (!imageUrl && !b64Json) {
        throw new Error(SAFE_PROVIDER_ERROR_MESSAGE);
      }

      const durationSec = Math.max(0.1, Number(((Date.now() - startedAtMs) / 1000).toFixed(1)));
      const successMessage: WorkbenchAssistantMessage = {
        ...loadingMessage,
        status: "success",
        durationSec,
        image: {
          src: imageUrl || `data:image/${format};base64,${b64Json}`,
          downloadSrc: imageUrl ? payload.image?.download_url || imageUrl : undefined,
          outputFormat: format,
          filename: `focal-preview.${format === "jpeg" ? "jpg" : format}`
        }
      };

      setMessages((current) => {
        const next = current.map((message) =>
          message.id === assistantMessageId ? successMessage : message
        );
        const completed = next.filter(
          (item): item is WorkbenchAssistantMessage =>
            item.role === "assistant" && item.status === "success" && Boolean(item.image?.src)
        );
        if (completed.length >= 2) {
          const sourceMatch = sourceMessageId
            ? completed.find((item) => item.id === sourceMessageId && item.id !== assistantMessageId)
            : undefined;
          const fallbackPrev = completed[completed.length - 2];
          setCompareAId(sourceMatch ? sourceMatch.id : fallbackPrev.id);
          setCompareBId(assistantMessageId);
        } else if (completed.length === 1) {
          setCompareAId(assistantMessageId);
        }
        return next;
      });
      if (successMessage.mode === "image-edit" && successMessage.sourceReference?.src) {
        setSourceCompareId(assistantMessageId);
      }
      lastEditedSourceIdRef.current = null;
      setUsageText(formatUsage(payload.meta?.daily_usage));
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      const errorMessage: WorkbenchAssistantMessage = {
        ...loadingMessage,
        status: "error",
        errorMessage: error instanceof Error ? error.message : SAFE_PROVIDER_ERROR_MESSAGE
      };
      setMessages((current) =>
        current.map((message) => (message.id === assistantMessageId ? errorMessage : message))
      );
    } finally {
      if (activeGenerationRef.current?.assistantMessageId === assistantMessageId) {
        activeGenerationRef.current = null;
        setIsGenerating(false);
      }
    }
  }

  function handleCancelGeneration(assistantMessageId: string) {
    const active = activeGenerationRef.current;
    if (!active || active.assistantMessageId !== assistantMessageId) {
      return;
    }
    active.controller.abort();
    activeGenerationRef.current = null;
    const stillUsedByOtherMessage = active.referencePreviewUrl
      ? messages.some(
          (message) =>
            message.id !== active.assistantMessageId &&
            message.id !== active.userMessageId &&
            ((message.role === "user" &&
              message.referencePreviewUrl === active.referencePreviewUrl) ||
              (message.role === "assistant" &&
                message.sourceReference?.src === active.referencePreviewUrl))
        )
      : false;

    setMessages((current) =>
      current.filter(
        (message) =>
          message.id !== active.assistantMessageId && message.id !== active.userMessageId
      )
    );
    if (active.referencePreviewUrl) {
      if (!stillUsedByOtherMessage) {
        messagePreviewUrlsRef.current.delete(active.referencePreviewUrl);
      }
      if (!composerPreviewUrlRef.current && active.referenceImage) {
        setReferenceImage(active.referenceImage);
        composerPreviewUrlRef.current = active.referencePreviewUrl;
        setReferencePreviewUrl(active.referencePreviewUrl);
      } else if (!stillUsedByOtherMessage) {
        URL.revokeObjectURL(active.referencePreviewUrl);
      }
    }
    setPrompt(active.originalPrompt);
    setIsGenerating(false);
    setComposerFocusTrigger((count) => count + 1);
    showToast("已取消生成，并恢复输入内容");
  }

  async function fetchGeneration({
    prompt: promptText,
    mode: generationMode,
    params: generationParams,
    referenceImage: generationReference,
    signal
  }: {
    prompt: string;
    mode: GenerationMode;
    params: GenerationParamsSnapshot;
    referenceImage: File | null;
    signal?: AbortSignal;
  }) {
    const baseFields = {
      provider: generationParams.provider,
      model: generationParams.model,
      prompt: promptText
    };

    if (generationMode === "text-to-image") {
      return fetch("/api/images/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(baseFields),
        signal
      });
    }

    const formData = new FormData();
    Object.entries(baseFields).forEach(([key, value]) => {
      formData.set(key, value);
    });
    if (generationReference) {
      formData.set("image", await compressReferenceImageForUpload(generationReference));
    }
    if (signal?.aborted) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }

    return fetch("/api/images/edits", {
      method: "POST",
      body: formData,
      signal
    });
  }

  function editUserMessage(message: WorkbenchUserMessage) {
    setPrompt(message.prompt);
    setMode(message.mode);
    updateParams(message.params, message.mode);
    setActiveView("stream");
    setComposerFocusTrigger((count) => count + 1);

    if (message.mode === "image-edit") {
      setReferenceImage(null);
      revokeComposerPreviewIfUnowned();
      setEditNotice("参考图需要重新选择。");
    } else {
      setEditNotice("");
    }
  }

  function regenerate(assistantMessageId: string) {
    const assistantMessage = messages.find(
      (message): message is WorkbenchAssistantMessage =>
        message.role === "assistant" && message.id === assistantMessageId
    );
    if (!assistantMessage || assistantMessage.status !== "success") {
      return;
    }

    void startGeneration({
      prompt: assistantMessage.prompt,
      mode: assistantMessage.mode,
      params: assistantMessage.params,
      referenceImage: null,
      clearComposer: false,
      sourceMessageId: assistantMessage.id
    });
  }

  function retryErrorMessage(assistantMessageId: string) {
    const assistantMessage = messages.find(
      (message): message is WorkbenchAssistantMessage =>
        message.role === "assistant" && message.id === assistantMessageId
    );
    if (!assistantMessage || assistantMessage.status !== "error") {
      return;
    }

    if (assistantMessage.mode === "image-edit") {
      editAssistantMessage(assistantMessageId);
      return;
    }

    void startGeneration({
      prompt: assistantMessage.prompt,
      mode: assistantMessage.mode,
      params: assistantMessage.params,
      referenceImage: null,
      clearComposer: false,
      sourceMessageId: assistantMessage.sourceMessageId
    });
  }

  function editAssistantMessage(assistantMessageId: string) {
    const assistantMessage = messages.find(
      (message): message is WorkbenchAssistantMessage =>
        message.role === "assistant" && message.id === assistantMessageId
    );
    if (!assistantMessage) {
      return;
    }

    lastEditedSourceIdRef.current =
      assistantMessage.status === "success" ? assistantMessage.id : null;
    setPrompt(assistantMessage.prompt);
    setMode(assistantMessage.mode);
    updateParams(assistantMessage.params, assistantMessage.mode);
    setActiveView("stream");
    setComposerFocusTrigger((count) => count + 1);

    if (assistantMessage.mode === "image-edit") {
      setReferenceImage(null);
      revokeComposerPreviewIfUnowned();
      setEditNotice("参考图需要重新选择。");
    } else {
      setEditNotice("");
    }
    showToast(`已将 ${assistantMessage.versionLabel || "该作品"} 载入输入框，可直接微调`);
  }

  function handleOpenCompare() {
    if (successfulAssistants.length < 2 && sourceComparableAssistants.length > 0) {
      setCompareMode("source");
    } else if (
      compareMode === "source" &&
      !hasAnyImageEdit &&
      successfulAssistants.length >= 2
    ) {
      setCompareMode("versions");
    }
    setActiveView("compare");
  }

  function handleCompareWithSource(assistantMessageId: string) {
    setSourceCompareId(assistantMessageId);
    setCompareMode("source");
    setActiveView("compare");
  }

  function handlePinCompare(assistantMessageId: string) {
    const isAlreadyPinned =
      effectiveCompareA?.id === assistantMessageId ||
      effectiveCompareB?.id === assistantMessageId;

    if (isAlreadyPinned) {
      setCompareMode("versions");
      setActiveView("compare");
      return;
    }

    if (!effectiveCompareA) {
      setCompareAId(assistantMessageId);
    } else {
      setCompareAId(effectiveCompareB?.id ?? effectiveCompareA.id);
      setCompareBId(assistantMessageId);
    }
    showToast("已加入对比槽位 B");
  }

  function handleSwapCompare() {
    if (!effectiveCompareA || !effectiveCompareB) {
      return;
    }
    setCompareAId(effectiveCompareB.id);
    setCompareBId(effectiveCompareA.id);
  }

  function handleImageDimensions(messageId: string, width: number, height: number) {
    setMessages((current) =>
      current.map((message) => {
        if (
          message.role !== "assistant" ||
          message.id !== messageId ||
          !message.image ||
          (message.image.width === width && message.image.height === height)
        ) {
          return message;
        }
        return {
          ...message,
          image: {
            ...message.image,
            width,
            height,
            aspectLabel: computeAspectLabel(width, height)
          }
        };
      })
    );
  }

  function handleSourceReferenceDimensions(messageId: string, width: number, height: number) {
    setMessages((current) =>
      current.map((message) => {
        if (
          message.role !== "assistant" ||
          message.id !== messageId ||
          !message.sourceReference ||
          (message.sourceReference.width === width && message.sourceReference.height === height)
        ) {
          return message;
        }
        return {
          ...message,
          sourceReference: {
            ...message.sourceReference,
            width,
            height,
            aspectLabel: computeAspectLabel(width, height)
          }
        };
      })
    );
  }

  async function handleCopyPrompt(text: string, key: string) {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // 忽略无剪贴板权限错误，仍反馈复制状态
    }
    setCopiedKey(key);
    showToast("已复制提示词");
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1800);
  }

  async function saveRecipe(title: string) {
    if (!saveTarget) {
      return;
    }

    setSaveStatus("saving");
    setSaveMessage("");

    try {
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || "未命名配置",
          prompt: saveTarget.prompt,
          mode: saveTarget.mode,
          provider: saveTarget.params.provider,
          model: saveTarget.params.model,
          reference_mode: saveTarget.mode === "image-edit" ? "single-image" : null
        })
      });
      const payload = (await response.json().catch(() => ({}))) as { message?: string };

      if (!response.ok) {
        throw new Error(readSafeErrorMessage(undefined, payload.message));
      }

      setSaveStatus("saved");
      setSaveMessage("配置已保存。");
      await loadTemplateLibrary();
    } catch (error) {
      setSaveStatus("error");
      setSaveMessage(error instanceof Error ? error.message : "配置保存失败，请稍后再试。");
    }
  }

  function toggleMessageCollapse(messageId: string) {
    setMessages((current) =>
      current.map((message) =>
        message.role === "user" && message.id === messageId
          ? { ...message, collapsed: !message.collapsed }
          : message
      )
    );
  }

  return (
    <main className="flex h-dvh w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {!isMobileViewport && sidebarOpen ? (
        <ChatSidebar
          builtinTemplates={library?.templates.builtin ?? []}
          categories={library?.categories ?? []}
          className="hidden h-full w-[276px] shrink-0 flex-col overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3.5 text-[var(--text-primary)] md:flex"
          compareA={effectiveCompareA}
          compareB={effectiveCompareB}
          mineTemplates={library?.templates.mine ?? []}
          onOpenCompare={handleOpenCompare}
          onOpenTemplates={setTemplateModal}
          sourceCompareCount={sourceComparableAssistants.length}
          usageText={usageText}
          userLabel={userLabel}
        />
      ) : null}

      {isMobileViewport && mobileDrawerOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            aria-label="关闭侧边栏遮罩"
            className="absolute inset-0 bg-[var(--bg-overlay)] backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
            type="button"
          />
          <ChatSidebar
            builtinTemplates={library?.templates.builtin ?? []}
            categories={library?.categories ?? []}
            className="relative z-10 flex h-full w-[min(84vw,310px)] flex-col overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] text-[var(--text-primary)] shadow-[var(--shadow-modal)]"
            compareA={effectiveCompareA}
            compareB={effectiveCompareB}
            mineTemplates={library?.templates.mine ?? []}
            onClose={() => setMobileDrawerOpen(false)}
            onOpenCompare={() => {
              handleOpenCompare();
              setMobileDrawerOpen(false);
            }}
            onOpenTemplates={(state) => {
              setTemplateModal(state);
              setMobileDrawerOpen(false);
            }}
            sourceCompareCount={sourceComparableAssistants.length}
            usageText={usageText}
            userLabel={userLabel}
          />
        </div>
      ) : null}

      <section className="relative flex min-w-0 flex-1 flex-col bg-[var(--bg-canvas)]">
        {/* 顶部栏：常驻供应商/模型快速切换 + 创作流/结果对比切换 + 暖白/暗房模式 */}
        <header className="z-10 flex min-h-[54px] shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] px-4 py-2 backdrop-blur-md max-sm:px-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              aria-label={
                isMobileViewport
                  ? mobileDrawerOpen
                    ? "隐藏侧边栏"
                    : "显示侧边栏"
                  : sidebarOpen
                    ? "隐藏侧边栏"
                    : "显示侧边栏"
              }
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-transparent text-[var(--text-secondary)] transition hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              onClick={() => {
                if (isMobileViewport) {
                  setMobileDrawerOpen((current) => !current);
                  return;
                }
                setSidebarOpen((current) => !current);
              }}
              type="button"
            >
              <PanelIcon className="h-[18px] w-[18px]" />
            </button>

            <span className="inline-flex shrink-0 items-center gap-2 text-[15px] font-bold tracking-tight text-[var(--text-primary)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_0_3px_var(--accent-soft)]"
              />
              <span className="hidden sm:inline">创作画布</span>
            </span>

            {/* 顶栏常驻供应商/模型切换（收起侧栏与手机端同样可见） */}
            <div
              aria-label="供应商与模型快速切换"
              className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 shadow-[var(--shadow-xs)] max-sm:flex-1"
            >
              <select
                aria-label="供应商"
                className="min-w-0 w-full max-w-[140px] truncate rounded-[7px] border-0 bg-transparent px-1.5 py-1 text-xs font-semibold text-[var(--text-primary)] outline-none hover:bg-[var(--bg-surface-soft)] max-sm:max-w-[46%]"
                onChange={(event) => updateParams({ provider: event.target.value })}
                value={params.provider}
              >
                {config.providers.map((item) => (
                  <option
                    className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    key={item.id}
                    value={item.id}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
              <span aria-hidden="true" className="h-4 w-px shrink-0 bg-[var(--border-subtle)]" />
              <select
                aria-label="模型"
                className="min-w-0 w-full max-w-[175px] truncate rounded-[7px] border-0 bg-transparent px-1.5 py-1 text-xs font-semibold text-[var(--text-primary)] outline-none hover:bg-[var(--bg-surface-soft)] max-sm:max-w-[50%]"
                onChange={(event) => updateParams({ model: event.target.value })}
                value={params.model}
              >
                {supportedModels.map((item) => (
                  <option
                    className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                    key={item.id}
                    value={item.id}
                  >
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 max-sm:w-full max-sm:justify-between">
            <div
              aria-label="工作台视图切换"
              className="inline-flex gap-1 rounded-[11px] border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-[3px]"
              role="tablist"
            >
              <button
                aria-selected={activeView === "stream"}
                className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition ${
                  activeView === "stream"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
                onClick={() => setActiveView("stream")}
                role="tab"
                type="button"
              >
                创作流
              </button>
              <button
                aria-selected={activeView === "compare"}
                className={`inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition ${
                  activeView === "compare"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
                onClick={handleOpenCompare}
                role="tab"
                type="button"
              >
                <span>结果对比</span>
                <span className="tnum rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[var(--accent-text)]">
                  A/B
                </span>
              </button>
            </div>

            <button
              aria-label={theme === "darkroom" ? "切换暖白画廊模式" : "切换中性暗房模式"}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-soft)]"
              onClick={() => setTheme((current) => (current === "darkroom" ? "light" : "darkroom"))}
              title="切换暖白画廊 / 中性暗房模式"
              type="button"
            >
              {theme === "darkroom" ? (
                <SunIcon className="h-3.5 w-3.5" />
              ) : (
                <MoonIcon className="h-3.5 w-3.5" />
              )}
              <span>{theme === "darkroom" ? "画廊" : "暗房"}</span>
            </button>
          </div>
        </header>

        {/* 主画布：创作流 / 结果对比 */}
        <div className="template-scrollbar min-h-0 flex-1 overflow-y-auto bg-[var(--bg-canvas)]">
          {activeView === "compare" ? (
            <CompareView
              compareAId={effectiveCompareA?.id ?? null}
              compareBId={effectiveCompareB?.id ?? null}
              compareMode={compareMode}
              items={successfulAssistants}
              onBackToStream={() => setActiveView("stream")}
              onChangeCompareMode={setCompareMode}
              onEditMessage={editAssistantMessage}
              onPreviewImage={setPreviewImage}
              onSelectA={setCompareAId}
              onSelectB={setCompareBId}
              onSelectSourceTarget={setSourceCompareId}
              onSourceReferenceDimensions={handleSourceReferenceDimensions}
              onSwap={handleSwapCompare}
              providerLabels={providerLabels}
              sourceCompareId={sourceCompareId}
            />
          ) : (
            <MessageList
              compareAId={effectiveCompareA?.id ?? null}
              compareBId={effectiveCompareB?.id ?? null}
              copiedKey={copiedKey}
              messages={messages}
              onCancelGeneration={handleCancelGeneration}
              onCompareWithSource={handleCompareWithSource}
              onCopyPrompt={(text, key) => void handleCopyPrompt(text, key)}
              onEditAssistantMessage={editAssistantMessage}
              onEditUserMessage={editUserMessage}
              onImageDimensions={handleImageDimensions}
              onOpenTemplateCategory={(categoryId, title) =>
                setTemplateModal({ open: true, source: "category", categoryId, title })
              }
              onPinCompare={handlePinCompare}
              onPreviewImage={setPreviewImage}
              onRegenerate={regenerate}
              onRetryError={retryErrorMessage}
              onSaveRecipe={(messageId) => {
                setSaveTargetId(messageId);
                setSaveStatus("idle");
                setSaveMessage("");
              }}
              onToggleCollapse={toggleMessageCollapse}
              providerLabels={providerLabels}
            />
          )}
        </div>

        {/* 底部提示词输入区（对比视图时隐藏，避免遮挡对比舞台） */}
        {activeView === "stream" ? (
          <>
            {editNotice ? (
              <div className="mx-auto mb-2 w-full max-w-[840px] px-4 max-sm:px-2.5">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--amber-border)] bg-[var(--amber-soft)] px-3 py-2 text-xs font-semibold text-[var(--amber-text)]">
                  <span>{editNotice}</span>
                  <button
                    className="shrink-0 border-0 bg-transparent p-0 text-xs font-bold text-inherit hover:underline"
                    onClick={() => setEditNotice("")}
                    type="button"
                  >
                    知道了
                  </button>
                </div>
              </div>
            ) : null}

            <PromptComposer
              focusTrigger={composerFocusTrigger}
              generating={isGenerating}
              mode={mode}
              onModeChange={handleModeChange}
              onPromptChange={setPrompt}
              onReferenceImageChange={handleReferenceImageChange}
              onSubmit={() => void handleGenerate()}
              prompt={prompt}
              referenceImage={referenceImage}
              referencePreviewUrl={referencePreviewUrl}
            />
          </>
        ) : null}
      </section>

      <TemplateModal
        currentParams={params}
        library={library}
        modal={templateModal}
        onClose={() => setTemplateModal({ open: false })}
        onUseTemplate={useTemplate}
      />

      <SaveRecipeModal
        key={saveTarget?.id ?? "save-recipe-modal"}
        message={saveMessage}
        onClose={() => setSaveTargetId(null)}
        onSave={(title) => void saveRecipe(title)}
        open={Boolean(saveTarget)}
        prompt={saveTarget?.prompt ?? ""}
        saving={saveStatus === "saving"}
      />

      {previewImage ? (
        <ImagePreviewDialog image={previewImage} onClose={() => setPreviewImage(null)} />
      ) : null}

      {toastText ? (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2"
        >
          <div className="focal-toast-enter rounded-full bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-surface)] shadow-[var(--shadow-md)]">
            {toastText}
          </div>
        </div>
      ) : null}
    </main>
  );
}

function useIsMobileViewport() {
  return useSyncExternalStore(subscribeViewport, readIsMobileViewport, () => false);
}

function subscribeViewport(onStoreChange: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener("resize", onStoreChange);
  return () => window.removeEventListener("resize", onStoreChange);
}

function readIsMobileViewport() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.innerWidth < 768;
}

function findProvider(config: PublicImageConfig, providerId: string) {
  return config.providers.find((item) => item.id === providerId);
}

function findModel(provider: ReturnType<typeof findProvider>, modelId: string) {
  return provider?.models.find((item) => item.id === modelId);
}

function readSupportedModelId(
  provider: ReturnType<typeof findProvider>,
  modelId: string | undefined,
  mode: GenerationMode
) {
  const model = modelId ? findModel(provider, modelId) : undefined;
  if (!model) {
    return undefined;
  }

  if (mode === "image-edit") {
    return model.supportsImageToImage ? model.id : undefined;
  }

  return model.supportsTextToImage ? model.id : undefined;
}

function readInitialProviderId(config: PublicImageConfig) {
  return findProvider(config, config.defaultProviderId)?.id ?? config.providers[0]?.id ?? "";
}

function readInitialModelId(config: PublicImageConfig) {
  const provider = findProvider(config, readInitialProviderId(config));
  return findModel(provider, config.defaultModelId)?.id ?? provider?.models[0]?.id ?? "";
}

function readFirstSupportedModelId(
  provider: ReturnType<typeof findProvider>,
  mode: GenerationMode
) {
  return provider?.models.find((item) =>
    mode === "image-edit" ? item.supportsImageToImage : item.supportsTextToImage
  )?.id;
}

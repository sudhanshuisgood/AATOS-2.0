import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent, ReactNode } from "react";

type MessageRole = "user" | "assistant";

type ChatMessage = {
  id: string;
  role: MessageRole;
  content: string;
  error?: boolean;
};

type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
  pinned?: boolean;
};

type ConnectionConfig = {
  baseUrl: string;
  chatPath: string;
  healthPath: string;
  apiKey: string;
};

type ConnectionStatus = "idle" | "checking" | "connected" | "error";
type TestResult = { tone: "success" | "error"; message: string } | null;

const CONVERSATIONS_KEY = "aatos-conversations-v1";
const CONNECTION_KEY = "aatos-connection-v1";
const DEFAULT_RENDER_URL = "https://aatos-2-0.onrender.com";
const buildEnvironment = (import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env;

const defaultConnection: ConnectionConfig = {
  baseUrl: buildEnvironment?.VITE_API_URL?.trim() || DEFAULT_RENDER_URL,
  chatPath: "/api/chat",
  healthPath: "/health",
  apiKey: "",
};

const iconPaths: Record<string, ReactNode> = {
  mark: (
    <>
      <circle cx="12" cy="12" r="8.7" />
      <path d="M3.8 14.8c3.2-4.8 12.3-7.2 16.4-4.2" />
      <path d="M6.5 18.3c3.3-3.1 8.4-4.6 12.1-3.1" />
      <circle cx="12" cy="12" r="2.1" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  messages: (
    <>
      <path d="M20.5 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-5.2A7.5 7.5 0 1 1 20.5 11.5Z" />
      <path d="M8 10h8M8 14h5" />
    </>
  ),
  copy: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  arrowUp: <path d="M12 19V5m-6 6 6-6 6 6" />,
  spark: (
    <>
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
      <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
    </>
  ),
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="2" />,
  check: <path d="m5 12 4.2 4.2L19 6.5" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16.5v.1" />
    </>
  ),
  server: (
    <>
      <rect x="4" y="4" width="16" height="6" rx="1.6" />
      <rect x="4" y="14" width="16" height="6" rx="1.6" />
      <path d="M8 7h.01M8 17h.01M12 7h4M12 17h4" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
    </>
  ),
  arrowRight: <path d="M5 12h14m-6-6 6 6-6 6" />,
  moreVertical: (
    <>
      <circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
};

function Icon({ name, size = 18, strokeWidth = 1.7 }: { name: string; size?: number; strokeWidth?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sortConversations(list: Conversation[]) {
  return [...list].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<ChatMessage>;
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string"
  );
}

function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== "object") return false;
  const conversation = value as Partial<Conversation>;
  return (
    typeof conversation.id === "string" &&
    typeof conversation.title === "string" &&
    typeof conversation.updatedAt === "number" &&
    Array.isArray(conversation.messages) &&
    conversation.messages.every(isChatMessage)
  );
}

function loadConversationStore() {
  try {
    const saved = localStorage.getItem(CONVERSATIONS_KEY);
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    const conversations = sortConversations(Array.isArray(parsed) ? parsed.filter(isConversation) : []);
    return { conversations, activeId: conversations[0]?.id ?? null };
  } catch {
    return { conversations: [] as Conversation[], activeId: null };
  }
}

function loadConnectionConfig(): ConnectionConfig {
  try {
    const saved = localStorage.getItem(CONNECTION_KEY);
    if (!saved) return defaultConnection;
    const parsed = JSON.parse(saved) as Partial<ConnectionConfig>;
    const savedBase = typeof parsed.baseUrl === "string" ? parsed.baseUrl.trim() : "";
    return {
      ...defaultConnection,
      ...parsed,
      baseUrl: savedBase || defaultConnection.baseUrl,
      chatPath: typeof parsed.chatPath === "string" && parsed.chatPath.trim() ? parsed.chatPath : defaultConnection.chatPath,
      healthPath: typeof parsed.healthPath === "string" ? parsed.healthPath : defaultConnection.healthPath,
    };
  } catch {
    return defaultConnection;
  }
}

function getConversationTitle(prompt: string) {
  const singleLine = prompt.replace(/\s+/g, " ").trim();
  return singleLine.length > 38 ? `${singleLine.slice(0, 38).trimEnd()}...` : singleLine;
}

function joinEndpoint(baseUrl: string, path: string) {
  const base = baseUrl.trim().replace(/\/+$/, "");
  const endpoint = path.trim();
  if (!endpoint || endpoint === "/") return `${base}/`;
  return `${base}/${endpoint.replace(/^\/+/, "")}`;
}

function authHeaders(apiKey: string): Record<string, string> {
  if (!apiKey.trim()) return {};
  const token = apiKey.trim();
  return { Authorization: token.startsWith("Bearer ") ? token : `Bearer ${token}` };
}

function extractReply(payload: unknown): string {
  if (typeof payload === "string") return payload.trim();
  if (!payload || typeof payload !== "object") return "";

  const record = payload as Record<string, unknown>;
  const choice = Array.isArray(record.choices) ? (record.choices[0] as Record<string, unknown> | undefined) : undefined;
  const choiceMessage = choice?.message as Record<string, unknown> | undefined;
  const responseMessage = record.message;
  const messageContent =
    responseMessage && typeof responseMessage === "object"
      ? (responseMessage as Record<string, unknown>).content
      : responseMessage;
  const candidates = [
    record.reply,
    record.response,
    record.answer,
    record.output,
    record.content,
    record.text,
    record.result,
    record.detail,
    record.error,
    messageContent,
    choiceMessage?.content,
    choice?.text,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const text = candidate
        .map((part) => {
          if (typeof part === "string") return part;
          if (part && typeof part === "object" && typeof (part as Record<string, unknown>).text === "string") {
            return (part as Record<string, string>).text;
          }
          return "";
        })
        .join("")
        .trim();
      if (text) return text;
    }
  }

  const nested = record.data;
  return nested && typeof nested === "object" ? extractReply(nested) : "";
}

function InlineText({ text }: { text: string }) {
  const pieces = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <>
      {pieces.map((piece, index) => {
        if (piece.startsWith("**") && piece.endsWith("**")) {
          return <strong key={index}>{piece.slice(2, -2)}</strong>;
        }
        if (piece.startsWith("`") && piece.endsWith("`")) {
          return <code key={index}>{piece.slice(1, -1)}</code>;
        }
        return <span key={index}>{piece}</span>;
      })}
    </>
  );
}

function FormattedContent({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="formatted-content">
      {lines.map((line, index) => {
        const heading = line.match(/^#{1,3}\s+(.+)/);
        const bullet = line.match(/^\s*[-*]\s+(.+)/);
        const numbered = line.match(/^\s*\d+[.)]\s+(.+)/);
        if (!line.trim()) return <div className="content-spacer" key={index} />;
        if (heading) return <h3 key={index}><InlineText text={heading[1]} /></h3>;
        if (bullet || numbered) {
          return (
            <div className="formatted-list-item" key={index}>
              <span className="list-marker" />
              <span><InlineText text={(bullet ?? numbered)![1]} /></span>
            </div>
          );
        }
        return <p key={index}><InlineText text={line} /></p>;
      })}
    </div>
  );
}

const starterPrompts = [
  "Help me shape a big idea",
  "Explain something complex simply",
  "Write with a little more wonder",
];

export default function App() {
  const [initialStore] = useState(loadConversationStore);
  const [conversations, setConversations] = useState<Conversation[]>(initialStore.conversations);
  const [activeId, setActiveId] = useState<string | null>(initialStore.activeId);
  const [config, setConfig] = useState<ConnectionConfig>(loadConnectionConfig);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<ConnectionConfig>(config);
  const [testResult, setTestResult] = useState<TestResult>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isWakingBackend, setIsWakingBackend] = useState(false);
  const [thinkingMode, setThinkingMode] = useState<"quick" | "deep">("quick");
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const requestController = useRef<AbortController | null>(null);
  const wakeTimerRef = useRef<number | null>(null);
  const messageViewport = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId) ?? null;
  const filteredConversations = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const list = query
      ? conversations.filter((conversation) => conversation.title.toLowerCase().includes(query))
      : conversations;
    return sortConversations(list);
  }, [conversations, searchTerm]);

  const clearWakeTimer = () => {
    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    setIsWakingBackend(false);
  };

  useEffect(() => {
    try {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
    } catch {
      // Keep the active chat usable when browser storage is unavailable.
    }
  }, [conversations]);

  useEffect(() => {
    const viewport = messageViewport.current;
    if (!viewport) return;
    const distanceFromBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
    if (isSending && distanceFromBottom > 180) return;

    const frame = window.requestAnimationFrame(() => {
      viewport.scrollTop = viewport.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeConversation?.messages.length, activeId, isSending]);

  useEffect(() => {
    if (!copyNotice) return;
    const timeout = window.setTimeout(() => setCopyNotice(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [copyNotice]);

  useEffect(() => {
    if (!menuOpenId) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpenId(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest(".conversation-row-wrap")) setMenuOpenId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpenId]);

  useEffect(() => {
    const baseUrl = config.baseUrl.trim();
    if (!baseUrl) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    setConnectionStatus((current) => (current === "idle" ? "checking" : current));

    void (async () => {
      try {
        const headers = { Accept: "application/json, text/plain", ...authHeaders(config.apiKey) };
        const healthUrl = joinEndpoint(baseUrl, config.healthPath || "/health");
        let res = await fetch(healthUrl, { method: "GET", headers, signal: controller.signal, cache: "no-store" });
        if (res.status === 404 || res.status === 405) {
          res = await fetch(joinEndpoint(baseUrl, config.chatPath || "/api/chat"), {
            method: "OPTIONS",
            headers,
            signal: controller.signal,
            cache: "no-store",
          });
        }
        if (res.ok || res.status === 204 || res.status === 404) {
          setConnectionStatus("connected");
        } else {
          setConnectionStatus("idle");
        }
      } catch {
        setConnectionStatus((current) => (current === "checking" ? "idle" : current));
      } finally {
        window.clearTimeout(timeout);
      }
    })();

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [config.baseUrl, config.healthPath, config.chatPath, config.apiKey]);

  useEffect(() => {
    return () => {
      clearWakeTimer();
      requestController.current?.abort();
    };
  }, []);

  const appendMessage = (conversationId: string, message: ChatMessage) => {
    setConversations((current) =>
      sortConversations(
        current.map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, updatedAt: Date.now(), messages: [...conversation.messages, message] }
            : conversation,
        ),
      ),
    );
  };

  const togglePinConversation = (id: string) => {
    setConversations((current) =>
      sortConversations(
        current.map((conv) => (conv.id === id ? { ...conv, pinned: !conv.pinned } : conv)),
      ),
    );
    setMenuOpenId(null);
  };

  const startRenameConversation = (conv: Conversation) => {
    setRenamingId(conv.id);
    setRenameDraft(conv.title);
    setMenuOpenId(null);
  };

  const commitRenameConversation = (id: string) => {
    const nextTitle = renameDraft.trim();
    if (nextTitle) {
      setConversations((current) =>
        current.map((conv) => (conv.id === id ? { ...conv, title: nextTitle } : conv)),
      );
    }
    setRenamingId(null);
    setRenameDraft("");
  };

  const deleteConversation = (id: string) => {
    setConversations((current) => {
      const remaining = current.filter((conv) => conv.id !== id);
      if (activeId === id) {
        setActiveId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    if (renamingId === id) setRenamingId(null);
    setMenuOpenId(null);
  };

  const startNewConversation = () => {
    setActiveId(null);
    setDraft("");
    setSidebarOpen(false);
    composerRef.current?.focus();
  };

  const openConnectionSettings = () => {
    const isDefaultRenderUrl = config.baseUrl.trim().replace(/\/+$/, "") === DEFAULT_RENDER_URL;
    setSettingsDraft({
      ...config,
      baseUrl: isDefaultRenderUrl ? "" : config.baseUrl,
    });
    setTestResult(null);
    setSettingsOpen(true);
    setSidebarOpen(false);
  };

  const saveConnectionSettings = () => {
    const enteredBaseUrl = settingsDraft.baseUrl.trim().replace(/\/+$/, "");
    const nextConfig: ConnectionConfig = {
      ...settingsDraft,
      baseUrl: enteredBaseUrl || config.baseUrl.trim() || DEFAULT_RENDER_URL,
      chatPath: settingsDraft.chatPath.trim() || "/api/chat",
      healthPath: settingsDraft.healthPath.trim(),
      apiKey: settingsDraft.apiKey.trim(),
    };
    setConfig(nextConfig);
    setConnectionStatus("idle");
    setTestResult(null);
    try {
      localStorage.setItem(CONNECTION_KEY, JSON.stringify(nextConfig));
    } catch {
      // Settings remain in memory for this session if storage is blocked.
    }
    setSettingsOpen(false);
  };

  const testConnection = async () => {
    const baseUrl = settingsDraft.baseUrl.trim().replace(/\/+$/, "") || config.baseUrl.trim() || DEFAULT_RENDER_URL;

    let url: URL;
    try {
      url = new URL(baseUrl);
      if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
        throw new Error("Use an HTTPS URL for your deployed Render service.");
      }
    } catch (error) {
      setTestResult({ tone: "error", message: error instanceof Error ? error.message : "Enter a valid backend URL." });
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 25000);
    setConnectionStatus("checking");
    setTestResult(null);
    try {
      const headers = { Accept: "application/json, text/plain", ...authHeaders(settingsDraft.apiKey) };
      const healthUrl = joinEndpoint(url.toString(), settingsDraft.healthPath || "/health");
      let response = await fetch(healthUrl, {
        method: "GET",
        headers,
        signal: controller.signal,
        cache: "no-store",
      });

      if (response.status === 404 || response.status === 405) {
        response = await fetch(joinEndpoint(url.toString(), settingsDraft.chatPath || "/api/chat"), {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ message: "ping" }),
          signal: controller.signal,
          cache: "no-store",
        });
      }

      if (!response.ok) throw new Error(`Backend check returned HTTP ${response.status}.`);
      setConnectionStatus("connected");
      setTestResult({ tone: "success", message: `Connected successfully (HTTP ${response.status}).` });
    } catch (error) {
      setConnectionStatus("error");
      const message =
        error instanceof Error && error.name === "AbortError"
          ? "The check timed out. A free Render service may still be waking up."
          : error instanceof TypeError
            ? "Could not reach this URL. Check the address, CORS settings, and that the service is awake."
            : error instanceof Error
              ? error.message
              : "Could not reach your backend.";
      setTestResult({ tone: "error", message });
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const sendMessage = async (messageText = draft) => {
    const content = messageText.trim();
    if (!content || isSending) return;

    const conversationId = activeConversation?.id ?? createId();
    const userMessage: ChatMessage = { id: createId(), role: "user", content };
    const history = [...(activeConversation?.messages ?? []), userMessage];

    setConversations((current) => {
      const existing = current.find((conversation) => conversation.id === conversationId);
      const nextConversation: Conversation = {
        id: conversationId,
        title: existing?.title ?? getConversationTitle(content),
        updatedAt: Date.now(),
        messages: [...(existing?.messages ?? []), userMessage],
        pinned: existing?.pinned,
      };
      return sortConversations([nextConversation, ...current.filter((conversation) => conversation.id !== conversationId)]);
    });
    setActiveId(conversationId);
    setDraft("");
    if (composerRef.current) composerRef.current.style.height = "auto";

    clearWakeTimer();
    setIsSending(true);
    wakeTimerRef.current = window.setTimeout(() => setIsWakingBackend(true), 3500);

    const controller = new AbortController();
    requestController.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 120000);

    try {
      const targetBaseUrl = config.baseUrl.trim() || DEFAULT_RENDER_URL;
      const payloadMessages = history.slice(-12).map(({ role, content: messageContent }) => ({
        role,
        content: messageContent,
      }));

      const response = await fetch(joinEndpoint(targetBaseUrl, config.chatPath), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/plain",
          ...authHeaders(config.apiKey),
        },
        body: JSON.stringify({
          message: content,
          messages: payloadMessages,
          mode: thinkingMode,
          stream: false,
        }),
        signal: controller.signal,
        cache: "no-store",
      });

      const responseText = await response.text();
      let responsePayload: unknown = responseText;
      try {
        responsePayload = JSON.parse(responseText);
      } catch {
        // Plain-text responses are also supported.
      }
      if (!response.ok) {
        const serverMessage = extractReply(responsePayload);
        throw new Error(serverMessage || `Your backend returned HTTP ${response.status}.`);
      }

      const reply = extractReply(responsePayload);
      if (!reply) throw new Error("The backend responded, but no reply text was found in its response.");

      appendMessage(conversationId, { id: createId(), role: "assistant", content: reply });
      setConnectionStatus("connected");
    } catch (error) {
      const isStopped = controller.signal.aborted && requestController.current !== controller;
      const wasTimedOut = controller.signal.aborted && !isStopped;
      const message = isStopped
        ? "Response stopped."
        : wasTimedOut
          ? "The request timed out. Free Render services can take a moment to wake up; please try again."
          : error instanceof TypeError
            ? "I could not reach your backend. Check that the Render service is awake and allows this app through CORS."
            : error instanceof Error
              ? error.message
              : "Something went wrong while contacting your backend.";
      appendMessage(conversationId, {
        id: createId(),
        role: "assistant",
        content: message,
        error: !isStopped,
      });
      if (!isStopped) setConnectionStatus("error");
    } finally {
      window.clearTimeout(timeout);
      clearWakeTimer();
      if (requestController.current === controller) requestController.current = null;
      setIsSending(false);
    }
  };

  const stopResponse = () => {
    clearWakeTimer();
    if (requestController.current) {
      const controller = requestController.current;
      requestController.current = null;
      controller.abort();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  const handleComposerInput = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(event.target.value);
    event.target.style.height = "auto";
    event.target.style.height = `${Math.min(event.target.scrollHeight, 144)}px`;
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const statusLabel =
    connectionStatus === "checking"
      ? "Checking backend"
      : connectionStatus === "connected"
        ? "Backend connected"
        : connectionStatus === "error"
          ? "Connection issue"
          : config.baseUrl.trim()
            ? "Backend ready"
            : "Connect backend";

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-top">
          <div className="brand-lockup">
            <div className="brand-mark"><Icon name="mark" size={24} strokeWidth={1.35} /></div>
            <div className="brand-type">
              <span className="brand-name">aatos</span>
              <span className="brand-subtitle">INTELLIGENCE</span>
            </div>
            <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}>
              <Icon name="close" size={19} />
            </button>
          </div>

          <button className="new-chat-button" onClick={startNewConversation}>
            <span className="new-chat-icon"><Icon name="plus" size={17} /></span>
            <span>New conversation</span>
          </button>

          <div className="history-heading">
            <span>YOUR CONVERSATIONS</span>
            {conversations.length > 0 && (
              <button
                className={`icon-button search-toggle ${searchOpen ? "is-active" : ""}`}
                aria-label={searchOpen ? "Close conversation search" : "Search conversations"}
                onClick={() => {
                  setSearchOpen((open) => !open);
                  setSearchTerm("");
                }}
              >
                <Icon name={searchOpen ? "close" : "search"} size={15} />
              </button>
            )}
          </div>

          {searchOpen && (
            <label className="conversation-search">
              <Icon name="search" size={15} />
              <input
                autoFocus
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Find a conversation"
                aria-label="Find a conversation"
              />
            </label>
          )}

          <div className="conversation-list">
            {filteredConversations.length > 0 ? (
              filteredConversations.map((conversation) => {
                const isRenaming = renamingId === conversation.id;
                const isMenuOpen = menuOpenId === conversation.id;

                return (
                  <div
                    className={`conversation-row-wrap ${conversation.id === activeId ? "conversation-active" : ""} ${isMenuOpen ? "menu-open" : ""}`}
                    key={conversation.id}
                  >
                    {isRenaming ? (
                      <input
                        className="conversation-rename-input"
                        autoFocus
                        value={renameDraft}
                        onChange={(event) => setRenameDraft(event.target.value)}
                        onBlur={() => commitRenameConversation(conversation.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitRenameConversation(conversation.id);
                          } else if (event.key === "Escape") {
                            setRenamingId(null);
                          }
                        }}
                        aria-label="Rename conversation"
                      />
                    ) : (
                      <button
                        type="button"
                        className="conversation-item"
                        onClick={() => {
                          setActiveId(conversation.id);
                          setMenuOpenId(null);
                          setSidebarOpen(false);
                        }}
                      >
                        <Icon name="messages" size={16} />
                        <span>{conversation.title}</span>
                        {conversation.pinned && <span className="pin-badge">PIN</span>}
                      </button>
                    )}

                    <button
                      type="button"
                      className="conversation-more-btn"
                      aria-label="Conversation options"
                      aria-expanded={isMenuOpen}
                      onClick={(event) => {
                        event.stopPropagation();
                        setMenuOpenId((current) => (current === conversation.id ? null : conversation.id));
                      }}
                    >
                      <Icon name="moreVertical" size={15} />
                    </button>

                    {isMenuOpen && (
                      <div className="conversation-menu" role="menu">
                        <button type="button" role="menuitem" onClick={() => togglePinConversation(conversation.id)}>
                          {conversation.pinned ? "Unpin" : "Pin"}
                        </button>
                        <button type="button" role="menuitem" onClick={() => startRenameConversation(conversation)}>
                          Rename
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="danger-item"
                          onClick={() => deleteConversation(conversation.id)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="empty-history">
                {searchTerm ? "No conversations found." : "Your conversations will find a home here."}
              </p>
            )}
          </div>
        </div>

        <div className="sidebar-bottom">
          <div className="local-save-note">
            <span className="local-save-icon"><Icon name="lock" size={15} /></span>
            <span><strong>Your space</strong><small>Chats saved on this device</small></span>
          </div>
          <button className="settings-button" onClick={openConnectionSettings}>
            <span className={`connection-dot dot-${connectionStatus}`} />
            <span className="settings-button-copy">
              <strong>Backend connection</strong>
              <small>{statusLabel}</small>
            </span>
            <Icon name="settings" size={17} />
          </button>
          <div className="sidebar-footnote">AATOS INTELLIGENCE <span>v1.0</span></div>
        </div>
      </aside>

      <main className="main-panel">
        <div className="ambient-stars" aria-hidden="true" />
        <div className="event-horizon" aria-hidden="true">
          <div className="horizon-glow" />
          <div className="horizon-ring" />
          <div className="horizon-core" />
          <div className="horizon-shimmer" />
        </div>

        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>
              <Icon name="menu" size={20} />
            </button>
            <div className="mobile-brand">
              <span className="brand-mark mini-mark"><Icon name="mark" size={19} strokeWidth={1.4} /></span>
              <span>aatos <small>INTELLIGENCE</small></span>
            </div>
            <div className="model-select" aria-label="Current model">
              <span className="model-indicator"><Icon name="spark" size={14} /></span>
              <span>Aatos <b>1.0</b></span>
              <span className="model-divider" />
              <span className="model-mode">{thinkingMode === "deep" ? "Deep focus" : "General"}</span>
              <span className="model-caret"><Icon name="chevron" size={13} /></span>
            </div>
          </div>

          <div className="topbar-right">
            <button className={`backend-status status-${connectionStatus}`} onClick={openConnectionSettings} aria-label={statusLabel} title={statusLabel}>
              <span className={`connection-dot dot-${connectionStatus}`} />
              <span>{statusLabel}</span>
              <Icon name="chevron" size={13} />
            </button>
            <span className="topbar-divider" />
            <div className="profile-orbit" aria-label="Aatos Intelligence"><span>A</span></div>
          </div>
        </header>

        <section className={`workspace ${activeConversation ? "workspace-chatting" : "workspace-welcome"}`}>
          {activeConversation ? (
            <div className="message-viewport" ref={messageViewport}>
              <div className="message-list">
                <div className="thread-date"><span /> ACTIVE THREAD <span /></div>
                {activeConversation.messages.map((message) => (
                  <article className={`message-row ${message.role === "user" ? "user-row" : "assistant-row"}`} key={message.id}>
                    {message.role === "assistant" && (
                      <div className="assistant-avatar"><Icon name="mark" size={17} strokeWidth={1.45} /></div>
                    )}
                    <div className={`message-body ${message.role === "user" ? "user-message-body" : "assistant-message-body"}`}>
                      {message.role === "assistant" && (
                        <div className="assistant-label"><strong>Aatos</strong><span>INTELLIGENCE</span></div>
                      )}
                      <div className={`message-content ${message.error ? "message-error" : ""}`}>
                        {message.role === "assistant" ? <FormattedContent content={message.content} /> : message.content}
                      </div>
                      {message.error && (
                        <button className="inline-settings-link" onClick={openConnectionSettings}>
                          <Icon name="settings" size={14} /> Open connection settings <Icon name="arrowRight" size={13} />
                        </button>
                      )}
                      {message.role === "assistant" && !message.error && (
                        <button
                          className="copy-answer"
                          aria-label="Copy response"
                          title="Copy response"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(message.content);
                              setCopyNotice("Copied to clipboard");
                            } catch {
                              setCopyNotice("Clipboard is unavailable here");
                            }
                          }}
                        >
                          <Icon name="copy" size={14} />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
                {isSending && (
                  <div className="message-row assistant-row loading-row">
                    <div className="assistant-avatar"><Icon name="mark" size={17} strokeWidth={1.45} /></div>
                    <div className="message-body assistant-message-body">
                      <div className="assistant-label">
                        <strong>Aatos</strong>
                        <span>{isWakingBackend ? "WAKING" : "THINKING"}</span>
                      </div>
                      <div className="thinking-line">
                        <span className="thinking-dots"><i /><i /><i /></span>
                        <span>
                          {isWakingBackend
                            ? "Waking orbital core (Render cold start)..."
                            : "Finding the signal in the noise"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                <div className="message-bottom-anchor" />
              </div>
            </div>
          ) : (
            <div className="welcome-screen">
              <div className="welcome-intro">
                <div className="welcome-brand-lockup">
                  <span className="welcome-brand-mark"><Icon name="mark" size={29} strokeWidth={1.3} /></span>
                  <span className="welcome-brand-name">Aatos</span>
                  <span className="welcome-brand-divider" />
                  <span className="welcome-brand-descriptor">INTELLIGENCE</span>
                </div>
                <h1>Think beyond<br />the <em>obvious.</em></h1>
                <p>A little curiosity can take you a long way.<br className="desktop-break" /> What are we exploring today?</p>
              </div>
              <div className="starter-prompts" aria-label="Suggested prompts">
                {starterPrompts.map((prompt, index) => (
                  <button key={prompt} onClick={() => void sendMessage(prompt)}>
                    <span className="starter-index">0{index + 1}</span>
                    <span>{prompt}</span>
                    <Icon name="arrowRight" size={15} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="composer-stage">
          <form className="composer-shell" onSubmit={handleSubmit}>
            <textarea
              ref={composerRef}
              rows={1}
              value={draft}
              onChange={handleComposerInput}
              onKeyDown={handleComposerKeyDown}
              placeholder="Ask Aatos anything..."
              aria-label="Message Aatos Intelligence"
            />
            <div className="composer-toolbar">
              <div className="composer-tools">
                <span className="composer-live-mark"><span /></span>
                <span className="composer-helper">A thought, a question, a beginning.</span>
              </div>
              <div className="composer-actions">
                <button
                  className={`thinking-mode ${thinkingMode === "deep" ? "thinking-mode-active" : ""}`}
                  type="button"
                  onClick={() => setThinkingMode((mode) => (mode === "quick" ? "deep" : "quick"))}
                  aria-label={`Switch to ${thinkingMode === "quick" ? "deep focus" : "general"} mode`}
                  title="Switch response mode"
                >
                  <Icon name="spark" size={15} />
                  <span>{thinkingMode === "deep" ? "Deep focus" : "General"}</span>
                </button>
                <button
                  className={`send-button ${isSending ? "send-stop" : ""}`}
                  type={isSending ? "button" : "submit"}
                  onClick={isSending ? stopResponse : undefined}
                  disabled={!isSending && !draft.trim()}
                  aria-label={isSending ? "Stop response" : "Send message"}
                  title={isSending ? "Stop response" : "Send message"}
                >
                  <Icon name={isSending ? "stop" : "arrowUp"} size={18} strokeWidth={1.9} />
                </button>
              </div>
            </div>
          </form>
          <div className="composer-footnote">
            <span>AI can make mistakes. Check anything that matters.</span>
            <span className="footnote-separator">/</span>
            <span>Free Render services may take a moment to wake.</span>
          </div>
        </div>

        {copyNotice && <div className="copy-toast"><Icon name="check" size={15} />{copyNotice}</div>}
      </main>

      {settingsOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSettingsOpen(false);
        }}>
          <section className="connection-modal" role="dialog" aria-modal="true" aria-labelledby="connection-title">
            <button className="icon-button modal-close" aria-label="Close settings" onClick={() => setSettingsOpen(false)}>
              <Icon name="close" size={19} />
            </button>
            <div className="modal-icon"><Icon name="server" size={21} /></div>
            <p className="modal-eyebrow">YOUR SERVICE, YOUR SIGNAL</p>
            <h2 id="connection-title">Connect your backend</h2>
            <p className="modal-description">Point Aatos to your Render service. Prompts go directly from this browser to your API.</p>

            <div className="settings-fields">
              <label className="field-label">
                <span>Backend base URL</span>
                <input
                  type="url"
                  value={settingsDraft.baseUrl}
                  onChange={(event) => setSettingsDraft((draftValue) => ({ ...draftValue, baseUrl: event.target.value }))}
                  placeholder="Enter custom backend URL (leave blank to keep active default)"
                  autoComplete="off"
                />
                <small>Leave empty to keep the active default endpoint, or enter your own HTTPS URL.</small>
              </label>

              <div className="field-grid">
                <label className="field-label">
                  <span>Chat endpoint</span>
                  <input
                    type="text"
                    value={settingsDraft.chatPath}
                    onChange={(event) => setSettingsDraft((draftValue) => ({ ...draftValue, chatPath: event.target.value }))}
                    placeholder="/api/chat"
                    spellCheck={false}
                  />
                </label>
                <label className="field-label">
                  <span>Health check path</span>
                  <input
                    type="text"
                    value={settingsDraft.healthPath}
                    onChange={(event) => setSettingsDraft((draftValue) => ({ ...draftValue, healthPath: event.target.value }))}
                    placeholder="/health"
                    spellCheck={false}
                  />
                </label>
              </div>

              <label className="field-label">
                <span>Bearer token <em>OPTIONAL</em></span>
                <input
                  type="password"
                  value={settingsDraft.apiKey}
                  onChange={(event) => setSettingsDraft((draftValue) => ({ ...draftValue, apiKey: event.target.value }))}
                  placeholder="Paste an API token if your service requires one"
                  autoComplete="new-password"
                />
                <small>Stored in this browser only. Do not use a secret that must remain private.</small>
              </label>
            </div>

            <div className="connection-hint">
              <span className="hint-icon"><Icon name="lock" size={15} /></span>
              <span>Your API must allow this site's origin with CORS. A sleeping free instance can take a minute to respond.</span>
            </div>

            {testResult && (
              <div className={`test-result test-${testResult.tone}`} role="status">
                <Icon name={testResult.tone === "success" ? "check" : "alert"} size={16} />
                <span>{testResult.message}</span>
              </div>
            )}

            <div className="modal-actions">
              <button className="test-button" onClick={() => void testConnection()} disabled={connectionStatus === "checking"}>
                {connectionStatus === "checking" ? <span className="button-spinner" /> : <Icon name="server" size={16} />}
                {connectionStatus === "checking" ? "Checking service..." : "Test connection"}
              </button>
              <button className="save-button" onClick={saveConnectionSettings}>Save connection <Icon name="arrowRight" size={15} /></button>
            </div>
            <p className="request-contract">Chat requests send <code>message</code> and <code>messages</code>; replies can be plain text or JSON.</p>
          </section>
        </div>
      )}
    </div>
  );
}
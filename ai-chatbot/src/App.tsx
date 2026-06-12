import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  CodeXml,
  Feather,
  GraduationCap,
  Send,
  Trash2,
  Plus,
  Moon,
  Sun,
  Bot,
  User,
  Copy,
  Check,
  Volume2,
  VolumeX,
  RotateCcw,
  AlertCircle,
  Menu,
  X,
  SlidersHorizontal,
  Info,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Message, ChatSession, Persona } from "./types";
import { PERSONAS, PROMPT_SUGGESTIONS } from "./constants";
import { MarkdownRenderer } from "./components/MarkdownRenderer";

const LOCAL_STORAGE_SESSION_KEY = "ai_chatbot_sessions";
const LOCAL_STORAGE_ACTIVE_ID_KEY = "ai_chatbot_active_id";
const LOCAL_STORAGE_THEME_KEY = "ai_chatbot_dark";

export default function App() {
  // Theme state
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_THEME_KEY);
    return saved ? saved === "true" : true; // Default to dark mode for visual impact
  });

  // Sessions list & active session
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");

  // Input Box & controls
  const [inputText, setInputText] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // UI state
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [copiedSessionId, setCopiedSessionId] = useState<string | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  // Text-To-Speech state
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const speechUttRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Automatic scroll anchors helper
  const chatBottomRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Load configuration status from server on first paint
  useEffect(() => {
    fetch("/api/config-status")
      .then((res) => res.json())
      .then((data) => {
        setApiConfigured(data.isConfigured);
      })
      .catch(() => setApiConfigured(false));
  }, []);

  // Sync dark mode class on document element
  useEffect(() => {
    localStorage.setItem(LOCAL_STORAGE_THEME_KEY, String(darkMode));
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  // Load chat sessions from local storage
  useEffect(() => {
    const savedSessions = localStorage.getItem(LOCAL_STORAGE_SESSION_KEY);
    const savedActiveId = localStorage.getItem(LOCAL_STORAGE_ACTIVE_ID_KEY);

    if (savedSessions) {
      try {
        const parsed = JSON.parse(savedSessions) as ChatSession[];
        if (parsed.length > 0) {
          setSessions(parsed);
          if (savedActiveId && parsed.some((s) => s.id === savedActiveId)) {
            setActiveSessionId(savedActiveId);
          } else {
            setActiveSessionId(parsed[0].id);
          }
          return;
        }
      } catch (e) {
        console.error("Corrupted local storage data, resetting.", e);
      }
    }

    // Initialize with a default companion session
    const defaultId = `session-${Date.now()}`;
    const initialSession: ChatSession = {
      id: defaultId,
      title: "Interactive Hello World",
      messages: [
        {
          id: `msg-welcome-0`,
          sender: "bot",
          text: "Hi there! I am your AI Chatbot powered by Gemini 3.5 Flash. I'm ready to learn, write, plan, or write code. Select or tweak a specific Persona on the sidebar, choose one of the starter questions, or type any prompt below to begin our conversation!",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ],
      persona: "general",
      temperature: 0.7,
      lastUpdated: new Date().toISOString(),
    };

    setSessions([initialSession]);
    setActiveSessionId(defaultId);
  }, []);

  // Sync sessions database to localStorage on modifications
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem(LOCAL_STORAGE_SESSION_KEY, JSON.stringify(sessions));
    }
  }, [sessions]);

  // Sync active id to localStorage
  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem(LOCAL_STORAGE_ACTIVE_ID_KEY, activeSessionId);
    }
  }, [activeSessionId]);

  // Safely grab current active session properties
  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];

  // Auto-scroll logic targeting the newest message
  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior });
    }
  };

  // Watch for message triggers or typing triggers to push scroll down
  useEffect(() => {
    if (activeSession?.messages) {
      setTimeout(() => scrollToBottom("smooth"), 100);
    }
  }, [activeSession?.messages?.length, isGenerating]);

  // Stop any active TTS voice when message active session changes
  useEffect(() => {
    if (speakingMessageId) {
      window.speechSynthesis?.cancel();
      setSpeakingMessageId(null);
    }
  }, [activeSessionId]);

  // Helper Persona Finder
  const currentPersona = PERSONAS.find((p) => p.id === (activeSession?.persona || "general")) || PERSONAS[0];

  // Initialize a fresh new chat session
  const handleCreateSession = (personaId: string = "general") => {
    const selectedP = PERSONAS.find((p) => p.id === personaId) || PERSONAS[0];
    const newId = `session-${Date.now()}`;
    const newSession: ChatSession = {
      id: newId,
      title: `New ${selectedP.name} Session`,
      messages: [
        {
          id: `msg-${Date.now()}`,
          sender: "bot",
          text: `Logged in as **${selectedP.name}**. I am initialized with the following instruction: *"${selectedP.tagline}"*. How can I help you?`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ],
      persona: personaId,
      temperature: 0.7,
      lastUpdated: new Date().toISOString(),
    };

    setSessions((prev) => [newSession, ...prev]);
    setActiveSessionId(newId);
    setInputText("");
    setErrorMessage(null);
  };

  // Delete a session
  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (sessions.length === 1) {
      // If deleting the last one, reset with standard
      const defaultId = `session-${Date.now()}`;
      const initialSession: ChatSession = {
        id: defaultId,
        title: "Default Chat Session",
        messages: [
          {
            id: `msg-${Date.now()}`,
            sender: "bot",
            text: "Starting fresh. Tweak my Persona options and prompt starters above to get going!",
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ],
        persona: "general",
        temperature: 0.7,
        lastUpdated: new Date().toISOString(),
      };
      setSessions([initialSession]);
      setActiveSessionId(defaultId);
    } else {
      const index = sessions.findIndex((s) => s.id === id);
      const remaining = sessions.filter((s) => s.id !== id);
      setSessions(remaining);
      if (activeSessionId === id) {
        // Set to next or previous
        const nextActive = remaining[index === 0 ? 0 : index - 1];
        setActiveSessionId(nextActive.id);
      }
    }
    setErrorMessage(null);
  };

  // Trigger renaming state for session
  const startEditingSession = (id: string, currentTitle: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSessionId(id);
    setEditingTitle(currentTitle);
  };

  // Save renamed session title
  const saveSessionTitle = (id: string) => {
    if (editingTitle.trim() === "") return;
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: editingTitle.trim() } : s))
    );
    setEditingSessionId(null);
  };

  // Change active session settings (persona/temperature)
  const updateSessionPreference = (updates: Partial<Pick<ChatSession, "persona" | "temperature" | "title">>) => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              ...updates,
              lastUpdated: new Date().toISOString(),
            }
          : s
      )
    );
  };

  // Primary submission flow
  const handleSendMessage = async (customText?: string) => {
    const textToSend = (customText || inputText).trim();
    if (!textToSend || isGenerating) return;

    if (!customText) {
      setInputText("");
    }
    setErrorMessage(null);

    // Create user message
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    // Optimistically update sessions UI state
    let updatedMsgs = [...(activeSession?.messages || []), userMsg];
    
    // Auto rename empty default title to reflect first user query
    let newTitle = activeSession?.title || "Active Chat";
    if (activeSession && (activeSession.title.startsWith("New ") || activeSession.title === "Interactive Hello World")) {
      newTitle = textToSend.slice(0, 24) + (textToSend.length > 24 ? "..." : "");
    }

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              title: newTitle,
              messages: updatedMsgs,
              lastUpdated: new Date().toISOString(),
            }
          : s
      )
    );

    setIsGenerating(true);

    try {
      const personaObj = PERSONAS.find((p) => p.id === activeSession.persona) || PERSONAS[0];

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMsgs,
          systemInstruction: personaObj.systemInstruction,
          temperature: activeSession.temperature,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "A communication block occurred with the server.");
      }

      // Append bot response beautifully
      const botMsg: Message = {
        id: `bot-${Date.now()}`,
        sender: "bot",
        text: data.text,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                messages: [...s.messages, botMsg],
                lastUpdated: new Date().toISOString(),
              }
            : s
        )
      );
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || "An error occurred. Check your server terminal.");
    } finally {
      setIsGenerating(false);
    }
  };

  // Clear current thread context
  const handleClearHistory = () => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              messages: [
                {
                  id: `welcome-${Date.now()}`,
                  sender: "bot",
                  text: `History cleared. I am acting as **${currentPersona.name}**. Let's start fresh!`,
                  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                },
              ],
              lastUpdated: new Date().toISOString(),
            }
          : s
      )
    );
    setErrorMessage(null);
  };

  // Quick helper to match persona icon name with react element
  const getPersonaIcon = (iconName: string, className: string = "size-5") => {
    switch (iconName) {
      case "Sparkles":
        return <Sparkles className={className} />;
      case "CodeXml":
        return <CodeXml className={className} />;
      case "Feather":
        return <Feather className={className} />;
      case "GraduationCap":
        return <GraduationCap className={className} />;
      default:
        return <Sparkles className={className} />;
    }
  };

  // Copy assistant bubble text callback
  const copyToClipboard = async (messageId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSessionId(messageId);
      setTimeout(() => setCopiedSessionId(null), 2000);
    } catch (err) {
      console.error("Could not copy message text.", err);
    }
  };

  // Web Speech API text-to-speech toggler
  const toggleSpeech = (messageId: string, text: string) => {
    if (!window.speechSynthesis) {
      alert("Text-to-speech is unfortunately not supported by your current browser environment.");
      return;
    }

    if (speakingMessageId === messageId) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel(); // Stop former
    
    // Clean text to avoid parsing markdown chars audibly
    const cleanText = text
      .replace(/(\*\*|`|#|\[.*?\]\(.*?\))/g, "")
      .replace(/```[\s\S]*?```/g, "[Code segment omitted]");

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.onend = () => {
      setSpeakingMessageId(null);
    };
    utterance.onerror = () => {
      setSpeakingMessageId(null);
    };

    speechUttRef.current = utterance;
    setSpeakingMessageId(messageId);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="flex h-screen w-full select-none overflow-hidden bg-stone-50 text-stone-900 transition-colors duration-200 dark:bg-[#0a0a0a] dark:text-stone-100 font-sans">
      
      {/* Dynamic API Configuration Health Indicator Panel */}
      {apiConfigured === false && (
        <div className="absolute top-0 left-0 right-0 z-50 bg-amber-500 text-stone-950 text-xs py-2 px-4 font-medium flex items-center justify-between shadow-md select-text">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0 animate-bounce" />
            <span>
              <strong>Secret Key Required:</strong> GEMINI_API_KEY has not been registered yet. Proceed to <strong>Settings &gt; Secrets</strong> in AI Studio and add it to authorize instant AI query generation.
            </span>
          </div>
          <button
            onClick={() => setApiConfigured(null)}
            className="hover:bg-amber-600/30 p-1 rounded transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Sidebar Navigation */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="relative flex h-full shrink-0 flex-col border-r border-stone-200 bg-stone-100 dark:border-white/5 dark:bg-[#121212]"
          >
            {/* Header branding */}
            <div className="flex items-center justify-between border-b border-stone-200/80 px-4 py-4 dark:border-white/5">
              <div className="flex items-center gap-2.5">
                <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/30">
                  <Bot size={18} />
                </div>
                <div>
                  <h1 className="font-display text-sm font-bold tracking-tight text-stone-900 dark:text-white">
                    NEURAL_NODE_V4
                  </h1>
                  <span className="font-mono text-[10px] text-stone-500 dark:text-white/40">
                    Model: v3.5 Flash
                  </span>
                </div>
              </div>
              
              {/* Force small devices to close sidebar via click */}
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 lg:hidden"
              >
                <X size={16} />
              </button>
            </div>

            {/* Create session buttons panel */}
            <div className="p-4 space-y-2">
              <button
                onClick={() => handleCreateSession("general")}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 px-4 py-2.5 text-sm font-medium transition-all focus:outline-none dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10 dark:text-white cursor-pointer"
              >
                <Plus size={14} aria-hidden="true" />
                <span>New Conversation</span>
              </button>
            </div>

            {/* Conversation list section */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-2 space-y-1 py-1.5 selection:bg-transparent">
              <div className="px-3 py-2 font-display text-[10px] uppercase tracking-widest text-stone-400 dark:text-white/30 font-bold">
                Recent History
              </div>
              
              {sessions.map((sess) => {
                const isActive = sess.id === activeSessionId;
                const sessPersona = PERSONAS.find((p) => p.id === sess.persona) || PERSONAS[0];
                const isEditing = editingSessionId === sess.id;

                return (
                  <div
                    key={sess.id}
                    onClick={() => {
                      if (!isEditing) {
                        setActiveSessionId(sess.id);
                        setErrorMessage(null);
                      }
                    }}
                    className={`group relative flex items-center justify-between rounded-xl px-3 py-2.5 transition-all duration-150 cursor-pointer ${
                      isActive
                        ? "bg-stone-200/70 text-indigo-600 dark:bg-white/10 dark:text-white font-medium"
                        : "text-stone-600 hover:bg-stone-200/40 hover:text-stone-900 dark:text-white/60 dark:hover:bg-white/5"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="shrink-0 text-stone-400 dark:text-white/40 group-hover:text-indigo-400 transition-colors">
                        {getPersonaIcon(sessPersona.icon, "size-4.5")}
                      </span>

                      {isEditing ? (
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={() => saveSessionTitle(sess.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveSessionTitle(sess.id);
                            if (e.key === "Escape") setEditingSessionId(null);
                          }}
                          autoFocus
                          className="w-full bg-white dark:bg-[#1a1a1a] dark:border-white/10 text-xs px-1 py-0.5 rounded border border-stone-300 outline-none font-sans text-stone-900 dark:text-white"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <p
                          onDoubleClick={(e) => startEditingSession(sess.id, sess.title, e)}
                          className="truncate text-xs tracking-tight"
                          title="Double click to rename thread"
                        >
                          {sess.title}
                        </p>
                      )}
                    </div>

                    {/* Desktop Hover Controls */}
                    {!isEditing && (
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap ml-1.5 shrink-0">
                        <button
                          onClick={(e) => startEditingSession(sess.id, sess.title, e)}
                          className="p-1 rounded text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-300/30 dark:hover:bg-stone-700/30"
                          title="Rename chat"
                        >
                          <Feather size={12} />
                        </button>
                        <button
                          onClick={(e) => handleDeleteSession(sess.id, e)}
                          className="p-1 rounded text-stone-400 hover:text-rose-500 hover:bg-stone-300/30 dark:hover:bg-stone-700/30"
                          title="Delete chat"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Sidebar Footer with Theme toggles */}
            <div className="mt-auto border-t border-stone-200/80 p-3.5 dark:border-white/5 bg-black/20 text-xs text-white/60">
              
              {/* Persona preview summary */}
              <div className="mb-3.5 rounded-xl bg-stone-200/40 p-3 dark:bg-white/5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-stone-500 dark:text-white/40">
                    {getPersonaIcon(currentPersona.icon, "size-4")}
                  </span>
                  <span className="font-semibold text-stone-700 dark:text-white/80">
                    {currentPersona.name}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 line-clamp-2 leading-relaxed dark:text-white/40">
                  {currentPersona.description}
                </p>
              </div>

              <div className="flex items-center justify-between">
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 p-2.5 text-stone-600 transition-all dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10 dark:text-white cursor-pointer w-full justify-center shadow-xs"
                >
                  {darkMode ? (
                    <>
                      <Sun size={14} className="text-amber-500" />
                      <span>Light Theme</span>
                    </>
                  ) : (
                    <>
                      <Moon size={14} className="text-indigo-500" />
                      <span>Dark Theme</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main chat interface panel */}
      <main className="flex h-full flex-1 flex-col overflow-hidden min-w-0 bg-stone-50 dark:bg-[#0a0a0a]">
        
        {/* Chat Header Control bar */}
        <header className="flex h-16 items-center justify-between border-b border-stone-200 bg-white px-4 shrink-0 transition-colors dark:border-white/5 dark:bg-black/10 dark:backdrop-blur-md">
          
          <div className="flex items-center gap-3">
            {/* Sidebar toggle */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="rounded-xl border border-stone-200 bg-stone-50 p-2 text-stone-500 hover:bg-stone-100 dark:border-white/10 dark:bg-white/5 dark:text-stone-400 dark:hover:bg-white/10 cursor-pointer"
              title={sidebarOpen ? "Minimize sidebar" : "Display sidebar"}
            >
              <Menu size={16} />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm font-bold tracking-tight text-stone-900 dark:text-white">
                  {activeSession?.messages?.length === 0 ? "NEURAL_NODE_V4" : activeSession?.title}
                </h2>
                <span className="hidden sm:inline-block rounded-md bg-stone-100 dark:bg-[#22c55e]/10 text-stone-500 dark:text-[#22c55e] text-[10px] font-bold px-1.5 py-0.5 border border-stone-200/40 dark:border-[#22c55e]/20">
                  {activeSession?.messages?.length === 0 ? "STABLE" : "ACTIVE"}
                </span>
              </div>
              <p className="hidden md:block text-[11px] text-stone-500 dark:text-white/40 truncate max-w-xs lg:max-w-md">
                {currentPersona.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden sm:block text-xs text-stone-400 dark:text-white/40">Latency: 42ms</div>
            <div className="hidden sm:block h-8 w-px bg-stone-200 dark:bg-white/5"></div>
            
            {/* Clear conversations thread and start fresh */}
            <button
              onClick={handleClearHistory}
              className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 px-3 py-2 text-xs transition-colors dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10 dark:text-neutral-300 cursor-pointer"
              title="Clear active conversation logs"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Reset Context</span>
            </button>

            {/* Config preferences slider triggers */}
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs transition-all cursor-pointer ${
                showSettings
                  ? "bg-indigo-50 text-indigo-600 dark:bg-[#6366f1]/10 dark:border dark:border-[#6366f1]/20 dark:text-[#818cf8] font-semibold"
                  : "border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10 dark:text-stone-400"
              }`}
            >
              <SlidersHorizontal size={13} />
              <span className="hidden sm:inline">Tune Model</span>
            </button>
          </div>
        </header>

        {/* Floating Preferences configurations */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-stone-200 bg-stone-100/50 p-4 transition-colors dark:border-white/5 dark:bg-black/20"
            >
              <div className="mx-auto max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-5 px-1 selection:bg-transparent">
                
                {/* Persona selector options */}
                <div className="md:col-span-8 space-y-2">
                  <label className="font-display text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/40">
                    Substitute Active Assistant Persona
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PERSONAS.map((p) => {
                      const isSelected = activeSession?.persona === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => updateSessionPreference({ persona: p.id })}
                          className={`flex items-start text-left gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-white border-indigo-500 shadow-xs dark:bg-white/10 dark:border-indigo-500"
                              : "bg-white/40 border-stone-200/60 hover:bg-white dark:bg-white/5 dark:border-white/5 dark:hover:bg-white/10"
                          }`}
                        >
                          <span
                            className={`rounded-lg p-1.5 shrink-0 ${
                              isSelected
                                ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400"
                                : "bg-stone-100 text-stone-400 dark:bg-white/10"
                            }`}
                          >
                            {getPersonaIcon(p.icon, "size-4")}
                          </span>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-stone-800 dark:text-white block">
                              {p.name}
                            </span>
                            <span className="text-[10px] text-stone-400 dark:text-white/40 block line-clamp-1">
                              {p.tagline}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Temperature slider container */}
                <div className="md:col-span-4 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="font-display text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/40">
                        Temperature Tuning
                      </label>
                      <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/20 px-1.5 py-0.5 rounded">
                        {activeSession?.temperature || 0.7}
                      </span>
                    </div>
                    <p className="text-[10px] text-stone-400 dark:text-white/30 leading-normal mb-3">
                      High numbers yield highly creative outcomes. Lower settings provide concise structure.
                    </p>
                    <input
                      type="range"
                      min="0.1"
                      max="1.5"
                      step="0.1"
                      value={activeSession?.temperature || 0.7}
                      onChange={(e) => updateSessionPreference({ temperature: parseFloat(e.target.value) })}
                      className="w-full accent-indigo-500 h-1 rounded bg-stone-200 dark:bg-white/10 outline-none cursor-pointer"
                    />
                    <div className="flex justify-between text-[9px] text-stone-400 dark:text-white/20 font-mono mt-1">
                      <span>Concise / Strict</span>
                      <span>Creative / Fluid</span>
                    </div>
                  </div>

                  {/* Diagnostic status */}
                  <div className="bg-white/50 border border-stone-200/50 rounded-xl p-2.5 dark:bg-white/5 dark:border-white/5 flex items-center gap-2">
                    <Info size={13} className="text-stone-400 dark:text-white/40 shrink-0" />
                    <span className="text-[10px] text-stone-500 dark:text-white/40">
                      Settings sync to this conversational bubble instantly.
                    </span>
                  </div>
                </div>

              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Chat Scrolling Dialogs box */}
        <div
          ref={chatContainerRef}
          className="flex-1 overflow-y-auto custom-scrollbar px-4 py-8"
        >
          <div className="mx-auto max-w-4xl space-y-6">

            {/* If no custom dialogues are set up, present prompt templates guides */}
            {activeSession?.messages?.length === 0 ? (
              <div className="py-8 space-y-8 select-text">
                <div className="text-center space-y-3 max-w-lg mx-auto">
                  <span className="inline-flex rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 p-3.5 dark:bg-indigo-500/10 dark:border-indigo-500/20 dark:text-indigo-400 animate-pulse">
                    {getPersonaIcon(currentPersona.icon, "size-7")}
                  </span>
                  <h3 className="text-lg font-bold font-display text-stone-900 dark:text-white pt-1">
                    Meet {currentPersona.name}
                  </h3>
                  <p className="text-xs text-stone-500 leading-relaxed dark:text-white/60">
                    {currentPersona.description} We are tuned into a high-contrast sandboxed environment. Ask me to formulate responses or brainstorm topics below.
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-display text-[11px] font-bold uppercase tracking-wider text-stone-400 dark:text-white/30 text-center">
                    Inspirational prompt starters based on topic
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
                    {PROMPT_SUGGESTIONS.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(s.text)}
                        className="flex flex-col items-start text-left p-3.5 rounded-xl border border-stone-200/80 bg-white hover:border-indigo-500 hover:shadow-xs hover:bg-stone-50 dark:border-white/5 dark:bg-[#121212] dark:hover:border-indigo-500/80 dark:hover:bg-[#1a1a1a] transition-all cursor-pointer group"
                      >
                        <div className="flex items-center gap-2 mb-1.5 text-stone-400 dark:text-white/30 group-hover:text-indigo-500">
                          {getPersonaIcon(s.icon, "size-3.5")}
                          <span className="text-[10px] font-bold uppercase tracking-wide">
                            {s.category}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-stone-800 dark:text-white line-clamp-1 mb-0.5">
                          {s.label}
                        </p>
                        <p className="text-[10px] text-stone-400 dark:text-white/40 leading-normal line-clamp-2">
                          {s.text}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* Message logs stream rendering list */
              <div className="space-y-8 select-text w-full max-w-3xl mx-auto">
                {activeSession?.messages?.map((msg) => {
                  const isBot = msg.sender === "bot";
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                      className="flex gap-6 w-full"
                    >
                      {/* Speaker mini avatar styled exactly like JD / USER / AI blocks from design */}
                      <span
                        className={`w-8 h-8 rounded flex items-center justify-center shrink-0 text-[10px] font-bold tracking-wider text-white ${
                          isBot
                            ? "bg-[#6366f1]"
                            : "bg-white/10"
                        }`}
                      >
                        {isBot ? "AI" : "USER"}
                      </span>

                      {/* Msg content box */}
                      <div className="flex-1 pt-1 space-y-2">
                        {/* Bubble wrapper */}
                        <div className="text-stone-900 dark:text-white/90 leading-relaxed font-sans">
                          {isBot ? (
                            <div className="space-y-3 text-sm">
                              <MarkdownRenderer text={msg.text} />
                            </div>
                          ) : (
                            <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          )}
                        </div>

                        {/* Text utilities and meta indicators */}
                        <div className="flex items-center gap-3 text-[10px] text-stone-400 dark:text-white/30 select-none pt-1">
                          <span>{msg.timestamp}</span>
                          
                          {isBot && (
                            <div className="flex items-center gap-2">
                              {/* Copy response text */}
                              <button
                                onClick={() => copyToClipboard(msg.id, msg.text)}
                                className="p-1 rounded hover:bg-stone-200/50 dark:hover:bg-white/5 hover:text-stone-700 dark:hover:text-white transition-colors"
                                title="Copy response text"
                              >
                                {copiedSessionId === msg.id ? (
                                  <Check size={12} className="text-emerald-500" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>

                              {/* Audio Speak feedback trigger */}
                              <button
                                onClick={() => toggleSpeech(msg.id, msg.text)}
                                className={`p-1 rounded hover:bg-stone-200/50 dark:hover:bg-white/5 hover:text-stone-700 dark:hover:text-white transition-colors ${
                                  speakingMessageId === msg.id ? "text-indigo-600 dark:text-indigo-400" : ""
                                }`}
                                title={speakingMessageId === msg.id ? "Stop voice assistant" : "Listen to response Audibly"}
                              >
                                {speakingMessageId === msg.id ? (
                                  <VolumeX size={12} className="animate-pulse" />
                                ) : (
                                  <Volume2 size={12} />
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                      </div>
                    </motion.div>
                  );
                })}

                {/* Simulated Streaming Typing Indicator */}
                {isGenerating && (
                  <div className="flex gap-6 w-full">
                    <span className="w-8 h-8 rounded flex items-center justify-center shrink-0 text-[10px] font-bold tracking-wider text-white bg-indigo-600">
                      AI
                    </span>
                    <div className="flex-1 pt-1 space-y-2">
                      <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-stone-100 border border-stone-200/60 dark:bg-[#1a1a1a] dark:border-white/10 rounded-xl h-10 shadow-xs">
                        <span className="size-1.5 rounded-full bg-stone-400 dark:bg-white/30 animate-bounce" style={{ animationDelay: "0ms" }}></span>
                        <span className="size-1.5 rounded-full bg-stone-400 dark:bg-white/30 animate-bounce" style={{ animationDelay: "150ms" }}></span>
                        <span className="size-1.5 rounded-full bg-stone-400 dark:bg-white/30 animate-bounce" style={{ animationDelay: "300ms" }}></span>
                      </div>
                      <span className="text-[9px] text-[#818cf8] px-1 font-semibold tracking-wide flex items-center gap-1.5 animate-pulse">
                        <Sparkles size={10} className="animate-spin" /> Gathering context and consulting Gemini...
                      </span>
                    </div>
                  </div>
                )}

                {/* System Error Message diagnostics */}
                {errorMessage && (
                  <div className="flex gap-6 w-full">
                    <span className="w-8 h-8 rounded flex items-center justify-center shrink-0 text-[10px] bg-amber-500 text-stone-950 font-bold">INFO</span>
                    <div className="flex-1 pt-1">
                      <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-700 dark:border-rose-950/20 dark:bg-[#1a1a1a] dark:text-rose-400 flex items-start gap-2.5">
                        <AlertCircle className="size-4 shrink-0 mt-0.5 text-rose-500" />
                        <div>
                          <p className="font-semibold tracking-normal">Processing Interruption</p>
                          <p className="leading-relaxed mt-0.5">{errorMessage}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            )}

            <div ref={chatBottomRef} />
          </div>
        </div>

        {/* Input box section */}
        <footer className="border-t border-stone-200/60 bg-white p-6 pb-8 shrink-0 transition-colors dark:border-white/5 dark:bg-transparent">
          <div className="mx-auto max-w-3xl relative">
            
            {/* Context helpers floating on top */}
            <div className="absolute -top-12 left-0 right-0 flex justify-center gap-2 select-none">
              <button
                type="button"
                onClick={handleClearHistory}
                className="px-3.5 py-1.5 bg-white hover:bg-stone-50 border border-stone-200/80 rounded-full text-[11px] text-[#a3a3a3] dark:bg-[#121212] dark:border-white/10 dark:text-white/50 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer shadow-sm"
              >
                Clear Context
              </button>
              {activeSession?.messages?.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const lastUserMsg = [...activeSession.messages].reverse().find(m => m.sender === "user");
                    if (lastUserMsg) {
                      handleSendMessage(lastUserMsg.text);
                    }
                  }}
                  className="px-3.5 py-1.5 bg-white hover:bg-stone-50 border border-stone-200/80 rounded-full text-[11px] text-[#a3a3a3] dark:bg-[#121212] dark:border-white/10 dark:text-white/50 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer shadow-sm"
                >
                  Regenerate Response
                </button>
              )}
            </div>

            <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 shadow-sm focus-within:border-indigo-500/50 focus-within:ring-1 focus-within:ring-indigo-500/20 transition-all dark:bg-[#1a1a1a] dark:border-white/10 dark:focus-within:border-indigo-500/50">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
              >
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder={currentPersona.placeholder}
                  rows={2}
                  className="w-full bg-transparent border-none focus:ring-0 text-stone-900 placeholder-stone-400 dark:text-white dark:placeholder-white/20 resize-none h-12 leading-relaxed outline-none select-text text-sm"
                />

                <div className="flex justify-between items-center mt-2 pt-2 border-t border-stone-100 dark:border-white/5">
                  <div className="flex gap-1.5 text-stone-400 dark:text-white/30 select-none">
                    <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide font-mono">
                      <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>ACTIVE_NODE: {currentPersona.name}</span>
                    </span>
                  </div>
                  
                  <button
                    type="submit"
                    disabled={!inputText.trim() || isGenerating}
                    className="px-6 py-2 bg-[#6366f1] hover:bg-[#4f46e5] text-white font-semibold text-sm rounded-xl transition-all shadow-lg hover:shadow-indigo-600/30 disabled:bg-stone-200 disabled:text-stone-400 dark:disabled:bg-white/5 dark:disabled:text-white/20 dark:disabled:shadow-none cursor-pointer"
                  >
                    Send Message
                  </button>
                </div>
              </form>
            </div>

            <p className="text-center text-[10px] text-stone-400 dark:text-white/20 mt-4 tracking-wider uppercase font-mono select-none">
              NEURAL_NODE MAY PRODUCE HALLUCINATIONS. VERIFY CRITICAL CODE.
            </p>
          </div>
        </footer>

      </main>
    </div>
  );
}

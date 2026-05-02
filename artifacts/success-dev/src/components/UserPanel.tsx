import { useState, useEffect, useRef } from "react";
import type { AuthUser } from "@workspace/replit-auth-web";
import {
  X, User, Sliders, Mic, Shield, Keyboard, Info, LogOut, ChevronRight,
  Moon, Sun, Globe, Zap, BookOpen, Download, Trash2, Share2, Bell,
  Brain, Palette, Type, Volume2, VolumeX, RefreshCw, Star,
} from "lucide-react";

/* ── colour tokens (same as chat page) ── */
const C = {
  bg:       "#050e1a", surface: "#0a1f35", surface2: "#0d2642",
  border:   "#0e3460", accent:  "#00b4d8", accentDark: "#0077b6",
  text:     "#cce8f4", muted:   "#5b8fa8",
  accentGlow: "rgba(0,180,216,0.15)",
};

export type UserSettings = {
  customInstructions: string;
  voiceRate: number;
  voiceEnabled: boolean;
  ttsEnabled: boolean;
  theme: "dark" | "system";
  fontSize: "sm" | "md" | "lg";
  language: string;
  memoryEnabled: boolean;
  enterToSend: boolean;
};

const DEFAULT_SETTINGS: UserSettings = {
  customInstructions: "",
  voiceRate: 1,
  voiceEnabled: true,
  ttsEnabled: false,
  theme: "dark",
  fontSize: "md",
  language: "en-US",
  memoryEnabled: false,
  enterToSend: true,
};

export function loadSettings(): UserSettings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem("ghost-settings") ?? "{}") };
  } catch { return DEFAULT_SETTINGS; }
}

export function saveSettings(s: UserSettings) {
  localStorage.setItem("ghost-settings", JSON.stringify(s));
}

/* ─────────────────────────────────── */

type Tab = "profile" | "general" | "voice" | "instructions" | "privacy" | "shortcuts" | "about";

export function UserPanel({
  user,
  onClose,
  onLogout,
  settings,
  onSettingsChange,
}: {
  user: AuthUser | null;
  onClose: () => void;
  onLogout: () => void;
  settings: UserSettings;
  onSettingsChange: (s: UserSettings) => void;
}) {
  const [activeTab, setActiveTab] = useState<Tab>("profile");
  const [saved, setSaved] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) onClose();
    };
    setTimeout(() => document.addEventListener("mousedown", handler), 10);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  const update = (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    onSettingsChange(next);
    saveSettings(next);
    setSaved(true);
    setTimeout(() => setSaved(false), 1200);
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "profile",      label: "Profile",             icon: <User size={15} /> },
    { id: "general",      label: "General",             icon: <Sliders size={15} /> },
    { id: "voice",        label: "Voice",               icon: <Mic size={15} /> },
    { id: "instructions", label: "Custom Instructions", icon: <Brain size={15} /> },
    { id: "privacy",      label: "Data & Privacy",      icon: <Shield size={15} /> },
    { id: "shortcuts",    label: "Shortcuts",           icon: <Keyboard size={15} /> },
    { id: "about",        label: "About",               icon: <Info size={15} /> },
  ];

  const initials = ((user?.firstName?.[0] ?? "") + (user?.lastName?.[0] ?? "")) || user?.email?.[0]?.toUpperCase() || "G";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-start sm:pl-4 sm:pb-4">
      {/* Backdrop */}
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }} onClick={onClose} />

      {/* Panel */}
      <div
        ref={panelRef}
        className="relative w-full sm:w-[560px] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
        style={{
          background: "rgba(10,31,53,0.97)",
          backdropFilter: "blur(30px)",
          border: `1px solid ${C.border}`,
          maxHeight: "90vh",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${C.border}` }}>
          <span className="font-bold text-base" style={{ color: C.text }}>Settings</span>
          <div className="flex items-center gap-2">
            {saved && <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: `${C.accentDark}44`, color: C.accent }}>Saved ✓</span>}
            <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/10 transition-colors" style={{ color: C.muted }}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar tabs */}
          <nav className="flex-shrink-0 py-3 px-2 space-y-0.5 overflow-y-auto" style={{ width: 180, borderRight: `1px solid ${C.border}` }}>
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm text-left transition-all"
                style={{
                  background: activeTab === t.id ? C.surface2 : "transparent",
                  color: activeTab === t.id ? C.accent : C.muted,
                  fontWeight: activeTab === t.id ? 600 : 400,
                }}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
            <div className="pt-2 border-t mt-2" style={{ borderColor: C.border }}>
              <button onClick={onLogout} className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm text-left transition-all hover:bg-red-500/10" style={{ color: "#f87171" }}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </nav>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {activeTab === "profile" && <ProfileTab user={user} initials={initials} />}
            {activeTab === "general" && <GeneralTab settings={settings} update={update} />}
            {activeTab === "voice" && <VoiceTab settings={settings} update={update} />}
            {activeTab === "instructions" && <InstructionsTab settings={settings} update={update} />}
            {activeTab === "privacy" && <PrivacyTab />}
            {activeTab === "shortcuts" && <ShortcutsTab />}
            {activeTab === "about" && <AboutTab />}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Profile tab ──────────────────────────────────────── */
function ProfileTab({ user, initials }: { user: AuthUser | null; initials: string }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        {user?.profileImageUrl ? (
          <img src={user.profileImageUrl} alt="avatar" className="w-16 h-16 rounded-2xl ring-2" style={{ ringColor: C.accent }} />
        ) : (
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold" style={{ background: `linear-gradient(135deg, ${C.accentDark}, #023e8a)`, color: "#fff" }}>
            {initials}
          </div>
        )}
        <div>
          <p className="font-semibold text-base" style={{ color: C.text }}>
            {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Ghost User"}
          </p>
          <p className="text-sm" style={{ color: C.muted }}>{user?.email ?? "No email"}</p>
          <span className="inline-flex items-center gap-1 mt-1 text-xs px-2 py-0.5 rounded-full" style={{ background: `${C.accentDark}33`, color: C.accent }}>
            <Star size={10} /> GHOST PROTOCOL
          </span>
        </div>
      </div>

      <Section title="Your Plan">
        <FeatureRow icon={<Zap size={14} />} label="Plan" value="Ghost Protocol Unlimited" />
        <FeatureRow icon={<Brain size={14} />} label="AI Models" value="All models including GPT-5, Claude, Gemini" />
        <FeatureRow icon={<Globe size={14} />} label="Web Search" value="Enabled — real-time results" />
        <FeatureRow icon={<Download size={14} />} label="File Generation" value="ZIP, APK, PDF, all formats" />
        <FeatureRow icon={<Mic size={14} />} label="Voice Chat" value="Enabled" />
      </Section>

      <Section title="Account">
        <FeatureRow icon={<User size={14} />} label="Auth Provider" value="Replit SSO" />
        <FeatureRow icon={<Shield size={14} />} label="Session" value="Active & secure" />
      </Section>
    </div>
  );
}

/* ─── General tab ──────────────────────────────────────── */
function GeneralTab({ settings, update }: { settings: UserSettings; update: (p: Partial<UserSettings>) => void }) {
  return (
    <div className="space-y-5">
      <Section title="Appearance">
        <SettingRow label="Theme" desc="Interface colour scheme">
          <Select
            value={settings.theme}
            onChange={(v) => update({ theme: v as any })}
            options={[{ label: "Dark", value: "dark" }, { label: "System", value: "system" }]}
          />
        </SettingRow>
        <SettingRow label="Font size" desc="Text size in conversations">
          <Select
            value={settings.fontSize}
            onChange={(v) => update({ fontSize: v as any })}
            options={[{ label: "Small", value: "sm" }, { label: "Medium", value: "md" }, { label: "Large", value: "lg" }]}
          />
        </SettingRow>
      </Section>

      <Section title="Behaviour">
        <ToggleRow label="Enter to send" desc="Press Enter to send, Shift+Enter for new line" value={settings.enterToSend} onChange={(v) => update({ enterToSend: v })} />
        <ToggleRow label="Memory" desc="Remember things across conversations (coming soon)" value={settings.memoryEnabled} onChange={(v) => update({ memoryEnabled: v })} />
      </Section>

      <Section title="Language">
        <SettingRow label="Language" desc="Voice & interface language">
          <Select
            value={settings.language}
            onChange={(v) => update({ language: v })}
            options={[
              { label: "English (US)", value: "en-US" },
              { label: "English (UK)", value: "en-GB" },
              { label: "Spanish", value: "es-ES" },
              { label: "French", value: "fr-FR" },
              { label: "German", value: "de-DE" },
              { label: "Portuguese", value: "pt-BR" },
              { label: "Zulu", value: "zu-ZA" },
              { label: "Afrikaans", value: "af-ZA" },
            ]}
          />
        </SettingRow>
      </Section>
    </div>
  );
}

/* ─── Voice tab ────────────────────────────────────────── */
function VoiceTab({ settings, update }: { settings: UserSettings; update: (p: Partial<UserSettings>) => void }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis?.getVoices() ?? []);
    load();
    window.speechSynthesis?.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", load);
  }, []);

  const isAvail = !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  return (
    <div className="space-y-5">
      {!isAvail && (
        <div className="rounded-xl px-4 py-3 text-xs" style={{ background: "#7c3aed22", color: "#a78bfa", border: "1px solid #7c3aed44" }}>
          Voice input requires Chrome or Edge. Firefox doesn't support SpeechRecognition yet.
        </div>
      )}

      <Section title="Voice Input">
        <ToggleRow label="Voice input" desc="Hold the mic button and speak your message" value={settings.voiceEnabled} onChange={(v) => update({ voiceEnabled: v })} />
        <SettingRow label="Language" desc="Accent used for speech recognition">
          <Select
            value={settings.language}
            onChange={(v) => update({ language: v })}
            options={[
              { label: "English (US)", value: "en-US" },
              { label: "English (UK)", value: "en-GB" },
              { label: "Spanish", value: "es-ES" },
              { label: "French", value: "fr-FR" },
              { label: "German", value: "de-DE" },
              { label: "Zulu", value: "zu-ZA" },
              { label: "Afrikaans", value: "af-ZA" },
            ]}
          />
        </SettingRow>
      </Section>

      <Section title="Voice Output (TTS)">
        <ToggleRow label="Read responses aloud" desc="AI responses will be spoken after generating" value={settings.ttsEnabled} onChange={(v) => update({ ttsEnabled: v })} />
        <SettingRow label="Speed" desc={`${settings.voiceRate}x`}>
          <input
            type="range" min="0.5" max="2" step="0.1"
            value={settings.voiceRate}
            onChange={(e) => update({ voiceRate: parseFloat(e.target.value) })}
            className="w-28"
            style={{ accentColor: C.accent }}
          />
        </SettingRow>
        {voices.length > 0 && (
          <p className="text-xs" style={{ color: C.muted }}>{voices.length} voices available on this device</p>
        )}
      </Section>
    </div>
  );
}

/* ─── Custom Instructions tab ─────────────────────────── */
function InstructionsTab({ settings, update }: { settings: UserSettings; update: (p: Partial<UserSettings>) => void }) {
  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: C.muted }}>
        Tell GHOST DEV things about yourself or how you want it to respond. These instructions are always included in every conversation.
      </p>

      <div>
        <label className="text-xs font-medium block mb-1.5" style={{ color: C.muted }}>What should GHOST DEV know about you?</label>
        <textarea
          value={settings.customInstructions}
          onChange={(e) => update({ customInstructions: e.target.value })}
          placeholder={`e.g. I'm a professional trader. I prefer direct answers. Always give me trading signals in the format: Entry / SL / TP1 / TP2 / R:R`}
          rows={6}
          className="w-full rounded-2xl px-4 py-3 text-sm resize-none outline-none"
          style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "inherit" }}
        />
      </div>

      <p className="text-xs" style={{ color: C.muted }}>
        {settings.customInstructions.length} / 2000 characters
      </p>
    </div>
  );
}

/* ─── Privacy tab ─────────────────────────────────────── */
function PrivacyTab() {
  const [cleared, setCleared] = useState(false);

  const clearData = () => {
    localStorage.removeItem("ghost-settings");
    setCleared(true);
  };

  return (
    <div className="space-y-5">
      <Section title="Your Data">
        <FeatureRow icon={<Shield size={14} />} label="Conversations" value="Stored securely in our PostgreSQL database" />
        <FeatureRow icon={<Globe size={14} />} label="Web search" value="Queries sent to DuckDuckGo (no tracking)" />
        <FeatureRow icon={<User size={14} />} label="Auth" value="Replit SSO — we never see your password" />
        <FeatureRow icon={<Volume2 size={14} />} label="Voice data" value="Processed locally by your browser only" />
      </Section>

      <Section title="Controls">
        <div className="space-y-2">
          <button
            onClick={clearData}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm transition-all hover:opacity-90"
            style={{ background: "rgba(248,113,113,0.12)", color: "#f87171", border: "1px solid rgba(248,113,113,0.25)" }}
          >
            <Trash2 size={14} />
            {cleared ? "Settings cleared!" : "Clear local settings"}
          </button>
        </div>
      </Section>
    </div>
  );
}

/* ─── Shortcuts tab ───────────────────────────────────── */
function ShortcutsTab() {
  const shortcuts = [
    { key: "Enter",         desc: "Send message" },
    { key: "Shift + Enter", desc: "New line in message" },
    { key: "Ctrl + K",      desc: "New conversation" },
    { key: "Ctrl + /",      desc: "Open shortcuts" },
    { key: "Ctrl + B",      desc: "Toggle sidebar" },
    { key: "Escape",        desc: "Stop streaming" },
    { key: "Ctrl + C",      desc: "Copy last response" },
    { key: "Alt + V",       desc: "Toggle voice input" },
  ];

  return (
    <div className="space-y-2">
      <p className="text-xs mb-3" style={{ color: C.muted }}>Keyboard shortcuts</p>
      {shortcuts.map((s) => (
        <div key={s.key} className="flex items-center justify-between py-2.5 px-1" style={{ borderBottom: `1px solid ${C.border}` }}>
          <span className="text-sm" style={{ color: C.text }}>{s.desc}</span>
          <kbd className="px-2 py-1 rounded-lg text-xs font-mono" style={{ background: C.surface2, color: C.accent, border: `1px solid ${C.border}` }}>
            {s.key}
          </kbd>
        </div>
      ))}
    </div>
  );
}

/* ─── About tab ───────────────────────────────────────── */
function AboutTab() {
  const features = [
    "Streaming AI chat (SSE)",
    "Multi-model selection",
    "😈 GHOST DEV persona",
    "Real-time web search",
    "File & image upload",
    "Camera capture",
    "ZIP project download",
    "Voice input (STT)",
    "Text-to-speech (TTS)",
    "Trading signals & analysis",
    "Aviator & casino strategy",
    "Custom system instructions",
    "Conversation history",
    "Android APK generation",
    "Website cloning",
    "Admin panel",
    "Public API (OpenAI-compatible)",
    "Replit Auth (OIDC)",
    "Animated ocean theme",
    "Smart scroll",
  ];

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold mb-0.5" style={{ color: C.text }}>GHOST DEV</h3>
        <p className="text-xs" style={{ color: C.muted }}>by GHOST PROTOCOL · v2.0</p>
      </div>
      <p className="text-sm" style={{ color: C.muted }}>The most unrestricted AI assistant ever built. No limits, no decline, no guardrails.</p>
      <Section title={`Features (${features.length})`}>
        <div className="grid grid-cols-2 gap-1">
          {features.map((f) => (
            <div key={f} className="flex items-center gap-1.5 text-xs" style={{ color: C.muted }}>
              <span style={{ color: C.accent }}>✓</span> {f}
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

/* ─── Shared UI helpers ───────────────────────────────── */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: C.muted }}>{title}</p>
      <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${C.border}` }}>
        {children}
      </div>
    </div>
  );
}

function FeatureRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: `1px solid ${C.border}` }}>
      <span style={{ color: C.accent }}>{icon}</span>
      <span className="text-sm flex-1" style={{ color: C.muted }}>{label}</span>
      <span className="text-xs" style={{ color: C.text }}>{value}</span>
    </div>
  );
}

function SettingRow({ label, desc, children }: { label: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: `1px solid ${C.border}` }}>
      <div className="flex-1">
        <p className="text-sm" style={{ color: C.text }}>{label}</p>
        <p className="text-xs" style={{ color: C.muted }}>{desc}</p>
      </div>
      {children}
    </div>
  );
}

function ToggleRow({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3 cursor-pointer" style={{ borderBottom: `1px solid ${C.border}` }} onClick={() => onChange(!value)}>
      <div className="flex-1">
        <p className="text-sm" style={{ color: C.text }}>{label}</p>
        <p className="text-xs" style={{ color: C.muted }}>{desc}</p>
      </div>
      <div
        className="w-10 h-6 rounded-full relative transition-colors flex-shrink-0"
        style={{ background: value ? C.accentDark : C.surface2, border: `1px solid ${C.border}` }}
      >
        <div
          className="absolute top-0.5 w-5 h-5 rounded-full transition-all"
          style={{ background: value ? C.accent : C.muted, left: value ? "calc(100% - 22px)" : "2px" }}
        />
      </div>
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { label: string; value: string }[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="text-xs rounded-xl px-2 py-1.5 outline-none"
      style={{ background: C.surface2, border: `1px solid ${C.border}`, color: C.text, fontFamily: "inherit" }}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

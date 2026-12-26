import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets,
  Send,
  X,
  RotateCcw,
  Sparkles,
  ImagePlus,
  ExternalLink,
  CheckCircle2,
  Info,
  Wrench,
  MessageCircle,
} from 'lucide-react';
import { agentApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

const STUDENT_QUICK_ACTIONS = [
  'Report a Water Issue',
  'Track My Complaint',
  'Check Existing Complaints',
  'Water Safety Guidance',
];

const ADMIN_QUICK_ACTIONS = [
  'Which building has the most water complaints?',
  'Summarize pending urgent complaints',
  'Which water stations need inspection?',
  'Summarize monthly complaint statistics',
  'Show potential duplicate complaints',
];

function FormattedText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="leading-relaxed">
            {parts.map((part, idx) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={idx} className="font-semibold">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={idx}>{part}</span>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export default function AquaAIChatWidget({ mode = 'floating', role = 'student' }) {
  const toast = useToast();
  const isEmbedded = mode === 'embedded';
  const [open, setOpen] = useState(isEmbedded);
  const [messages, setMessages] = useState([]);
  const [draftComplaint, setDraftComplaint] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [providerInfo, setProviderInfo] = useState({
    llmConfigured: false,
    provider: 'none',
    providerNote: '',
  });
  const [attachedImage, setAttachedImage] = useState(null);
  const endRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const data = await agentApi.getHistory();
      setMessages(data.messages || []);
      setDraftComplaint(data.draftComplaint || null);
      setProviderInfo({
        llmConfigured: Boolean(data.llmConfigured),
        provider: data.provider || 'none',
        providerNote: data.providerNote || '',
      });
    } catch {
      // ignore initial error
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (open && messages.length === 0) {
      loadHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open]);

  const sendText = async (textToSend) => {
    const clean = String(textToSend || '').trim();
    if (!clean || sending) return;

    const optimisticUser = {
      _id: `temp-${Date.now()}`,
      sender: 'user',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setInput('');
    const imgToSend = attachedImage;
    setAttachedImage(null);
    setSending(true);

    try {
      const data = await agentApi.sendMessage(clean, imgToSend);
      setMessages(data.messages || []);
      setDraftComplaint(data.draftComplaint || null);
      setProviderInfo({
        llmConfigured: Boolean(data.llmConfigured),
        provider: data.provider || 'none',
        providerNote: data.providerNote || '',
      });
    } catch (err) {
      toast.error(err.message || 'AquaAI could not process that message.');
      setMessages((prev) => prev.filter((m) => m._id !== optimisticUser._id));
    } finally {
      setSending(false);
    }
  };

  const handleReset = async () => {
    try {
      const data = await agentApi.reset();
      setMessages(data.messages || []);
      setDraftComplaint(null);
      setAttachedImage(null);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      toast.error('Please select a JPG, PNG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5 MB.');
      return;
    }
    setAttachedImage(file);
  };

  const quickActions = role === 'admin' ? ADMIN_QUICK_ACTIONS : STUDENT_QUICK_ACTIONS;

  const chatBody = (
    <div
      className={`flex flex-col bg-white ${
        isEmbedded
          ? 'rounded-2xl border border-slate-200 shadow-sm h-[calc(100vh-13rem)] min-h-[520px]'
          : 'rounded-2xl border border-slate-200 shadow-2xl w-[94vw] sm:w-[410px] h-[560px] max-h-[80vh]'
      } overflow-hidden`}
    >
      {/* Header */}
      <div className="bg-navy-900 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm ring-1 ring-teal-300/40">
            <Droplets className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-display font-bold truncate">AquaAI</h3>
              <span className="rounded-full bg-teal-500/20 border border-teal-400/30 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                {providerInfo.llmConfigured ? providerInfo.provider.toUpperCase() : 'ML + DB Mode'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate">
              {role === 'admin' ? 'Admin Water Analytics Assistant' : 'Campus Water Assistant'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            title="Start new conversation"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-navy-800 hover:text-white transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          {!isEmbedded && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              title="Minimize AquaAI"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-navy-800 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Honest LLM Provider Config Notice */}
      {!providerInfo.llmConfigured && providerInfo.providerNote && (
        <div className="bg-amber-50/90 border-b border-amber-200 px-3.5 py-2 flex items-start gap-2 text-[11px] text-amber-900 shrink-0">
          <Info className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
          <span className="leading-snug">{providerInfo.providerNote}</span>
        </div>
      )}

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/70">
        {loadingHistory ? (
          <div className="flex items-center justify-center py-10 text-xs text-slate-500">
            Loading AquaAI conversation...
          </div>
        ) : (
          messages.map((m, idx) => {
            const isUser = m.sender === 'user';
            const dups = m.metadata?.duplicateMatches || [];
            const submitted = m.metadata?.submittedComplaint;
            return (
              <div
                key={m._id || idx}
                className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-teal-300">
                    <Droplets className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] shadow-sm ${
                    isUser
                      ? 'bg-teal-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-navy-900 rounded-bl-sm'
                  }`}
                >
                  <FormattedText text={m.text} />

                  {/* Tool badges */}
                  {!isUser && m.toolCallsUsed && m.toolCallsUsed.length > 0 && (
                    <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap gap-1">
                      {m.toolCallsUsed.map((tool, tIdx) => (
                        <span
                          key={tIdx}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600"
                        >
                          <Wrench className="h-2.5 w-2.5 text-teal-600" />
                          {tool}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Duplicate Match Action Card inside chat */}
                  {!isUser && dups.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      {dups.slice(0, 2).map((d) => (
                        <div
                          key={d.complaintId}
                          className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-navy-900">
                              {d.complaintId}
                            </span>
                            <span className="rounded-full bg-amber-200 px-2 py-0.5 font-bold text-amber-900">
                              {d.similarityPercent}% Match
                            </span>
                          </div>
                          <p className="font-semibold text-navy-900">{d.title}</p>
                          <p className="text-slate-600">
                            {d.status} • {d.location}
                          </p>
                          <Link
                            to={
                              role === 'admin'
                                ? `/admin/duplicates`
                                : `/student/track?id=${d.complaintId}`
                            }
                            className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline pt-0.5"
                          >
                            <ExternalLink className="h-3 w-3" /> View Existing Complaint
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Submitted Complaint Tracking Card inside chat */}
                  {!isUser && submitted && (
                    <div className="mt-2.5 rounded-xl border border-teal-200 bg-teal-50 p-2.5 text-[11px] flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-navy-900">{submitted.complaintId}</p>
                        <p className="text-slate-600">{submitted.status}</p>
                      </div>
                      <Link
                        to={`/student/track?id=${submitted.complaintId}`}
                        className="btn-primary text-[11px] py-1 px-2.5"
                      >
                        <ExternalLink className="h-3 w-3" /> Track
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-end gap-2 justify-start">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-900 text-teal-300">
              <Droplets className="h-3.5 w-3.5" />
            </div>
            <div className="rounded-2xl rounded-bl-sm bg-white border border-slate-200 px-4 py-2.5 text-xs text-slate-500 flex items-center gap-1.5 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-600 animate-bounce" />
              <span
                className="h-1.5 w-1.5 rounded-full bg-teal-600 animate-bounce"
                style={{ animationDelay: '0.15s' }}
              />
              <span
                className="h-1.5 w-1.5 rounded-full bg-teal-600 animate-bounce"
                style={{ animationDelay: '0.3s' }}
              />
              <span className="ml-1.5">AquaAI is checking records...</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Explicit Confirmation Controls when Draft is Ready */}
      {role === 'student' && draftComplaint?.awaitConfirmation && !sending && (
        <div className="bg-teal-50 border-t border-teal-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-semibold text-navy-900">
            Ready to register this water complaint?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => sendText('Cancel')}
              className="btn-secondary text-[11px] py-1 px-2.5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => sendText('Confirm')}
              className="btn-primary text-[11px] py-1 px-2.5"
            >
              <CheckCircle2 className="h-3 w-3" /> Confirm &amp; Submit
            </button>
          </div>
        </div>
      )}

      {/* Quick Action Suggestions */}
      <div className="bg-white border-t border-slate-100 px-3 pt-2 pb-1 flex gap-1.5 overflow-x-auto shrink-0">
        {quickActions.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => sendText(q)}
            className="shrink-0 rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Area */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendText(input);
        }}
        className="bg-white p-3 border-t border-slate-100 space-y-1.5 shrink-0"
      >
        {attachedImage && (
          <div className="flex items-center justify-between rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] text-navy-900">
            <span className="truncate">Attached: {attachedImage.name}</span>
            <button
              type="button"
              onClick={() => setAttachedImage(null)}
              className="text-slate-500 hover:text-red-600 ml-2"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          {role === 'student' && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleImagePick}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach optional water issue photo"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-teal-700 transition-colors shrink-0"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
            </>
          )}

          <input
            type="text"
            className="input-field py-2 text-xs sm:text-sm"
            placeholder={
              role === 'admin'
                ? 'Ask AquaAI about water complaints, buildings, urgent issues...'
                : 'Describe a drinking water issue or ask about your complaint...'
            }
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-primary p-2.5 shrink-0"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );

  if (isEmbedded) {
    return chatBody;
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && chatBody}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex items-center gap-2.5 rounded-full bg-navy-900 px-4 py-3 text-white shadow-xl ring-2 ring-teal-400/50 hover:bg-navy-800 transition-all hover:scale-105"
        aria-label="Open AquaAI Campus Water Assistant"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-white">
          {open ? <MessageCircle className="h-4 w-4" /> : <Droplets className="h-4 w-4" />}
        </span>
        <span className="text-sm font-display font-bold tracking-tight">
          {open ? 'Hide AquaAI' : 'Ask AquaAI'}
        </span>
        <Sparkles className="h-4 w-4 text-teal-300" />
      </button>
    </div>
  );
}

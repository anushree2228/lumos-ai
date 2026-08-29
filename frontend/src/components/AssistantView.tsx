import React, { useState } from 'react';
import { 
  Bot, Send, ShieldCheck, Sparkles, AlertCircle, 
  HelpCircle, MessageSquare, CheckCircle2, CornerDownLeft
} from 'lucide-react';
import { api, Case } from '../lib/api';

interface AssistantProps {
  activeCase: Case | null;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
  grounded?: boolean;
}

export const AssistantView: React.FC<AssistantProps> = ({ activeCase }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'I am the Evidence-Grounded Investigation Assistant. I answer questions strictly based on ingested case evidence and programmatically validate citations against authenticated database records.',
      citations: [],
      grounded: true
    }
  ]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const sampleQueries = [
    "Where was the person last confirmed?",
    "What evidence supports the candidate movement routes?",
    "Which observations contradict each other?",
    "Which cameras should investigators review next?",
    "What happened in the chronological timeline?"
  ];

  const handleSend = async (questionText?: string) => {
    const q = questionText || query;
    if (!q.trim() || !activeCase) return;

    setMessages((prev) => [...prev, { role: 'user', content: q }]);
    setQuery('');
    setLoading(true);

    try {
      const res = await api.askAssistant(activeCase.case_id, q);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.answer,
          citations: res.citations || [],
          grounded: res.grounded
        }
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'An error occurred while querying the evidence database.',
          grounded: false
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      {/* Header */}
      <div className="glass-panel p-4 rounded-xl flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-400" />
            Evidence-Grounded AI Investigator Assistant
          </h2>
          <p className="text-xs text-slate-400">
            Strictly grounded in ingested case evidence. Programmatically rejects hallucinations or unverified citations.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
          CITATION VALIDATION ACTIVE
        </span>
      </div>

      {/* Suggested Quick Queries */}
      <div className="flex flex-wrap gap-2">
        {sampleQueries.map((sq, i) => (
          <button
            key={i}
            onClick={() => handleSend(sq)}
            className="text-xs px-3 py-1.5 rounded-lg bg-investigation-card hover:bg-investigation-border/60 border border-investigation-border text-slate-300 transition-all text-left"
          >
            {sq}
          </button>
        ))}
      </div>

      {/* Chat Messages Log */}
      <div className="glass-card p-5 rounded-xl space-y-4 min-h-[420px] max-h-[520px] overflow-y-auto">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-2xl p-4 rounded-xl text-xs leading-relaxed space-y-2 ${
                m.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-none shadow-md'
                  : 'bg-investigation-dark/90 text-slate-200 border border-investigation-border rounded-bl-none'
              }`}
            >
              <div className="whitespace-pre-line">{m.content}</div>

              {/* Citations Pill Bar */}
              {m.citations && m.citations.length > 0 && (
                <div className="pt-2 border-t border-slate-700/60 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] text-slate-400 font-medium">Verified Evidence Citations:</span>
                  {m.citations.map((cid) => (
                    <span
                      key={cid}
                      className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-mono font-semibold border border-blue-500/30"
                    >
                      {cid}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="text-xs text-slate-400 italic flex items-center gap-2 p-2">
            <Sparkles className="h-4 w-4 animate-spin text-blue-400" />
            <span>Retrieving and validating evidence citations...</span>
          </div>
        )}
      </div>

      {/* Input Box */}
      <div className="flex items-center space-x-2">
        <input
          type="text"
          placeholder="Ask an evidence-grounded question about this case..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          className="flex-1 bg-investigation-dark border border-investigation-border rounded-xl px-4 py-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={() => handleSend()}
          disabled={loading || !query.trim()}
          className="p-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-all shadow disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { api } from '../services/api';
import { SesaMascot } from './SesaMascot';

interface AssistantWidgetProps {
  subject?: string;
  variant?: 'modal' | 'dock';
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Hi!',
  "I don't understand division.",
  'What is 25% of 80?',
  'Solve 3x + 4 = 19',
];

export const AssistantWidget: React.FC<AssistantWidgetProps> = ({
  subject,
  variant = 'modal',
  onClose,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<
    Array<{
      role: 'buddy' | 'student';
      text: string;
      hint?: string;
      practice?: { prompt: string; answer: string; explanation: string };
    }>
  >([
    {
      role: 'buddy',
      text: "Hey superstar! I'm SESA Buddy. Ask me any topic you're stuck on and I'll give you a simple example and hint!",
    },
  ]);
  const [practiceAnswer, setPracticeAnswer] = useState('');
  const [practiceFeedback, setPracticeFeedback] = useState('');

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length, loading]);

  const sendQuestion = async (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'student', text: trimmed }]);
    setQuestion('');
    setPracticeAnswer('');
    setPracticeFeedback('');
    setLoading(true);
    try {
      const res = await api.post<{
        reply: string;
        hint: string;
        practicePrompt?: { prompt: string; answer: string; explanation: string };
      }>('/assistant/ask', { question: trimmed, subject });
      setMessages((prev) => [
        ...prev,
        {
          role: 'buddy',
          text: res.reply,
          hint: res.hint,
          practice: res.practicePrompt,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'buddy', text: "Oops! I couldn't reach my study notes just now. Try again!" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const isDock = variant === 'dock';

  return (
    <div
      data-testid={isDock ? 'sesa-chatbot-dock' : 'sesa-chatbot-modal'}
      className={
        isDock
          ? 'absolute bottom-3 right-3 left-3 sm:left-auto sm:right-4 sm:w-[375px] h-[440px] max-h-[calc(100%-24px)] z-40 flex flex-col'
          : 'fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4'
      }
    >
      <div
        className={`bg-[#13182E] w-full flex flex-col border border-violet-500/45 shadow-[0_0_32px_rgba(139,92,246,0.45)] animate-pop-in ${
          isDock
            ? 'h-full rounded-3xl overflow-hidden'
            : 'sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[88vh]'
        }`}
      >
        <div
          className={`p-3.5 sm:p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-violet-600 to-cyan-500 text-white ${
            isDock ? 'rounded-t-3xl shrink-0' : 'rounded-t-3xl'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Bot className="w-6 h-6" />
            <div>
              <h2 className="font-black text-base">Ask SESA Buddy</h2>
              <p className="text-[11px] font-bold text-white/80">AI Study Co-Pilot • Safe &amp; Grade-Smart</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30"
            aria-label="Close Assistant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-[#0B0E1A]">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'student' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl p-3.5 text-sm font-bold space-y-2 ${
                  m.role === 'student'
                    ? 'bg-violet-600 text-white shadow-neon-purple'
                    : 'bg-[#1A213D] border border-white/10 text-slate-100'
                }`}
              >
                {m.role === 'buddy' && idx === 0 && (
                  <div className="flex justify-center pb-1">
                    <SesaMascot mood="explaining" size={58} />
                  </div>
                )}
                <p className="whitespace-pre-line">{m.text}</p>
                {m.hint && (
                  <p className="text-xs font-extrabold text-amber-300 bg-amber-400/10 border border-amber-400/30 px-2.5 py-1.5 rounded-xl">
                    💡 Hint: {m.hint}
                  </p>
                )}
                {m.practice && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-2">
                    <p className="text-xs font-black text-emerald-300">{m.practice.prompt}</p>
                    <div className="flex gap-2">
                      <input
                        value={practiceAnswer}
                        onChange={(e) => setPracticeAnswer(e.target.value)}
                        placeholder="Your answer..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-white/15 text-xs font-bold bg-[#0B0E1A] text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPracticeFeedback(
                            practiceAnswer.trim().toLowerCase() === m.practice!.answer.toLowerCase()
                              ? `Awesome! ${m.practice!.explanation}`
                              : `Good try! ${m.practice!.explanation}`
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-black"
                      >
                        Try
                      </button>
                    </div>
                {practiceFeedback && (
                      <p className="text-xs font-extrabold text-cyan-300">{practiceFeedback}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        <div className="p-3 bg-[#13182E] border-t border-white/10 space-y-2.5 rounded-b-3xl">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendQuestion(qp)}
                className="shrink-0 px-3 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-300 text-xs font-extrabold hover:bg-violet-500/25 inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>{qp}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(question);
            }}
            className="flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask SESA Buddy anything..."
              className="flex-1 px-4 py-2.5 rounded-2xl bg-[#0B0E1A] border border-white/15 focus:border-cyan-400 focus:outline-none text-sm font-bold text-white"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="btn-chunky px-4 py-2.5 bg-violet-600 text-white shadow-chunky-purple"
              aria-label="Send question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

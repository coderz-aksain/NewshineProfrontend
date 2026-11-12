import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, LoaderCircle, MessageCircle, Mic, Package, Send, Sparkles, X } from 'lucide-react';
import { Link } from '@/context/RouterContext';
import { useStore } from '@/context/StoreContext';
import { formatINR } from '@/utils/format';
import { answerProductQuestion, type ProductAssistantLink } from '@/utils/productAssistant';
import type { Product } from '@/types';

type Message = {
  id: number;
  role: 'assistant' | 'customer';
  text: string;
  products?: Product[];
  link?: ProductAssistantLink;
};

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionConstructor {
  new(): SpeechRecognitionLike;
}

const quickQuestions = ['Show floor cleaners', 'Which products are in stock?', 'How do returns work?'];

export function ProductAssistant() {
  const { products, loading } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [messages, setMessages] = useState<Message[]>([{
    id: 0,
    role: 'assistant',
    text: 'Hi! I can help find products and answer questions using the product listings and store information.',
  }]);
  const nextMessageId = useRef(1);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const submitQuestion = (question: string) => {
    const text = question.trim();
    if (!text) return;

    const reply = answerProductQuestion(text, products, loading);

    setMessages((current) => [
      ...current,
      { id: nextMessageId.current++, role: 'customer', text },
      { id: nextMessageId.current++, role: 'assistant', ...reply },
    ]);
    setInput('');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuestion(input);
  };

  const startVoiceSearch = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Voice input isn’t supported by this browser. You can type your question instead.');
      return;
    }

    setVoiceError('');
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[event.resultIndex]?.[0].transcript.trim();
      if (transcript) {
        setInput(transcript);
        submitQuestion(transcript);
      }
    };
    recognition.onerror = (event) => {
      setVoiceError(event.error === 'not-allowed'
        ? 'Microphone access was denied. Allow microphone access or type your question.'
        : 'Voice input couldn’t be completed. Please try again or type your question.');
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;

    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setVoiceError('Voice input couldn’t be started. Please try again or type your question.');
    }
  };

  const closeAssistant = () => {
    recognitionRef.current?.stop();
    setListening(false);
    setOpen(false);
  };

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="product-assistant-title"
          className="fixed bottom-36 right-4 z-50 flex h-[min(34rem,70dvh)] max-h-[calc(100dvh-9rem)] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:right-6"
        >
          <header className="flex items-center justify-between bg-[#247c75] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles size={19} aria-hidden="true" />
              <div>
                <h2 id="product-assistant-title" className="text-sm font-bold">ShinePro Assistant</h2>
                <p className="text-xs text-white/80">Product catalog & store help</p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeAssistant}
              aria-label="Close assistant"
              className="rounded p-1 transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#f7fafa] p-3" aria-live="polite">
            {messages.map((message) => (
              <div key={message.id} className={message.role === 'customer' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={`max-w-[90%] rounded-xl px-3 py-2 text-sm leading-5 ${
                  message.role === 'customer'
                    ? 'bg-[#247c75] text-white'
                    : 'border border-slate-200 bg-white text-gray-800'
                }`}>
                  <p className="whitespace-pre-wrap">{message.text}</p>
                  {message.products && message.products.length > 0 && (
                    <ul className="mt-2 space-y-2">
                      {message.products.slice(0, 5).map((product) => (
                        <li key={product.id}>
                          <Link
                            to={`/product/${encodeURIComponent(product.id)}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-gray-800 transition-colors hover:border-[#75d8d0] hover:bg-[#effbfa]"
                          >
                            {product.images[0] ? (
                              <img src={product.images[0]} alt="" className="h-12 w-12 shrink-0 rounded bg-white object-contain" />
                            ) : (
                              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-slate-100 text-gray-500">
                                <Package size={20} aria-hidden="true" />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block line-clamp-2 text-xs font-semibold">{product.name}</span>
                              <span className="mt-1 block text-xs text-gray-600">{formatINR(product.price)}</span>
                            </span>
                            <ArrowUpRight size={16} className="shrink-0 text-[#247c75]" aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                  {message.link && (
                    <Link
                      to={message.link.href}
                      onClick={() => setOpen(false)}
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#195f5a] underline underline-offset-2"
                    >
                      {message.link.label}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {quickQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => submitQuestion(question)}
                    className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-gray-700 transition-colors hover:border-[#75d8d0] hover:text-[#195f5a]"
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
            {loading && products.length === 0 && (
              <p className="flex items-center gap-2 text-xs text-gray-500">
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                Loading product catalog…
              </p>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3">
            {voiceError && <p role="status" className="mb-2 text-xs text-amber-800">{voiceError}</p>}
            {listening && <p role="status" className="mb-2 text-xs text-[#195f5a]">Listening… speak now.</p>}
            <div className="flex items-center gap-2">
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about a product…"
                aria-label="Ask the product assistant"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[#247c75] focus:ring-2 focus:ring-[#247c75]/20"
              />
              <button
                type="button"
                onClick={startVoiceSearch}
                aria-label={listening ? 'Stop voice input' : 'Search by voice'}
                title={listening ? 'Stop voice input' : 'Search by voice'}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75] ${
                  listening
                    ? 'border-red-300 bg-red-50 text-red-700'
                    : 'border-slate-300 bg-white text-gray-700 hover:bg-slate-50'
                }`}
              >
                <Mic size={18} aria-hidden="true" />
              </button>
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send question"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#247c75] text-white transition-colors hover:bg-[#195f5a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send size={17} aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-[10px] leading-4 text-gray-500">
              Answers use current listings. Voice input uses your browser’s speech service.
            </p>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-label={open ? 'Close product assistant' : 'Open product assistant'}
        aria-expanded={open}
        className="fixed bottom-20 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#247c75] text-white shadow-lg transition-colors hover:bg-[#195f5a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75] sm:right-7"
      >
        {open ? <X size={21} aria-hidden="true" /> : <MessageCircle size={21} aria-hidden="true" />}
      </button>
    </>
  );
}

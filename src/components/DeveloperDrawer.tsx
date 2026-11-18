import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Users, X } from 'lucide-react';
import developerPhoto from '@/Ayush Kumar Sain.png';

export function DeveloperDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const triggerElement = triggerRef.current;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        return;
      }

      if (event.key !== 'Tab') return;

      const focusableElements = drawerRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const firstElement = focusableElements?.[0];
      const lastElement = focusableElements?.[focusableElements.length - 1];

      if (!firstElement || !lastElement) {
        event.preventDefault();
      } else if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      triggerElement?.focus();
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Meet the developers"
        aria-expanded={isOpen}
        aria-controls="developer-drawer"
        onClick={() => setIsOpen(true)}
        className="fixed right-0 top-1/2 z-50 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-xl bg-[#247c75] px-3 py-4 text-xs font-bold tracking-wider text-white shadow-lg transition-colors hover:bg-[#195f5a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75]"
      >
        <Users size={18} aria-hidden="true" />
        <span className="hidden rotate-180 [writing-mode:vertical-rl] sm:block">MEET THE DEVELOPERS</span>
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close developers drawer"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-[80] cursor-default bg-slate-950/45 backdrop-blur-[1px]"
          />
          <aside
            id="developer-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="developer-drawer-title"
            className="fixed inset-y-0 right-0 z-[81] flex w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <h2 id="developer-drawer-title" className="text-sm font-bold tracking-wide text-[#195f5a]">
                MEET THE DEVELOPERS
              </h2>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close developers drawer"
                onClick={() => setIsOpen(false)}
                className="rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-gradient-to-b from-[#edf7f6] to-white px-6 py-10 text-center">
              <img
                src={developerPhoto}
                alt="Ayush Kumar Sain"
                className="mb-6 h-52 w-52 rounded-3xl border-4 border-white object-cover shadow-xl"
                />
                
              <h3 className="text-2xl font-bold text-slate-900">Ayush Kumar Sain</h3>
              <p className="mt-3 max-w-xs text-base leading-7 text-slate-600">
               Developer of NewShineLinePro. <br/>Founder & CEO @ Nexora,  Ex-SDE, <br /> ML - Engineer, Automation Expert.
              </p>
              <a
                href={`https://wa.me/918126142095?text=${encodeURIComponent('Hi Ayush, I would like to get in touch.')}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Contact Ayush Kumar Sain on WhatsApp"
                className="mt-7 inline-flex items-center gap-2 rounded-lg bg-[#247c75] px-5 py-3 font-semibold text-white shadow-md transition-colors hover:bg-[#195f5a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#247c75]"
              >
                <MessageCircle size={18} aria-hidden="true" />
                Contact on WhatsApp
              </a>
            </div>
          </aside>
        </>
      )}
    </>
  );
}

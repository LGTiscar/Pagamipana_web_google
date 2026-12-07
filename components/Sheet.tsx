import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let idSeq = 0;

interface Props {
  /** Cerrar (X, Escape o tocar el fondo, si se puede). */
  onClose: () => void;
  /**
   * Si es false, ni el fondo ni Escape cierran la hoja: hay trabajo sin guardar
   * o una operación en curso. La X explícita de cada hoja sigue cerrando.
   */
  dismissible?: boolean;
  /** Nombre accesible si la hoja no tiene un <h2> visible. */
  ariaLabel?: string;
  /** Clases del panel (ancho, padding, alto máximo…). */
  className?: string;
  /** Posición/alto del fondo (p. ej. ajustarlo al visualViewport cuando sale el teclado). */
  backdropStyle?: React.CSSProperties;
  children: React.ReactNode;
}

// Hoja inferior (móvil) / diálogo centrado (≥ sm) accesible y reutilizable:
// role="dialog" + aria-modal, nombre desde su <h2>, foco atrapado dentro,
// Escape para cerrar y foco devuelto al elemento que la abrió.
export const Sheet: React.FC<Props> = ({ onClose, dismissible = true, ariaLabel, className = '', backdropStyle, children }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);
  onCloseRef.current = onClose;
  dismissibleRef.current = dismissible;

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const opener = document.activeElement as HTMLElement | null;

    // Nombre accesible: el primer <h2> de la hoja.
    if (!ariaLabel) {
      const title = panel.querySelector('h2');
      if (title) {
        if (!title.id) title.id = `sheet-title-${++idSeq}`;
        panel.setAttribute('aria-labelledby', title.id);
      }
    }

    // Respeta un autoFocus de dentro; si no, enfoca el panel (no abre el teclado en móvil).
    if (!panel.contains(document.activeElement)) panel.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dismissibleRef.current) { e.stopPropagation(); onCloseRef.current(); }
        return;
      }
      if (e.key !== 'Tab') return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.offsetParent !== null);
      if (items.length === 0) { e.preventDefault(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [ariaLabel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/60 backdrop-blur-sm"
      style={backdropStyle}
      onClick={() => { if (dismissible) onClose(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        tabIndex={-1}
        className={`w-full sm:max-w-sm bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl shadow-2xl animate-fade-in outline-none overscroll-contain ${className}`}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

interface ConfirmProps {
  title: React.ReactNode;
  body?: React.ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  busy?: boolean;
  tone?: 'danger' | 'primary';
  error?: string | null;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// Diálogo de confirmación (borrar, salir, descartar…). Mientras `busy`, no se cierra.
export const ConfirmDialog: React.FC<ConfirmProps> = ({
  title, body, confirmLabel, busyLabel, busy = false, tone = 'danger', error, cancelLabel = 'Cancelar', onConfirm, onCancel,
}) => (
  <Sheet onClose={onCancel} dismissible={!busy} className="p-6">
    <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{title}</h2>
    {body && <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-2">{body}</p>}
    {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-3">{error}</p>}
    <div className="flex gap-3 mt-5">
      <button onClick={onCancel} disabled={busy} className="flex-1 rounded-full py-3 font-bold border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 disabled:opacity-50">{cancelLabel}</button>
      <button
        onClick={onConfirm}
        disabled={busy}
        className={`flex-1 rounded-full py-3 font-bold text-white disabled:opacity-50 ${tone === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
      >
        {busy && busyLabel ? busyLabel : confirmLabel}
      </button>
    </div>
  </Sheet>
);

// Botón X de cierre con área táctil de 44×44 (el icono sigue siendo pequeño).
export const SheetClose: React.FC<{ onClick: () => void; label?: string }> = ({ onClick, label = 'Cerrar' }) => (
  <button
    onClick={onClick}
    aria-label={label}
    className="w-11 h-11 -mr-3 -my-2 flex items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
  >
    <X size={20} aria-hidden="true" />
  </button>
);

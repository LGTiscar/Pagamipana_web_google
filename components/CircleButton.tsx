import React from 'react';

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Nombre accesible obligatorio: estos botones solo llevan icono o inicial. */
  label: string;
  /** Aspecto del círculo visible. */
  tone?: 'neutral' | 'brand';
}

// Botón circular de cabecera: se ve de 36 px pero el área táctil es de 44×44
// (el margen negativo mantiene el hueco que ocupaba antes).
export const CircleButton: React.FC<Props> = ({ label, tone = 'neutral', className = '', children, ...rest }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`group w-11 h-11 -m-1 shrink-0 flex items-center justify-center rounded-full ${className}`}
    {...rest}
  >
    <span
      className={`w-9 h-9 rounded-full flex items-center justify-center group-active:scale-95 transition-transform ${
        tone === 'brand'
          ? 'bg-blue-600 text-white font-bold group-hover:bg-blue-700'
          : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white'
      }`}
    >
      {children}
    </span>
  </button>
);

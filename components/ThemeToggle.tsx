import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme, ThemePref } from '../hooks/useTheme';
import { CircleButton } from './CircleButton';

// Botón que cicla Sistema → Claro → Oscuro.
export const ThemeToggle: React.FC<{ className?: string }> = ({ className }) => {
  const { pref, setTheme } = useTheme();
  const next: Record<ThemePref, ThemePref> = { system: 'light', light: 'dark', dark: 'system' };
  const Icon = pref === 'dark' ? Moon : pref === 'light' ? Sun : Monitor;
  const label = pref === 'dark' ? 'Oscuro' : pref === 'light' ? 'Claro' : 'Sistema';

  return (
    <CircleButton onClick={() => setTheme(next[pref])} label={`Tema: ${label}. Cambiar.`} className={className}>
      <Icon size={16} aria-hidden="true" />
    </CircleButton>
  );
};

import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Share2, UserPlus, Trash2 } from 'lucide-react';
import { Project, Participant, AVATAR_COLORS } from '../types';
import { addParticipant, removeParticipant } from '../services/projects';

const initials = (n: string) => n.trim().charAt(0).toUpperCase() || '?';

interface Props {
  project: Project;
  participants: Participant[];
  onAdded: (p: Participant) => void;
  // Solo el creador: permite eliminar participantes (nunca a sí mismo).
  canRemove?: boolean;
  onRemoved?: (id: string) => void;
}

// Panel de invitación reutilizable (mockup 03): QR + enlace + participantes.
export const InvitePanel: React.FC<Props> = ({ project, participants, onAdded, canRemove, onRemoved }) => {
  const inviteLink = `${window.location.origin}/?join=${project.id}`;
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(inviteLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: project.name, text: '¡Únete a nuestro proyecto en PagaMiPana!', url: inviteLink });
      } catch { /* cancelado */ }
    } else {
      copy();
    }
  };

  const add = async () => {
    if (!newName.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const color = AVATAR_COLORS[participants.length % AVATAR_COLORS.length];
      const p = await addParticipant(project.id, newName.trim(), color);
      onAdded(p);
      setNewName('');
    } catch (e: any) {
      setError(e.message ?? 'No se pudo añadir.');
    } finally {
      setAdding(false);
    }
  };

  const remove = async (id: string) => {
    setRemoving(true);
    setError(null);
    try {
      await removeParticipant(project.id, id);
      onRemoved?.(id);
      setConfirmRemove(null);
    } catch (e: any) {
      setError(e.message ?? 'No se pudo eliminar.');
      setConfirmRemove(null);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      {/* Invitar por enlace / QR */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 text-center">
        <div className="inline-flex p-2 bg-white rounded-xl border border-zinc-200 dark:border-zinc-700">
          <QRCodeSVG value={inviteLink} size={124} bgColor="#ffffff" fgColor="#10131A" role="img" aria-label="Código QR para unirse al proyecto" />
        </div>
        <div className="flex items-center gap-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2.5 mt-4">
          <span className="flex-1 text-xs text-zinc-500 dark:text-zinc-400 font-medium truncate text-left">{inviteLink}</span>
          <button onClick={copy} aria-live="polite" className="text-blue-600 dark:text-blue-400 font-bold text-xs flex items-center gap-1 shrink-0 py-3 -my-3 px-2 -mx-2">
            {copied ? <><Check size={13} aria-hidden="true" /> Copiado</> : <><Copy size={13} aria-hidden="true" /> Copiar enlace</>}
          </button>
        </div>
        <button onClick={share} className="w-full mt-3 flex items-center justify-center gap-2 bg-blue-600 text-white rounded-xl py-3 font-bold hover:bg-blue-700 active:scale-[0.98] transition-all">
          <Share2 size={17} aria-hidden="true" /> Compartir enlace
        </button>
      </div>

      {/* Participantes */}
      <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mt-6 mb-2">En el proyecto</h2>
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl divide-y divide-zinc-100 dark:divide-zinc-800">
        {participants.map(p => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
            <span aria-hidden="true" className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold ${p.color ?? 'bg-zinc-200 text-zinc-700'}`}>{initials(p.display_name)}</span>
            <span className="flex-1 font-semibold text-zinc-900 dark:text-zinc-50 text-sm">{p.display_name}</span>
            {confirmRemove === p.id ? (
              <span className="flex items-center gap-3 text-sm font-bold">
                <button onClick={() => remove(p.id)} disabled={removing} className="py-3 -my-3 text-red-600 dark:text-red-400 disabled:opacity-50">{removing ? '…' : 'Eliminar'}</button>
                <button onClick={() => setConfirmRemove(null)} disabled={removing} className="py-3 -my-3 text-zinc-600 dark:text-zinc-400">Cancelar</button>
              </span>
            ) : (
              <>
                {!p.profile_id && <span className="text-[10px] font-bold text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full">sin cuenta</span>}
                {canRemove && p.profile_id !== project.created_by && (
                  <button
                    onClick={() => { setError(null); setConfirmRemove(p.id); }}
                    className="w-11 h-11 -my-3 -mr-3 flex items-center justify-center text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
                    aria-label={`Eliminar a ${p.display_name}`}
                  ><Trash2 size={15} aria-hidden="true" /></button>
                )}
              </>
            )}
          </div>
        ))}
        <div className="flex items-center gap-2 px-4 py-2.5">
          <span aria-hidden="true" className="w-7 h-7 rounded-full border border-dashed border-blue-400 flex items-center justify-center text-blue-500"><UserPlus size={14} /></span>
          <input
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && add()}
            placeholder="Añadir a alguien sin la app"
            aria-label="Nombre de la persona a añadir"
            autoComplete="off"
            className="flex-1 bg-transparent outline-none text-zinc-900 dark:text-zinc-50 font-medium text-sm placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
          />
          {newName.trim() && <button onClick={add} disabled={adding} className="text-blue-600 dark:text-blue-400 font-bold text-sm disabled:opacity-50 py-3 -my-3 px-2 -mx-2">{adding ? 'Añadiendo…' : 'Añadir'}</button>}
        </div>
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2 leading-relaxed">Quien abra el enlace se une solo. Los que añadas a mano se reparten sus gastos aunque no tengan la app.</p>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-2">{error}</p>}
    </>
  );
};

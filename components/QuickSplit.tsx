import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, Camera, Loader2, Plus, X, RotateCcw, Share2, Image as ImageIcon } from 'lucide-react';
import { AVATAR_COLORS } from '../types';
import { processImageFile } from '../services/imageProcessor';
import { ocrReceipt } from '../services/ocr';
import { formatMoney } from '../services/format';
import { SplitLine, linesFromReceipt, linesTotal, unassignedUnits, allAssigned, totalsByParticipant, lineShareFor, unitsLabel } from '../services/itemSplit';
import { ItemAssigner } from './ItemAssigner';
import { CircleButton } from './CircleButton';
import { ConfirmDialog } from './Sheet';

interface Person { id: string; name: string; color: string; }

const initials = (n: string) => n.trim().charAt(0).toUpperCase() || '?';
const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${performance.now()}`);

// Definido a nivel de módulo (no dentro de QuickSplit) para que NO se remonte en
// cada render; si no, el estado interno de los hijos (ItemAssigner) se reiniciaría.
const QuickShell: React.FC<{ title: string; onBack: () => void; footer?: React.ReactNode; children: React.ReactNode }> = ({ title, onBack, footer, children }) => (
  <div className="h-[100dvh] w-full flex justify-center bg-zinc-100 dark:bg-black">
    <div className="w-full max-w-md h-full flex flex-col bg-zinc-50 dark:bg-zinc-950 shadow-sm">
      <header className="px-4 pt-6 pb-3 flex items-center gap-3 shrink-0">
        <CircleButton onClick={onBack} label="Volver"><ChevronLeft size={20} aria-hidden="true" /></CircleButton>
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{title}</h1>
      </header>
      <div className="flex-1 overflow-y-auto px-5 pb-4 no-scrollbar">{children}</div>
      {footer && <div className="p-5 pt-2 border-t border-zinc-100 dark:border-zinc-800 shrink-0">{footer}</div>}
    </div>
  </div>
);

interface Props {
  onExit: () => void;
  /** Nombre del usuario (si hay sesión): entra ya como primera persona del reparto. */
  myName?: string | null;
  /** true si se abrió desde "Mis proyectos" (usuario con sesión) y no desde el login. */
  fromHome?: boolean;
}

// Reparto rápido: escanear un ticket y repartirlo en un solo móvil, sin proyecto.
// Todo en memoria; nada se guarda. Accesible desde el login (sin cuenta) y desde
// "Mis proyectos" (con sesión), para la cena puntual que no merece un proyecto.
export const QuickSplit: React.FC<Props> = ({ onExit, myName, fromHome = false }) => {
  const [step, setStep] = useState<'people' | 'scan' | 'loading' | 'assign' | 'result'>('people');
  const [people, setPeople] = useState<Person[]>(() =>
    myName?.trim() ? [{ id: uid(), name: myName.trim(), color: AVATAR_COLORS[0] }] : [],
  );
  const [name, setName] = useState('');
  const [lines, setLines] = useState<SplitLine[]>([]);
  const [payer, setPayer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRetake, setConfirmRetake] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const addPerson = () => {
    if (!name.trim()) return;
    setPeople(prev => [...prev, { id: uid(), name: name.trim(), color: AVATAR_COLORS[prev.length % AVATAR_COLORS.length] }]);
    setName('');
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setStep('loading');
    try {
      const base64 = await processImageFile(file);
      const items = await ocrReceipt(base64);
      setLines(linesFromReceipt(items));
      setStep('assign');
    } catch (err: any) {
      setError(err.message ?? 'No se pudo leer el ticket.');
      setStep('scan');
    } finally {
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
    }
  };

  const unassigned = unassignedUnits(lines);
  const done = allAssigned(lines);
  const total = useMemo(() => linesTotal(lines), [lines]);
  const totals = useMemo(() => totalsByParticipant(lines), [lines]);

  const payerName = people.find(p => p.id === payer)?.name ?? '';
  const debts = people.filter(p => p.id !== payer && (totals[p.id] || 0) > 0.005);

  const share = async () => {
    const itemsFor = (pid: string) => lines
      .map(l => ({ l, amt: lineShareFor(l, pid) }))
      .filter(x => x.amt > 0.005);

    let text = `🧾 PagaMiPana · Reparto rápido\nTotal: ${formatMoney(total)} · Pagó ${payerName}\n`;

    text += `\n📋 Qué consumió cada uno`;
    people.forEach(p => {
      text += `\n${p.name}${p.id === payer ? ' (pagó)' : ''} — ${formatMoney(totals[p.id] || 0)}`;
      const its = itemsFor(p.id);
      if (its.length === 0) text += `\n  · (nada)`;
      else its.forEach(({ l, amt }) => { text += `\n  · ${unitsLabel(l, p.id)}${l.description || 'Producto'}: ${formatMoney(amt)}`; });
    });

    text += debts.length
      ? `\n\n💸 A pagar a ${payerName}` + debts.map(p => `\n  · ${p.name}: ${formatMoney(totals[p.id])}`).join('')
      : `\n\n✅ Nadie debe nada`;

    if (navigator.share) {
      try { await navigator.share({ title: 'PagaMiPana', text }); } catch { /* cancelado */ }
    } else {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const goResult = () => { if (!payer) setPayer(people[0]?.id ?? ''); setStep('result'); };

  const btn = 'w-full bg-blue-600 text-white rounded-full py-3.5 font-bold hover:bg-blue-700 disabled:opacity-50 active:scale-[0.98] transition-all';

  if (step === 'people') {
    return (
      <QuickShell title="Reparto rápido" onBack={onExit}
        footer={<button onClick={() => setStep('scan')} disabled={people.length < 2} className={btn}>Continuar</button>}>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
          {fromHome
            ? '¿Quién sois? Añade al menos 2 personas. Este reparto es de usar y tirar: no se guarda en ningún proyecto.'
            : '¿Quién sois? Añade al menos 2 personas. No hace falta cuenta.'}
        </p>
        <div className="flex items-center gap-2 border border-zinc-200 dark:border-zinc-700 rounded-2xl px-3 bg-white dark:bg-zinc-900 mb-4 focus-within:ring-2 focus-within:ring-blue-500">
          <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addPerson()} placeholder="Nombre" aria-label="Nombre de la persona" autoComplete="off" className="flex-1 py-3 bg-transparent outline-none font-medium text-zinc-900 dark:text-zinc-50" autoFocus />
          <button onClick={addPerson} disabled={!name.trim()} aria-label="Añadir persona" className="group w-11 h-11 -mr-2 flex items-center justify-center disabled:opacity-40">
            <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center"><Plus size={18} aria-hidden="true" /></span>
          </button>
        </div>
        <div className="space-y-2">
          {people.map(p => (
            <div key={p.id} className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-2.5">
              <span aria-hidden="true" className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${p.color}`}>{initials(p.name)}</span>
              <span className="flex-1 font-semibold text-zinc-900 dark:text-zinc-50">{p.name}</span>
              <button onClick={() => setPeople(prev => prev.filter(x => x.id !== p.id))} aria-label={`Quitar a ${p.name}`} className="w-11 h-11 -my-2 -mr-3 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-red-600"><X size={16} aria-hidden="true" /></button>
            </div>
          ))}
        </div>
      </QuickShell>
    );
  }

  if (step === 'scan' || step === 'loading') {
    return (
      <QuickShell title="Escanear ticket" onBack={() => setStep('people')}>
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
        <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
        {step === 'loading' ? (
          <div role="status" className="py-16 flex flex-col items-center text-center">
            <Loader2 className="animate-spin text-blue-600" size={34} aria-hidden="true" />
            <p className="font-semibold text-zinc-900 dark:text-zinc-50 mt-4">Leyendo el ticket…</p>
          </div>
        ) : (
          <div className="text-center pt-2">
            <div className="rounded-2xl border-2 border-dashed border-zinc-200 dark:border-zinc-700 py-10 px-4">
              <Camera className="mx-auto text-zinc-400 dark:text-zinc-500" size={36} aria-hidden="true" />
              <p className="font-bold text-zinc-900 dark:text-zinc-50 mt-3">Foto del ticket</p>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Sacamos los productos automáticamente.</p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center mt-5">
                <button onClick={() => cameraRef.current?.click()} className="inline-flex items-center justify-center gap-2 bg-blue-600 text-white rounded-full px-5 py-3 font-bold hover:bg-blue-700 active:scale-95 transition-all"><Camera size={18} aria-hidden="true" /> Hacer foto</button>
                <button onClick={() => galleryRef.current?.click()} className="inline-flex items-center justify-center gap-2 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 rounded-full px-5 py-3 font-bold hover:bg-zinc-50 dark:hover:bg-zinc-700 active:scale-95 transition-all"><ImageIcon size={18} aria-hidden="true" /> Elegir de galería</button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-3">{error}</p>}
          </div>
        )}
      </QuickShell>
    );
  }

  if (step === 'assign') {
    return (
      <QuickShell title="Asignad los productos" onBack={() => setStep('scan')}
        footer={
          <div className="flex items-center gap-3">
            <div className="flex-1 text-sm" aria-live="polite">
              {unassigned > 0 ? <span className="text-red-600 dark:text-red-400 font-semibold">{unassigned} sin asignar</span>
                : <span className="text-zinc-500 dark:text-zinc-400">Total <b className="text-zinc-900 dark:text-zinc-50">{formatMoney(total)}</b></span>}
            </div>
            <button onClick={goResult} disabled={!done} className="bg-blue-600 text-white rounded-full px-6 py-3 font-bold disabled:opacity-50 active:scale-[0.98]">Ver resultado</button>
          </div>
        }>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">Toca quién tomó cada cosa</span>
          {/* "Otra foto" borra todo lo asignado: se confirma antes. */}
          <button onClick={() => setConfirmRetake(true)} className="text-[11px] font-bold text-zinc-600 dark:text-zinc-400 flex items-center gap-1 py-3 -my-3 pl-3"><RotateCcw size={12} aria-hidden="true" /> Otra foto</button>
        </div>
        <ItemAssigner people={people} lines={lines} setLines={setLines} currency="EUR" />
        {confirmRetake && (
          <ConfirmDialog
            title="¿Escanear otra foto?"
            body="Se perderán los productos y lo que habéis asignado de este ticket."
            confirmLabel="Descartar y repetir"
            onConfirm={() => { setConfirmRetake(false); setLines([]); setStep('scan'); }}
            onCancel={() => setConfirmRetake(false)}
          />
        )}
      </QuickShell>
    );
  }

  // result
  return (
    <QuickShell title="Resultado" onBack={() => setStep('assign')}
      footer={
        <div className="space-y-2">
          <button onClick={share} aria-live="polite" className={`${btn} flex items-center justify-center gap-2`}><Share2 size={18} aria-hidden="true" /> {copied ? 'Copiado' : 'Compartir'}</button>
          {/* Este reparto no se guarda en ningún sitio: el botón no debe prometer "Guardar". */}
          <button onClick={onExit} className="w-full text-zinc-600 dark:text-zinc-400 font-semibold py-3 text-sm">
            {fromHome ? 'Listo, volver a mis proyectos' : 'Salir sin guardar'}
          </button>
          {!fromHome && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 text-center">Para llevar las cuentas del grupo, crea una cuenta al salir.</p>
          )}
        </div>
      }>
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 mb-5">
        <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">Total del ticket</div>
        <div className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50 mt-1 tabular-nums">{formatMoney(total)}</div>
        <div id="qs-payer" className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mt-4 mb-2">Pagó</div>
        <div role="group" aria-labelledby="qs-payer" className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {people.map(p => (
            <button key={p.id} onClick={() => setPayer(p.id)} aria-pressed={payer === p.id} className={`flex items-center gap-2 px-3 py-2.5 rounded-full border whitespace-nowrap text-sm font-semibold ${payer === p.id ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'}`}>
              <span aria-hidden="true" className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${p.color}`}>{initials(p.name)}</span>{p.name}
            </button>
          ))}
        </div>
      </div>

      <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">Resumen por persona</h2>
      <div className="space-y-2 mb-5">
        {people.map(p => {
          const items = lines
            .map(l => ({ l, share: lineShareFor(l, p.id) }))
            .filter(x => x.share > 0.005);
          const tot = totals[p.id] || 0;
          const isPayer = p.id === payer;
          return (
            <div key={p.id} className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${p.color}`}>{initials(p.name)}</span>
                <span className="flex-1 font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                  {p.name}
                  {isPayer && <span className="text-[9px] font-extrabold uppercase tracking-wide bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 px-1.5 py-0.5 rounded">Pagó</span>}
                </span>
                <span className="font-extrabold text-zinc-900 dark:text-zinc-50 tabular-nums">{formatMoney(tot)}</span>
              </div>
              {items.length === 0 ? (
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-2 pl-11">No consumió nada</div>
              ) : (
                <div className="mt-2.5 pl-11 space-y-1">
                  {items.map(({ l, share }) => (
                    <div key={l.id} className="flex items-center justify-between text-[13px]">
                      <span className="text-zinc-600 dark:text-zinc-300 min-w-0 truncate">
                        <span className="text-zinc-500 dark:text-zinc-400 font-semibold">{unitsLabel(l, p.id)}</span>
                        {l.description || 'Producto'}
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0 ml-2">{formatMoney(share)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide mb-2">Quién debe a {payerName}</h2>
      {debts.length === 0 ? (
        <div className="text-sm text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-5 text-center">Nadie debe nada 🎉</div>
      ) : (
        <div className="space-y-2">
          {debts.map(p => (
            <div key={p.id} className="flex items-center gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-4 py-3">
              <span aria-hidden="true" className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${p.color}`}>{initials(p.name)}</span>
              <span className="flex-1 font-semibold text-zinc-900 dark:text-zinc-50">{p.name}</span>
              <span className="font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">{formatMoney(totals[p.id])}</span>
            </div>
          ))}
        </div>
      )}
    </QuickShell>
  );
};

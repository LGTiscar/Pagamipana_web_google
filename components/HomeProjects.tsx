import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Loader2, LogOut, MoreVertical, Trash2, Archive, ChevronDown, ChevronRight, DoorOpen, Pencil, ScanLine } from 'lucide-react';
import { Project, ProjectOverview, projectEmoji } from '../types';
import { listProjectsOverview, deleteProject, archiveProject, leaveProject } from '../services/projects';
import { formatMoney } from '../services/format';
import { UseAuth } from '../hooks/useAuth';
import { CreateProjectSheet } from './CreateProjectSheet';
import { LinkAccountSheet } from './LinkAccountSheet';
import { ThemeToggle } from './ThemeToggle';
import { CircleButton } from './CircleButton';
import { Sheet, ConfirmDialog } from './Sheet';

interface Props {
  auth: UseAuth;
  onOpenProject: (project: Project, isNew?: boolean) => void;
  /** Reparto puntual: escanear un ticket y repartirlo sin crear proyecto. */
  onQuickSplit: () => void;
}

const initials = (n: string) => n.trim().charAt(0).toUpperCase() || '?';

const toProject = (o: ProjectOverview): Project => ({
  id: o.id, name: o.name, type: o.type, currency: o.currency,
  created_at: o.created_at, created_by: o.created_by, archived_at: o.archived_at,
});

export const HomeProjects: React.FC<Props> = ({ auth, onOpenProject, onQuickSplit }) => {
  const [projects, setProjects] = useState<ProjectOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Errores de acciones (archivar…): aviso sobre la lista, sin sustituirla.
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectOverview | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState<ProjectOverview | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [showEditName, setShowEditName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProjects(await listProjectsOverview(true)); // incluye archivados; separamos en la UI
    } catch (e: any) {
      setError(e.message ?? 'No se pudieron cargar los proyectos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, auth.user?.id]);

  const doDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProject(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (e: any) {
      setDeleteError(e.message ?? 'No se pudo eliminar el proyecto.');
    } finally {
      setDeleting(false);
    }
  };

  const doArchive = async (o: ProjectOverview, archived: boolean) => {
    setMenuFor(null);
    try { await archiveProject(o.id, archived); await load(); }
    catch (e: any) { setActionError(e.message ?? 'No se pudo archivar.'); }
  };

  const openEditName = () => {
    setShowMenu(false);
    setNameDraft(auth.displayName ?? '');
    setNameError(null);
    setShowEditName(true);
  };

  const doSaveName = async () => {
    if (!nameDraft.trim()) return;
    setSavingName(true);
    setNameError(null);
    const { error } = await auth.saveName(nameDraft.trim());
    setSavingName(false);
    if (error) { setNameError(error.message ?? 'No se pudo guardar el nombre.'); return; }
    setShowEditName(false);
    load(); // refresca avatares/nombres en las tarjetas
  };

  const doLeave = async () => {
    if (!leaveTarget) return;
    setLeaving(true);
    setLeaveError(null);
    try {
      await leaveProject(leaveTarget.id);
      setLeaveTarget(null);
      await load();
    } catch (e: any) {
      setLeaveError(e.message ?? 'No se pudo salir del proyecto.');
    } finally {
      setLeaving(false);
    }
  };

  const active = projects.filter(p => !p.archived_at);
  const archived = projects.filter(p => p.archived_at);
  const isEmpty = active.length === 0 && archived.length === 0;

  const renderCard = (o: ProjectOverview, isArchived: boolean) => {
    const pos = o.my_net > 0.005;
    const neg = o.my_net < -0.005;
    return (
      <div
        key={o.id}
        className={`relative bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors ${isArchived ? 'opacity-70' : ''}`}
      >
        {/* Botón que cubre la tarjeta: se abre con clic, Enter o Espacio (antes era un div sin teclado). */}
        <button
          type="button"
          onClick={() => onOpenProject(toProject(o))}
          aria-label={`Abrir ${o.name}`}
          className="absolute inset-0 rounded-2xl"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div aria-hidden="true" className="w-11 h-11 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-100 dark:border-zinc-700 flex items-center justify-center text-xl shrink-0">{projectEmoji(o.type)}</div>
            <div className="min-w-0">
              <div className="font-bold text-zinc-900 dark:text-zinc-50 truncate">{o.name}</div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">{o.member_count} {o.member_count === 1 ? 'persona' : 'personas'}</div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <div className="text-right">
              <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">{pos ? 'Te deben' : neg ? 'Le debes' : 'En paz'}</div>
              <div className={`text-base font-extrabold tabular-nums ${pos ? 'text-blue-700 dark:text-blue-400' : neg ? 'text-red-600 dark:text-red-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                {Math.abs(o.my_net) < 0.005 ? '✓' : `${pos ? '+' : ''}${formatMoney(o.my_net, o.currency)}`}
              </div>
            </div>
            <button
              onClick={e => { e.stopPropagation(); setMenuFor(menuFor === o.id ? null : o.id); }}
              className="relative z-10 w-11 h-11 -mr-3 -my-1 rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label={`Opciones de ${o.name}`}
              aria-haspopup="menu"
              aria-expanded={menuFor === o.id}
            ><MoreVertical size={18} aria-hidden="true" /></button>
          </div>
        </div>
        {o.avatars.length > 0 && (
          <div className="flex -space-x-2 mt-3" aria-hidden="true">
            {o.avatars.slice(0, 5).map((a, i) => (
              <span key={i} className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold ring-2 ring-white dark:ring-zinc-900 ${a.color ?? 'bg-zinc-200 text-zinc-700'}`}>{initials(a.name)}</span>
            ))}
          </div>
        )}
        {menuFor === o.id && (
          <>
            <div className="fixed inset-0 z-10" onClick={e => { e.stopPropagation(); setMenuFor(null); }} />
            <div role="menu" className="absolute right-3 top-14 w-52 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl z-20 overflow-hidden" onClick={e => e.stopPropagation()}>
              <button role="menuitem" onClick={() => doArchive(o, !isArchived)} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800">
                <Archive size={16} /> {isArchived ? 'Desarchivar' : 'Archivar'}
              </button>
              {o.created_by === auth.user?.id ? (
                <button role="menuitem" onClick={() => { setMenuFor(null); setDeleteError(null); setDeleteTarget(o); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border-t border-zinc-100 dark:border-zinc-800">
                  <Trash2 size={16} /> Eliminar proyecto
                </button>
              ) : (
                <button role="menuitem" onClick={() => { setMenuFor(null); setLeaveError(null); setLeaveTarget(o); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border-t border-zinc-100 dark:border-zinc-800">
                  <DoorOpen size={16} /> Salir del proyecto
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="h-[100dvh] w-full flex justify-center bg-zinc-100 dark:bg-black">
    <div className="w-full max-w-md h-full flex flex-col bg-zinc-50 dark:bg-zinc-950 relative shadow-sm">
      {/* Header */}
      <header className="px-5 pt-6 pb-2 flex items-center justify-between shrink-0">
        <div className="text-sm text-zinc-500 dark:text-zinc-400 font-medium leading-tight">
          Buenas 👋
          <div className="text-zinc-900 dark:text-zinc-50 font-bold text-base">
            {auth.displayName || (auth.isAnonymous ? 'Invitado' : 'Tú')}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {auth.isAnonymous ? (
            <>
              <button
                onClick={() => setShowLink(true)}
                className="flex items-center gap-2 min-h-[44px] -my-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-bold px-3 rounded-full hover:border-zinc-300"
              >
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-zinc-400" /> Vincular cuenta
              </button>
              <CircleButton onClick={() => setConfirmSignOut(true)} label="Cerrar sesión">
                <LogOut size={15} aria-hidden="true" />
              </CircleButton>
            </>
          ) : (
            <div className="relative">
              <CircleButton
                onClick={() => setShowMenu(v => !v)}
                label="Menú de tu cuenta"
                tone="brand"
                aria-haspopup="menu"
                aria-expanded={showMenu}
              >
                {(auth.displayName ?? '?').charAt(0).toUpperCase()}
              </CircleButton>
              {showMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                  <div role="menu" className="absolute right-0 top-full mt-2 w-60 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl z-20 overflow-hidden">
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800">
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-semibold">Sesión iniciada</div>
                      <div className="text-sm font-bold text-zinc-900 dark:text-zinc-50 truncate">{auth.displayName ?? auth.user?.email ?? 'Cuenta'}</div>
                      {auth.user?.email && <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{auth.user.email}</div>}
                    </div>
                    <button role="menuitem" onClick={openEditName} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 border-b border-zinc-100 dark:border-zinc-800">
                      <Pencil size={16} /> Editar mi nombre
                    </button>
                    <button role="menuitem" onClick={async () => { setShowMenu(false); await auth.signOut(); }} className="w-full flex items-center gap-2 px-4 py-3 text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40">
                      <LogOut size={16} /> Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      <h1 className="px-5 pt-2 pb-4 text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-50 shrink-0">Mis proyectos</h1>

      {/* Reparto puntual: una cena suelta no merece un proyecto. Efímero, no se guarda. */}
      <button
        onClick={onQuickSplit}
        className="mx-5 mb-4 flex items-center gap-3 rounded-2xl border border-blue-100 dark:border-blue-950 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 text-left hover:border-blue-200 dark:hover:border-blue-900 active:scale-[0.99] transition-all shrink-0"
      >
        <span aria-hidden="true" className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0"><ScanLine size={22} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-zinc-900 dark:text-zinc-50">Reparto rápido</span>
          <span className="block text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">Escanea un ticket y repártelo al momento, sin crear proyecto.</span>
        </span>
        <ChevronRight size={18} className="text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
      </button>

      {auth.authError && (
        <div className="mx-5 mb-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300 text-sm font-medium shrink-0">
          {auth.authError}
        </div>
      )}

      {actionError && (
        <div role="alert" className="mx-5 mb-3 flex items-start gap-2 px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm font-medium shrink-0">
          <span className="flex-1">{actionError}</span>
          <button onClick={() => setActionError(null)} className="font-bold underline py-2 -my-2">Cerrar</button>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 pb-32 no-scrollbar">
        {loading ? (
          <div role="status" aria-label="Cargando proyectos" className="flex justify-center pt-16"><Loader2 className="animate-spin text-zinc-400 dark:text-zinc-500" size={28} aria-hidden="true" /></div>
        ) : error ? (
          <div role="alert" className="text-center text-red-600 dark:text-red-400 text-sm pt-10">{error}</div>
        ) : isEmpty ? (
          <div className="text-center pt-16 px-6">
            <div aria-hidden="true" className="text-5xl mb-4">🗂️</div>
            <p className="font-bold text-zinc-900 dark:text-zinc-50 text-lg">Crea tu primer proyecto</p>
            <p className="text-zinc-500 dark:text-zinc-400 text-sm mt-1">Un viaje, el piso, una cena… reúne todos los gastos del grupo en un sitio.</p>
            <button
              onClick={() => setShowCreate(true)}
              className="mt-6 inline-flex items-center gap-2 bg-blue-600 text-white rounded-full px-6 py-3.5 font-bold hover:bg-blue-700 active:scale-95 transition-all shadow-lg shadow-blue-600/30"
            >
              <Plus size={20} aria-hidden="true" /> Crear proyecto
            </button>
          </div>
        ) : (
          <>
            {active.length > 0 ? (
              <div className="space-y-3">{active.map(o => renderCard(o, false))}</div>
            ) : (
              <p className="text-center text-sm text-zinc-500 dark:text-zinc-400 pt-8">No tienes proyectos activos.</p>
            )}

            {archived.length > 0 && (
              <div className="mt-7">
                <button onClick={() => setShowArchived(v => !v)} aria-expanded={showArchived} className="flex items-center gap-1.5 py-3 -my-3 text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wide">
                  {showArchived ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                  <Archive size={13} aria-hidden="true" /> Archivados ({archived.length})
                </button>
                {showArchived && <div className="space-y-3 mt-3">{archived.map(o => renderCard(o, true))}</div>}
              </div>
            )}
          </>
        )}

      </div>

      {/* FAB — salvo en el estado totalmente vacío (ahí el CTA está centrado) */}
      {!isEmpty && (
        <button
          onClick={() => setShowCreate(true)}
          className="absolute right-5 bottom-7 w-14 h-14 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/40 hover:bg-blue-700 active:scale-95 transition-all"
          aria-label="Nuevo proyecto"
        >
          <Plus size={28} aria-hidden="true" />
        </button>
      )}

      {showCreate && (
        <CreateProjectSheet
          defaultName={auth.displayName ?? ''}
          onSaveName={auth.saveName}
          onClose={() => setShowCreate(false)}
          onCreated={p => { setShowCreate(false); onOpenProject(p, true); }}
        />
      )}
      {showLink && <LinkAccountSheet auth={auth} preserveData={active.length > 0} onClose={() => setShowLink(false)} />}

      {deleteTarget && (
        <ConfirmDialog
          title={<>¿Eliminar «{deleteTarget.name}»?</>}
          body="Se borrarán todos sus gastos y participantes. Esta acción no se puede deshacer."
          confirmLabel="Eliminar"
          busyLabel="Eliminando…"
          busy={deleting}
          error={deleteError}
          onConfirm={doDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {showEditName && (
        <Sheet onClose={() => setShowEditName(false)} dismissible={!savingName} className="p-6">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Tu nombre</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">Así te ven tus panas en los proyectos. Se actualiza en todos.</p>
          <input
            value={nameDraft}
            onChange={e => setNameDraft(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && doSaveName()}
            placeholder="Tu nombre"
            aria-label="Tu nombre"
            name="name"
            autoComplete="name"
            autoFocus
            className="w-full mt-4 px-4 py-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-transparent outline-none focus:ring-2 focus:ring-blue-500 font-medium text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
          />
          {nameError && <p role="alert" className="text-sm text-red-600 dark:text-red-400 mt-2">{nameError}</p>}
          <div className="flex gap-3 mt-5">
            <button onClick={() => setShowEditName(false)} disabled={savingName} className="flex-1 rounded-full py-3 font-bold border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 disabled:opacity-50">Cancelar</button>
            <button onClick={doSaveName} disabled={savingName || !nameDraft.trim()} className="flex-1 rounded-full py-3 font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50">{savingName ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </Sheet>
      )}

      {leaveTarget && (
        <ConfirmDialog
          title={<>¿Salir de «{leaveTarget.name}»?</>}
          body="Dejarás de ver este proyecto. Solo puedes salir si no tienes gastos ni saldo pendiente en él."
          confirmLabel="Salir"
          busyLabel="Saliendo…"
          busy={leaving}
          error={leaveError}
          onConfirm={doLeave}
          onCancel={() => setLeaveTarget(null)}
        />
      )}

      {confirmSignOut && (
        <ConfirmDialog
          title="¿Cerrar sesión?"
          body={<>Estás como invitado. Perderás el acceso a los proyectos creados, salvo que <b>vincules una cuenta</b> antes.</>}
          confirmLabel="Cerrar sesión"
          onConfirm={async () => { setConfirmSignOut(false); await auth.signOut(); }}
          onCancel={() => setConfirmSignOut(false)}
        />
      )}
    </div>
    </div>
  );
};

import {
  Bell,
  Check,
  ChevronRight,
  Gift,
  Heart,
  Home,
  Inbox,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  acceptInvitation,
  createParticipantSession,
  signInAdministrator,
  signOutAndClearPrivateState,
  signUpAdministrator,
} from "./services/auth";
import {
  listAnonymousMessages,
  postAnonymousMessage,
  subscribeToAnonymousThread,
} from "./services/anonymous-chat";
import {
  getAnonymousThread,
  getAssignment,
  getFamilyRoster,
  getMyExchangeParticipation,
  getManagedFamilyMembers,
  getRecipientWishlist,
  loadNotifications,
  loadWishlist,
  loadWorkspace,
  markNotificationRead,
  removeManagedFamilyMember,
  subscribeToNotifications,
  type ManagedFamilyMember,
  type WorkspaceData,
} from "./services/dashboard";
import {
  confirmExchangeParticipation,
  createExchange,
  extendRegistrationDeadline,
  setExchangeStatus,
} from "./services/exchange-admin";
import { createFamily, createPrivateInvitation } from "./services/families";
import { requestSecureDraw, saveWishlistItem } from "./services/exchanges";
import { hasSupabaseConfiguration } from "./lib/env";
import { playChristmasNotificationSound } from "./lib/notification-sound";
import { supabase } from "./lib/supabase";
import type {
  AnonymousMessage,
  ExchangeSummary,
  NotificationItem,
  WishlistItem,
} from "./types/domain";
import { messageSchema, wishSchema } from "./validations";
import "./App.css";

type Tab = "inicio" | "regalo" | "deseos" | "mensajes" | "perfil" | "admin";
const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});
const date = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
const exchangeStatusLabel: Record<ExchangeSummary["status"], string> = {
  draft: "Borrador",
  registration_open: "Registro abierto",
  registration_closed: "Registro cerrado",
  scheduled: "Sorteo programado",
  drawing: "Sorteo en curso",
  drawn: "Sorteo realizado",
  completed: "Finalizado",
};

function App() {
  if (!hasSupabaseConfiguration || !supabase) return <ConfigurationRequired />;
  return <AuthenticatedApp />;
}

function ConfigurationRequired() {
  return (
    <main className="app-shell setup-screen">
      <div className="aurora" />
      <Brand />
      <section className="detail-card">
        <span className="detail-icon">
          <Settings2 size={22} />
        </span>
        <p className="eyebrow">CONFIGURACIÓN REQUERIDA</p>
        <h1 className="screen-title">
          Conecta la
          <br />
          <em>magia real.</em>
        </h1>
        <p>
          Agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` a{" "}
          <code>.env.local</code>.
        </p>
      </section>
    </main>
  );
}

function Brand() {
  return (
    <a className="brand" href="/">
      <span className="brand-mark">
        <Gift size={17} />
      </span>
      <span>
        Santa<span>Link</span>
      </span>
    </a>
  );
}
function LoadingScreen() {
  return (
    <main className="app-shell setup-screen">
      <Brand />
      <p className="loading-copy">
        <LoaderCircle size={18} /> Preparando tu experiencia segura…
      </p>
    </main>
  );
}

function AuthenticatedApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    void supabase!.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase!.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (loading) return <LoadingScreen />;
  const invitationToken =
    new URLSearchParams(window.location.search).get("invitation") ??
    window.location.pathname.match(/^\/invitacion\/([^/]+)$/)?.[1];
  // Keep the invitation flow mounted even after anonymous sign-in, until the membership RPC finishes.
  if (invitationToken)
    return <InvitationScreen token={invitationToken} hasSession={!!session} />;
  if (!session) return <LoginScreen />;
  return <Workspace />;
}

function LoginScreen() {
  const [signUp, setSignUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      if (signUp)
        await signUpAdministrator(
          String(form.get("email")),
          String(form.get("password")),
          String(form.get("name")),
        );
      else
        await signInAdministrator(
          String(form.get("email")),
          String(form.get("password")),
        );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No fue posible autenticarte.",
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <main className="app-shell setup-screen">
      <div className="aurora" />
      <Brand />
      <section className="auth-card">
        <p className="eyebrow">
          <LockKeyhole size={14} /> ACCESO ADMINISTRADOR
        </p>
        <h1 className="screen-title">
          Organiza la
          <br />
          <em>tradición.</em>
        </h1>
        <p>
          Los participantes ingresan exclusivamente desde su enlace de
          invitación privado.
        </p>
        <form onSubmit={submit} className="wish-form embedded-form">
          {signUp && (
            <label>
              Nombre
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
          )}
          <label>
            Correo electrónico
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Contraseña
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete={signUp ? "new-password" : "current-password"}
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="gold-button" disabled={pending}>
            {pending
              ? "Procesando…"
              : signUp
                ? "Crear cuenta"
                : "Iniciar sesión"}
          </button>
          <button
            type="button"
            className="text-button"
            onClick={() => setSignUp((value) => !value)}
          >
            {signUp ? "Ya tengo una cuenta" : "Crear cuenta de administrador"}
          </button>
        </form>
      </section>
    </main>
  );
}

function InvitationScreen({
  token,
  hasSession,
}: {
  token: string;
  hasSession: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      if (!hasSession) await createParticipantSession();
      await acceptInvitation(token, {
        displayName: String(form.get("name")),
        phone: String(form.get("phone")),
        notificationConsent: form.get("consent") === "on",
      });
      window.history.replaceState({}, "", "/");
      window.location.replace("/");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "La invitación no pudo validarse.",
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <main className="app-shell setup-screen">
      <div className="aurora" />
      <Brand />
      <section className="auth-card">
        <p className="eyebrow">
          <Sparkles size={14} /> INVITACIÓN PRIVADA
        </p>
        <h1 className="screen-title">
          Te esperaban
          <br />
          <em>en casa.</em>
        </h1>
        <form onSubmit={submit} className="wish-form embedded-form">
          <label>
            Tu nombre
            <input name="name" required maxLength={80} autoComplete="name" />
          </label>
          <label>
            Teléfono para notificaciones
            <input
              name="phone"
              required
              inputMode="tel"
              placeholder="+52 55 1234 5678"
              autoComplete="tel"
            />
          </label>
          <label className="check-label">
            <input name="consent" type="checkbox" required /> Acepto recibir
            notificaciones del intercambio.
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="gold-button" disabled={pending}>
            {pending ? "Validando…" : "Aceptar invitación"}
          </button>
        </form>
      </section>
    </main>
  );
}

function Workspace() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [tab, setTab] = useState<Tab>("inicio");
  const [selectedExchangeId, setSelectedExchangeId] = useState<string | null>(
    null,
  );
  const [selectedFamilyId, setSelectedFamilyId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(
    () => window.localStorage.getItem("santalink:notification-sound") === "on",
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const refresh = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const [workspace, notices] = await Promise.all([
        loadWorkspace(),
        loadNotifications(),
      ]);
      setData(workspace);
      setNotifications(notices);
      setSelectedExchangeId((current) =>
        current &&
        workspace.exchanges.some((exchange) => exchange.id === current)
          ? current
          : (workspace.exchanges[0]?.id ?? null),
      );
      setSelectedFamilyId((current) =>
        current && workspace.families.some((family) => family.id === current)
          ? current
          : (workspace.exchanges[0]?.familyId ??
            workspace.families[0]?.id ??
            null),
      );
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo cargar tu información.",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    if (!data) return;
    const channel = subscribeToNotifications(
      data.profile.id,
      (notification) => {
        setNotifications((items) =>
          items.some((item) => item.id === notification.id)
            ? items
            : [notification, ...items],
        );
        if (soundEnabled) void playChristmasNotificationSound();
      },
    );
    return () => {
      void channel?.unsubscribe();
    };
  }, [data?.profile.id, soundEnabled]);
  if (busy && !data) return <LoadingScreen />;
  if (error && !data) return <ErrorScreen error={error} retry={refresh} />;
  if (!data)
    return (
      <ErrorScreen error="No fue posible iniciar tu sesión." retry={refresh} />
    );
  if (!data.families.length)
    return (
      <Onboarding profileName={data.profile.display_name} onDone={refresh} />
    );
  const selectedExchange =
    data.exchanges.find((exchange) => exchange.id === selectedExchangeId) ??
    null;
  const family = selectedExchange
    ? data.families.find((item) => item.id === selectedExchange.familyId)
    : (data.families.find((item) => item.id === selectedFamilyId) ??
      data.families[0]);
  const isAdmin =
    !!family &&
    data.memberships.find((item) => item.family_id === family.id)?.role ===
      "admin";
  return (
    <main className="app-shell">
      <div className="aurora" />
      <div className="snow" aria-hidden="true">
        ✦ · · ✧ · · ❋ · ✦ · · ✧
      </div>
      <header className="topbar">
        <Brand />
        <div className="top-actions">
          <button
            className="icon-button"
            aria-label="Notificaciones"
            onClick={() => setShowNotifications((value) => !value)}
          >
            <Bell size={20} />
            {notifications.some((item) => !item.readAt) && <i />}
          </button>
          <button
            className="icon-button"
            aria-label="Cerrar sesión"
            onClick={() => void signOutAndClearPrivateState()}
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      {showNotifications && (
        <NotificationTray
          items={notifications}
          soundEnabled={soundEnabled}
          onSoundToggle={() => {
            const next = !soundEnabled;
            setSoundEnabled(next);
            window.localStorage.setItem(
              "santalink:notification-sound",
              next ? "on" : "off",
            );
            if (next) void playChristmasNotificationSound();
          }}
          onRead={async (notification) => {
            await markNotificationRead(notification.id);
            setNotifications((items) =>
              items.map((item) =>
                item.id === notification.id
                  ? { ...item, readAt: new Date().toISOString() }
                  : item,
              ),
            );
            if (
              notification.exchangeId &&
              data.exchanges.some(
                (exchange) => exchange.id === notification.exchangeId,
              )
            ) {
              const exchange = data.exchanges.find(
                (item) => item.id === notification.exchangeId,
              );
              setSelectedExchangeId(notification.exchangeId);
              setSelectedFamilyId(exchange?.familyId ?? null);
              setTab(notification.kind === "message" ? "mensajes" : "regalo");
            }
            setShowNotifications(false);
          }}
          onClose={() => setShowNotifications(false)}
        />
      )}
      <FamilyPicker
        families={data.families}
        exchanges={data.exchanges}
        familyId={family?.id ?? ""}
        exchangeId={selectedExchangeId}
        onChange={(familyId, exchangeId) => {
          setSelectedFamilyId(familyId);
          setSelectedExchangeId(exchangeId);
          setTab("inicio");
        }}
      />
      {error && <p className="form-error app-error">{error}</p>}
      {!selectedExchange ? (
        <EmptyExchange
          isAdmin={isAdmin}
          familyId={family?.id ?? ""}
          onCreated={refresh}
        />
      ) : (
        <ExchangeWorkspace
          tab={tab}
          setTab={setTab}
          exchange={selectedExchange}
          familyName={family?.name ?? ""}
          familyId={family?.id ?? ""}
          profileName={data.profile.display_name}
          isAdmin={isAdmin}
          onRefresh={refresh}
        />
      )}
    </main>
  );
}

function FamilyPicker({
  families,
  exchanges,
  familyId,
  exchangeId,
  onChange,
}: {
  families: WorkspaceData["families"];
  exchanges: ExchangeSummary[];
  familyId: string;
  exchangeId: string | null;
  onChange: (familyId: string, exchangeId: string | null) => void;
}) {
  const familyExchanges = exchanges.filter(
    (item) => item.familyId === familyId,
  );
  return (
    <div className="family-select">
      <label>
        Familia
        <select
          value={familyId}
          onChange={(event) => {
            const next = event.target.value;
            onChange(
              next,
              exchanges.find((item) => item.familyId === next)?.id ?? null,
            );
          }}
        >
          {families.map((item) => (
            <option value={item.id} key={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      {familyExchanges.length > 1 && (
        <label>
          Intercambio
          <select
            value={exchangeId ?? ""}
            onChange={(event) => onChange(familyId, event.target.value)}
          >
            {familyExchanges.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name} — {exchangeStatusLabel[item.status]}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function Onboarding({
  profileName,
  onDone,
}: {
  profileName: string;
  onDone: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    try {
      await createFamily(name);
      await onDone();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo crear la familia.",
      );
    } finally {
      setPending(false);
    }
  };
  return (
    <main className="app-shell setup-screen">
      <Brand />
      <section className="auth-card">
        <p className="eyebrow">
          <Users size={14} /> BIENVENIDA, {profileName.toUpperCase()}
        </p>
        <h1 className="screen-title">
          Crea tu
          <br />
          <em>primera familia.</em>
        </h1>
        <form className="wish-form embedded-form" onSubmit={submit}>
          <label>
            Nombre de la familia
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
              maxLength={100}
            />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="gold-button" disabled={pending}>
            {pending ? "Creando…" : "Crear familia"}
          </button>
        </form>
      </section>
    </main>
  );
}

function EmptyExchange({
  isAdmin,
  familyId,
  onCreated,
}: {
  isAdmin: boolean;
  familyId: string;
  onCreated: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roster, setRoster] = useState<
    { display_name: string; avatar_path: string | null }[]
  >([]);
  useEffect(() => {
    void getFamilyRoster(familyId)
      .then(setRoster)
      .catch(() => setRoster([]));
  }, [familyId]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await createExchange(familyId, {
        name: form.get("name"),
        budgetMin: form.get("minimum"),
        budgetMax: form.get("maximum"),
        timezone: "America/Mexico_City",
        drawAt: form.get("drawAt"),
        deliveryAt: form.get("deliveryAt"),
        registrationDeadline: form.get("deadline"),
      });
      await onCreated();
      setOpen(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo crear el intercambio.",
      );
    }
  };
  return (
    <section className="empty-real">
      <Gift size={28} />
      <h1 className="screen-title">
        Todo listo para
        <br />
        <em>comenzar.</em>
      </h1>
      <p>
        {isAdmin
          ? "Crea el primer intercambio real de esta familia."
          : "Aún no hay intercambios activos para esta familia."}
      </p>
      <section className="detail-card">
        <p className="eyebrow">
          <Users size={14} /> INTEGRANTES
        </p>
        <h2>Tu familia</h2>
        <div className="roster-list">
          {roster.map((member) => (
            <span key={member.display_name}>
              <i>{member.display_name.charAt(0).toUpperCase()}</i>
              {member.display_name}
            </span>
          ))}
        </div>
      </section>
      {isAdmin && (
        <FamilyMembersManager familyId={familyId} familyName="esta familia" />
      )}
      {isAdmin && (
        <>
          <button className="gold-button" onClick={() => setOpen(true)}>
            <Plus size={16} /> Crear intercambio
          </button>
          {open && (
            <form className="wish-form embedded-form" onSubmit={submit}>
              <label>
                Nombre
                <input name="name" required minLength={3} />
              </label>
              <div className="form-row">
                <label>
                  Mínimo
                  <input name="minimum" type="number" min="1" required />
                </label>
                <label>
                  Máximo
                  <input name="maximum" type="number" min="1" required />
                </label>
              </div>
              <label>
                Registro cierra
                <input name="deadline" type="datetime-local" required />
              </label>
              <label>
                Sorteo
                <input name="drawAt" type="datetime-local" required />
              </label>
              <label>
                Entrega
                <input name="deliveryAt" type="datetime-local" required />
              </label>
              {error && <p className="form-error">{error}</p>}
              <button className="gold-button">Guardar intercambio</button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

function ExchangeWorkspace({
  tab,
  setTab,
  exchange,
  familyName,
  familyId,
  profileName,
  isAdmin,
  onRefresh,
}: {
  tab: Tab;
  setTab: (tab: Tab) => void;
  exchange: ExchangeSummary;
  familyName: string;
  familyId: string;
  profileName: string;
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
}) {
  const tabs: { id: Tab; label: string; icon: typeof Home }[] = [
    { id: "inicio", label: "Inicio", icon: Home },
    { id: "regalo", label: "Mi regalo", icon: Gift },
    { id: "deseos", label: "Deseos", icon: Heart },
    { id: "mensajes", label: "Mensajes", icon: MessageCircle },
    { id: "perfil", label: "Perfil", icon: UserRound },
    ...(isAdmin
      ? [{ id: "admin" as Tab, label: "Gestionar", icon: Settings2 }]
      : []),
  ];
  return (
    <>
      <section className="welcome">
        <p className="eyebrow">
          <Sparkles size={14} /> {exchangeStatusLabel[exchange.status]}
        </p>
        <h1>
          {exchange.name}
          <br />
          <em>{familyName}</em>
        </h1>
        <p className="lede">
          {exchange.description || "La distancia no rompe la tradición."}
        </p>
      </section>
      {tab === "inicio" && (
        <HomePanel exchange={exchange} familyId={familyId} />
      )}{" "}
      {tab === "regalo" && <GiftPanel exchange={exchange} />}{" "}
      {tab === "deseos" && <WishlistPanel exchangeId={exchange.id} />}{" "}
      {tab === "mensajes" && <MessagesPanel exchangeId={exchange.id} />}{" "}
      {tab === "perfil" && <ProfilePanel name={profileName} />}{" "}
      {tab === "admin" && isAdmin && (
        <AdminPanel
          exchange={exchange}
          familyName={familyName}
          familyId={familyId}
          onRefresh={onRefresh}
        />
      )}
      <nav className="bottom-nav" aria-label="Navegación principal">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}

function HomePanel({
  exchange,
  familyId,
}: {
  exchange: ExchangeSummary;
  familyId: string;
}) {
  const [roster, setRoster] = useState<
    { display_name: string; avatar_path: string | null }[]
  >([]);
  const [participation, setParticipation] = useState<{
    joined: boolean;
    confirmed: boolean;
  } | null>(null);
  const [participationError, setParticipationError] = useState<string | null>(
    null,
  );
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    void getFamilyRoster(familyId)
      .then(setRoster)
      .catch(() => setRoster([]));
  }, [familyId]);
  useEffect(() => {
    void getMyExchangeParticipation(exchange.id)
      .then(setParticipation)
      .catch((reason) =>
        setParticipationError(
          reason instanceof Error
            ? reason.message
            : "No se pudo consultar tu participacion.",
        ),
      );
  }, [exchange.id]);
  const confirmParticipation = async () => {
    setConfirming(true);
    setParticipationError(null);
    try {
      await confirmExchangeParticipation(exchange.id);
      setParticipation({ joined: true, confirmed: true });
    } catch (reason) {
      setParticipationError(
        reason instanceof Error
          ? reason.message
          : "No se pudo confirmar tu participacion.",
      );
    } finally {
      setConfirming(false);
    }
  };
  return (
    <>
      <section className="event-card">
        <div className="event-icon">
          <Gift size={25} />
        </div>
        <div>
          <p className="label">PRESUPUESTO</p>
          <h2>
            {money.format(exchange.budgetMin)}–
            {money.format(exchange.budgetMax)}
          </h2>
          <p>
            <MapPin size={14} />
            {exchange.location || "Ubicación por confirmar"} ·{" "}
            {date.format(new Date(exchange.deliveryAt))}
          </p>
        </div>
      </section>
      <section className="detail-card">
        <span className="detail-icon">◷</span>
        <h2>Fechas importantes</h2>
        <p>
          Registro: {date.format(new Date(exchange.registrationDeadline))}
          <br />
          Sorteo:{" "}
          {exchange.drawAt
            ? date.format(new Date(exchange.drawAt))
            : "Por programar"}
          <br />
          Entrega: {date.format(new Date(exchange.deliveryAt))}
        </p>
        {exchange.rules && (
          <p>
            <b>Reglas:</b> {exchange.rules}
          </p>
        )}
      </section>
      {exchange.status === "registration_open" && (
        <section className="detail-card participation-card">
          <p className="eyebrow">
            <Check size={14} /> PARTICIPACION
          </p>
          <h2>
            {participation?.confirmed
              ? "Participacion confirmada"
              : participation?.joined
                ? "Confirma que participas"
                : "Esperando tu registro"}
          </h2>
          <p>
            {participation?.confirmed
              ? "Ya formas parte del sorteo. Puedes seguir actualizando tus deseos."
              : participation?.joined
                ? "Confirma para que el administrador pueda iniciar el sorteo."
                : "Actualiza la pagina despues de que el administrador abra el registro."}
          </p>
          {participation?.joined && !participation.confirmed && (
            <button
              className="gold-button"
              disabled={confirming}
              onClick={() => void confirmParticipation()}
            >
              <Check size={16} />
              {confirming ? "Confirmando..." : "Confirmar participacion"}
            </button>
          )}
          {participationError && (
            <p className="form-error">{participationError}</p>
          )}
        </section>
      )}
      <section className="detail-card">
        <p className="eyebrow">
          <Users size={14} /> INTEGRANTES
        </p>
        <h2>Tu familia</h2>
        <div className="roster-list">
          {roster.map((member) => (
            <span key={member.display_name}>
              <i>{member.display_name.charAt(0).toUpperCase()}</i>
              {member.display_name}
            </span>
          ))}
        </div>
      </section>
    </>
  );
}

function GiftPanel({ exchange }: { exchange: ExchangeSummary }) {
  const [result, setResult] = useState<{ recipientName: string } | null>(null);
  const [recipientWishes, setRecipientWishes] = useState<WishlistItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const reveal = async () => {
    try {
      setError(null);
      const [assignment, wishes] = await Promise.all([
        getAssignment(exchange.id),
        getRecipientWishlist(exchange.id),
      ]);
      setResult(assignment);
      setRecipientWishes(wishes);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Tu asignación no está disponible.",
      );
    }
  };
  return (
    <section className="screen">
      <p className="eyebrow">
        <Gift size={14} /> MI REGALO
      </p>
      <h1 className="screen-title">
        Tu misión
        <br />
        <em>secreta.</em>
      </h1>
      <section className="detail-card">
        <span className="detail-icon">
          <ShieldCheck size={22} />
        </span>
        <h2>{result ? result.recipientName : "Protegida hasta el sorteo"}</h2>
        <p>
          {result
            ? "Guarda el secreto. La lista de deseos de tu persona aparecerá aquí de forma privada."
            : "Cuando el sorteo finalice, puedes revelar tu misión. Ningún administrador puede consultarla desde esta interfaz."}
        </p>
        <button className="gold-button" onClick={() => void reveal()}>
          {result ? "Volver a consultar" : "Revelar mi misión"}
        </button>
        {error && <p className="form-error">{error}</p>}
      </section>
      {result && (
        <section className="detail-card recipient-wishes">
          <p className="eyebrow">
            <Heart size={14} /> DESEOS DE {result.recipientName.toUpperCase()}
          </p>
          <h2>Ideas para acertar</h2>
          {recipientWishes.length ? (
            <div className="wish-list">
              {recipientWishes.map((wish) => (
                <article className="wish-card" key={wish.id}>
                  <div className="wish-symbol">
                    {wish.isFavorite ? "♥" : "✦"}
                  </div>
                  <div>
                    <b>{wish.title}</b>
                    {wish.description && <p>{wish.description}</p>}
                    <small>
                      {wish.estimatedPrice
                        ? money.format(wish.estimatedPrice)
                        : "Precio por definir"}
                      {wish.purchaseUrl && " · Enlace disponible"}
                    </small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty-copy">
              Tu persona secreta todavía no agregó deseos.
            </p>
          )}
        </section>
      )}
    </section>
  );
}

function WishlistPanel({ exchangeId }: { exchangeId: string }) {
  const [wishlistId, setWishlistId] = useState<string | null>(null);
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const result = await loadWishlist(exchangeId);
      setWishlistId(result.wishlistId);
      setItems(result.items);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo cargar tu lista.",
      );
    }
  }, [exchangeId]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!wishlistId) return;
    const form = new FormData(event.currentTarget);
    try {
      const parsed = wishSchema.parse({
        title: form.get("title"),
        description: form.get("description"),
        estimatedPrice: form.get("price") || undefined,
        purchaseUrl: form.get("url"),
        priority: form.get("priority"),
        isFavorite: form.get("favorite") === "on",
      });
      await saveWishlistItem(wishlistId, {
        title: parsed.title,
        description: parsed.description || undefined,
        estimatedPrice: parsed.estimatedPrice,
        purchaseUrl: parsed.purchaseUrl || undefined,
        priority: parsed.priority,
        isFavorite: parsed.isFavorite,
      });
      setOpen(false);
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo guardar el deseo.",
      );
    }
  };
  return (
    <section className="screen">
      <div className="screen-head">
        <div>
          <p className="eyebrow">
            <Heart size={14} /> TU LISTA
          </p>
          <h1 className="screen-title">
            Deseos para
            <br />
            <em>acertar.</em>
          </h1>
        </div>
        <button
          className="circle-action"
          onClick={() => setOpen(true)}
          aria-label="Agregar deseo"
        >
          <Plus size={20} />
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}
      <section className="wish-list">
        {items.map((item) => (
          <article className="wish-card" key={item.id}>
            <div className="wish-symbol">{item.isFavorite ? "♥" : "✦"}</div>
            <div>
              <b>{item.title}</b>
              {item.description && <p>{item.description}</p>}
              <small>
                {item.estimatedPrice
                  ? money.format(item.estimatedPrice)
                  : "Precio por definir"}{" "}
                · Prioridad {item.priority}
              </small>
            </div>
          </article>
        ))}
      </section>
      {!items.length && (
        <p className="empty-copy">
          Tu lista está vacía. Agrega ideas para tu Santa secreto.
        </p>
      )}
      {open && (
        <form className="wish-form embedded-form" onSubmit={submit}>
          <div className="form-top">
            <b>Nuevo deseo</b>
            <button type="button" onClick={() => setOpen(false)}>
              <X size={18} />
            </button>
          </div>
          <label>
            Nombre
            <input name="title" required maxLength={120} />
          </label>
          <label>
            Descripción
            <textarea name="description" maxLength={500} />
          </label>
          <div className="form-row">
            <label>
              Precio
              <input name="price" type="number" min="1" />
            </label>
            <label>
              Prioridad
              <select name="priority" defaultValue="medium">
                <option value="high">Alta</option>
                <option value="medium">Media</option>
                <option value="low">Baja</option>
              </select>
            </label>
          </div>
          <label>
            Enlace
            <input name="url" type="url" placeholder="https://…" />
          </label>
          <label className="check-label">
            <input type="checkbox" name="favorite" /> Favorito
          </label>
          <button className="gold-button">Guardar</button>
        </form>
      )}
    </section>
  );
}

function MessagesPanel({ exchangeId }: { exchangeId: string }) {
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AnonymousMessage[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async (id: string) => {
    try {
      setMessages(await listAnonymousMessages(id));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudieron cargar mensajes.",
      );
    }
  }, []);
  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof subscribeToAnonymousThread> = null;
    void (async () => {
      try {
        const thread = await getAnonymousThread(exchangeId);
        if (!thread || !active) return;
        setThreadId(thread.id);
        await refresh(thread.id);
        channel = subscribeToAnonymousThread(
          thread.id,
          () => void refresh(thread.id),
        );
      } catch (reason) {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : "El chat no está disponible.",
          );
      }
    })();
    return () => {
      active = false;
      void channel?.unsubscribe();
    };
  }, [exchangeId, refresh]);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!threadId) return;
    try {
      await postAnonymousMessage(threadId, messageSchema.parse({ body }).body);
      setBody("");
      await refresh(threadId);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo enviar el mensaje.",
      );
    }
  };
  return (
    <section className="screen">
      <p className="eyebrow">
        <MessageCircle size={14} /> CHAT ANÓNIMO
      </p>
      <h1 className="screen-title">
        Habla con
        <br />
        <em>Santa secreto.</em>
      </h1>
      <p className="privacy-note">
        <ShieldCheck size={15} /> No compartas datos que puedan revelar tu
        identidad.
      </p>
      {error && <p className="form-error">{error}</p>}
      {threadId ? (
        <>
          <div className="message-list">
            {messages.map((message) => (
              <article
                className={message.author === "me" ? "bubble me" : "bubble"}
                key={message.id}
              >
                <p>{message.body}</p>
                <small>
                  {message.author === "me" ? "Tú" : "Santa secreto"} ·{" "}
                  {date.format(new Date(message.sentAt))}
                </small>
              </article>
            ))}
          </div>
          <form className="message-form" onSubmit={send}>
            <input
              value={body}
              onChange={(event) => setBody(event.target.value)}
              placeholder="Escribe un mensaje…"
              maxLength={1000}
            />
            <button aria-label="Enviar">
              <Send size={18} />
            </button>
          </form>
        </>
      ) : (
        <p className="empty-copy">
          El chat estará disponible cuando el sorteo se haya realizado.
        </p>
      )}
    </section>
  );
}

function ProfilePanel({ name }: { name: string }) {
  return (
    <section className="screen">
      <p className="eyebrow">
        <UserRound size={14} /> TU PERFIL
      </p>
      <h1 className="screen-title">
        Tu espacio
        <br />
        <em>seguro.</em>
      </h1>
      <section className="profile-card">
        <div className="avatar-large">{name.charAt(0).toUpperCase()}</div>
        <div>
          <h2>{name}</h2>
          <p>Tu información personal sólo es visible para ti.</p>
        </div>
      </section>
      <button
        className="gold-button"
        onClick={() => void signOutAndClearPrivateState()}
      >
        <LogOut size={16} /> Cerrar sesión
      </button>
    </section>
  );
}

function FamilyMembersManager({
  familyId,
  familyName,
}: {
  familyId: string;
  familyName: string;
}) {
  const [members, setMembers] = useState<ManagedFamilyMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const refreshMembers = useCallback(async () => {
    try {
      setError(null);
      setMembers(await getManagedFamilyMembers(familyId));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudieron cargar integrantes.",
      );
    }
  }, [familyId]);
  useEffect(() => {
    void refreshMembers();
  }, [refreshMembers]);
  const createInvite = async () => {
    try {
      const result = await createPrivateInvitation(
        familyId,
        new Date(Date.now() + 14 * 86_400_000),
      );
      await navigator.clipboard.writeText(result.url);
      setNotice("Enlace privado copiado. Expira en 14 dias.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo crear la invitacion.",
      );
    }
  };
  const remove = async (member: ManagedFamilyMember) => {
    if (!window.confirm(`Eliminar a ${member.display_name} de ${familyName}?`))
      return;
    try {
      await removeManagedFamilyMember(familyId, member.profile_id);
      setNotice(`${member.display_name} fue eliminado de la familia.`);
      await refreshMembers();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo eliminar integrante.",
      );
    }
  };
  return (
    <section className="member-manager">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ADMINISTRAR INTEGRANTES</p>
          <h2>{members.length} registrados</h2>
        </div>
        <button onClick={() => void refreshMembers()}>Actualizar</button>
      </div>
      <button className="text-button" onClick={() => void createInvite()}>
        <QrCode size={16} /> Crear invitacion privada
      </button>
      {error && <p className="form-error">{error}</p>}
      {notice && (
        <p className="success-note">
          <Check size={15} />
          {notice}
        </p>
      )}
      {members.map((member) => (
        <article key={member.profile_id}>
          <div className="member-avatar">
            {member.display_name.charAt(0).toUpperCase()}
          </div>
          <span>
            <b>{member.display_name}</b>
            <small>
              {member.role === "admin"
                ? "Administrador propietario"
                : "Participante"}
            </small>
          </span>
          {member.role !== "admin" && (
            <button
              className="remove-button"
              aria-label={`Eliminar a ${member.display_name}`}
              onClick={() => void remove(member)}
            >
              <Trash2 size={16} />
            </button>
          )}
        </article>
      ))}
    </section>
  );
}

function AdminPanel({
  exchange,
  familyName,
  familyId,
  onRefresh,
}: {
  exchange: ExchangeSummary;
  familyName: string;
  familyId: string;
  onRefresh: () => Promise<void>;
}) {
  const [members, setMembers] = useState<ManagedFamilyMember[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const refreshMembers = useCallback(async () => {
    try {
      setMembers(await getManagedFamilyMembers(familyId));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudieron cargar integrantes.",
      );
    }
  }, [familyId]);
  useEffect(() => {
    void refreshMembers();
  }, [refreshMembers]);
  const createInvite = async () => {
    try {
      const result = await createPrivateInvitation(
        familyId,
        new Date(Date.now() + 14 * 86_400_000),
      );
      await navigator.clipboard.writeText(result.url);
      setNotice("Enlace privado copiado. Expira en 14 días.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo crear invitación.",
      );
    }
  };
  const status = async (
    next: "registration_open" | "registration_closed" | "scheduled",
  ) => {
    setPending(true);
    try {
      await setExchangeStatus(exchange.id, next);
      await onRefresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo actualizar el estado.",
      );
    } finally {
      setPending(false);
    }
  };
  const extendRegistration = async () => {
    setPending(true);
    try {
      await extendRegistrationDeadline(exchange.id);
      await onRefresh();
      setNotice("Registro extendido por 24 horas.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo extender el registro.",
      );
    } finally {
      setPending(false);
    }
  };
  const draw = async () => {
    setPending(true);
    try {
      await requestSecureDraw(exchange.id);
      await onRefresh();
      setNotice("Sorteo realizado. Las notificaciones quedaron en cola.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo ejecutar el sorteo.",
      );
    } finally {
      setPending(false);
    }
  };
  const remove = async (member: ManagedFamilyMember) => {
    if (!window.confirm(`¿Eliminar a ${member.display_name} de ${familyName}?`))
      return;
    try {
      await removeManagedFamilyMember(familyId, member.profile_id);
      setNotice(`${member.display_name} fue eliminado de la familia.`);
      await refreshMembers();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "No se pudo eliminar integrante.",
      );
    }
  };
  return (
    <section className="admin-screen">
      <p className="eyebrow">
        <Settings2 size={14} /> ADMINISTRACIÓN
      </p>
      <h1 className="screen-title">
        {familyName}
        <br />
        <em>organiza.</em>
      </h1>
      {error && <p className="form-error">{error}</p>}
      {notice && (
        <p className="success-note">
          <Check size={15} />
          {notice}
        </p>
      )}
      <section className="admin-actions">
        <button onClick={() => void createInvite()}>
          <QrCode size={19} />
          <span>
            <b>Crear invitación privada</b>
            <small>Enlace revocable y expiración de 14 días</small>
          </span>
          <ChevronRight size={18} />
        </button>
        <button
          disabled={pending}
          onClick={() =>
            void status(
              exchange.status === "registration_open"
                ? "registration_closed"
                : "registration_open",
            )
          }
        >
          <Users size={19} />
          <span>
            <b>
              {exchange.status === "registration_open"
                ? "Cerrar registro"
                : "Abrir registro"}
            </b>
            <small>Controlar confirmaciones</small>
          </span>
          <ChevronRight size={18} />
        </button>
        {exchange.status === "registration_open" &&
          new Date(exchange.registrationDeadline).valueOf() <= Date.now() && (
            <button
              disabled={pending}
              onClick={() => void extendRegistration()}
            >
              <Users size={19} />
              <span>
                <b>Extender registro 24 horas</b>
                <small>Permite confirmar a integrantes ya inscritos</small>
              </span>
              <ChevronRight size={18} />
            </button>
          )}
        <button disabled={pending} onClick={() => void status("scheduled")}>
          <Gift size={19} />
          <span>
            <b>Programar sorteo</b>
            <small>Habilita el inicio seguro</small>
          </span>
          <ChevronRight size={18} />
        </button>
        <button
          className="draw-action"
          disabled={
            pending ||
            !["registration_closed", "scheduled"].includes(exchange.status)
          }
          onClick={() => void draw()}
        >
          <Sparkles size={19} />
          <span>
            <b>Iniciar sorteo seguro</b>
            <small>No muestra asignaciones al administrador</small>
          </span>
          <ChevronRight size={18} />
        </button>
      </section>
      <section className="member-manager">
        <div className="section-heading">
          <div>
            <p className="eyebrow">INTEGRANTES</p>
            <h2>{members.length} registrados</h2>
          </div>
          <button onClick={() => void refreshMembers()}>Actualizar</button>
        </div>
        {members.map((member) => (
          <article key={member.profile_id}>
            <div className="member-avatar">
              {member.display_name.charAt(0).toUpperCase()}
            </div>
            <span>
              <b>{member.display_name}</b>
              <small>
                {member.role === "admin"
                  ? "Administrador propietario"
                  : "Participante"}
              </small>
            </span>
            {member.role !== "admin" && (
              <button
                className="remove-button"
                aria-label={`Eliminar a ${member.display_name}`}
                onClick={() => void remove(member)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </article>
        ))}
      </section>
    </section>
  );
}

function NotificationTray({
  items,
  onRead,
  onClose,
  soundEnabled,
  onSoundToggle,
}: {
  items: NotificationItem[];
  onRead: (item: NotificationItem) => Promise<void>;
  onClose: () => void;
  soundEnabled: boolean;
  onSoundToggle: () => void;
}) {
  return (
    <aside className="notification-tray">
      <div className="tray-title">
        <div>
          <b>Notificaciones</b>
          <small>{items.filter((item) => !item.readAt).length} sin leer</small>
        </div>
        <div className="tray-actions">
          <button
            type="button"
            aria-label={soundEnabled ? "Desactivar sonido" : "Activar sonido"}
            title={soundEnabled ? "Desactivar sonido" : "Activar sonido"}
            onClick={onSoundToggle}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <button type="button" aria-label="Cerrar" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
      </div>
      {items.length ? (
        items.map((item) => (
          <button
            className="notification-row"
            key={item.id}
            onClick={() => void onRead(item)}
          >
            <span className="notification-icon">
              <Bell size={16} />
            </span>
            <span className="notification-copy">
              <b>{item.title}</b>
              <small>{item.body}</small>
              <time>{date.format(new Date(item.createdAt))}</time>
            </span>
            {!item.readAt && <i aria-label="No leída" />}
          </button>
        ))
      ) : (
        <p className="empty-copy">No tienes notificaciones.</p>
      )}
    </aside>
  );
}
function ErrorScreen({
  error,
  retry,
}: {
  error: string;
  retry: () => Promise<void>;
}) {
  return (
    <main className="app-shell setup-screen">
      <section className="detail-card">
        <span className="detail-icon">
          <Inbox size={22} />
        </span>
        <h1 className="screen-title">
          Algo necesita
          <br />
          <em>atención.</em>
        </h1>
        <p>{error}</p>
        <button className="gold-button" onClick={() => void retry()}>
          Intentar de nuevo
        </button>
      </section>
    </main>
  );
}
export default App;

"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  BarChart3, Bell, Building2, ChevronDown, DatabaseZap,
  GitCompareArrows, LayoutDashboard, LandPlot, LogOut,
  Menu, Settings2, ShieldCheck, UserRound,
} from "lucide-react";

import { signOutAction } from "@/app/(auth)/actions";
import { MAE_APS_VERSION } from "@/lib/app-version";
import type { ManagementNotice } from "@/lib/notifications/management";

type Props = {
  children: React.ReactNode;
  email: string;
  role: "gestao" | "leitura" | "admin";
  userId: string;
  displayName: string;
  notices: ManagementNotice[];
  noticesUnavailable: boolean;
};

const analysisItems = [
  { href: "/sistema/gestao/indicadores", label: "Indicadores", icon: BarChart3 },
  { href: "/sistema/gestao/ubs-equipes", label: "UBS e equipes", icon: Building2 },
  { href: "/sistema/gestao/comparativos", label: "Comparativos", icon: GitCompareArrows },
];
const adminItems = [
  { href: "/sistema/administracao", label: "Contas e aprovações", icon: ShieldCheck },
  { href: "/sistema/territorio", label: "Território", icon: LandPlot },
  { href: "/sistema/administracao/escopos-importacao", label: "Escopos de importação", icon: DatabaseZap },
];

function initialsFromName(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) return (parts[0][0] + parts.at(-1)![0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const local = email.split("@")[0] ?? "";
  const emailParts = local.split(/[._-]+/).filter(Boolean);
  return emailParts.length > 1 ? (emailParts[0][0] + emailParts[1][0]).toUpperCase() : local.slice(0, 2).toUpperCase() || "GM";
}

function SignOutButton() {
  const { pending } = useFormStatus();
  return <button type="submit" aria-busy={pending} disabled={pending}><LogOut className="size-4" /> {pending ? "Saindo…" : "Sair"}</button>;
}

export function ManagementShell({ children, email, role, userId, displayName, notices, noticesUnavailable }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [noticePending, startNoticeTransition] = useTransition();
  const isAdmin = role === "admin";
  const isImport = pathname.startsWith("/sistema/importar");
  const homeHref = isAdmin ? "/sistema/administracao" : "/sistema/gestao";
  const roleLabel = isAdmin ? "Administração" : role === "gestao" ? "Gestão" : "Leitura";
  const initials = initialsFromName(displayName, email);
  const isDashboardHome = pathname === homeHref;

  const [menuOpen, setMenuOpen] = useState(true);
  const [mobile, setMobile] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [pendingPage, setPendingPage] = useState<{ href: string; label: string } | null>(null);
  const fallbackTimer = useRef<number | null>(null);
  const storageKey = `maeaps-notices-read-v1:${userId}`;

  useEffect(() => {
    const breakpoint = window.matchMedia("(max-width: 850px)");
    function syncBreakpoint(small: boolean) {
      setMobile(small);
      // Apenas na entrada em outro modo responsivo mudamos o estado inicial.
      // Resize comum (inclusive barras do navegador ao rolar) NÃO reabre o menu.
      setMenuOpen(!small);
    }

    syncBreakpoint(breakpoint.matches);
    const onBreakpointChange = (event: MediaQueryListEvent) => syncBreakpoint(event.matches);
    breakpoint.addEventListener("change", onBreakpointChange);
    return () => breakpoint.removeEventListener("change", onBreakpointChange);
  }, []);
  useEffect(() => {
    // Carregamento após a hidratação, sem disparar setState diretamente no effect.
    function readSession() {
      try {
        const list: unknown = JSON.parse(window.sessionStorage.getItem(storageKey) ?? "[]");
        setSeenIds(Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : []);
      } catch { setSeenIds([]); }
    }
    const raf = window.requestAnimationFrame(readSession);
    return () => window.cancelAnimationFrame(raf);
  }, [storageKey]);

  useEffect(() => {
    // Cancelar o fallback quando o App Router conclui a navegação.
    if (fallbackTimer.current !== null) {
      window.clearTimeout(fallbackTimer.current);
      fallbackTimer.current = null;
    }
    // Limpar também o feedback após navegar ou usar Voltar/Avançar do navegador.
    const frame = window.requestAnimationFrame(() => setPendingPage(null));
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => () => {
    if (fallbackTimer.current !== null) window.clearTimeout(fallbackTimer.current);
  }, []);

  function navigateMenu(href: string, label: string) {
    closeAfterNavigation();
    if (fallbackTimer.current !== null) window.clearTimeout(fallbackTimer.current);
    if (pathname === href) {
      setPendingPage(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setPendingPage({ href, label });
    // Se um payload RSC/cache no navegador impedir a troca de rota,
    // executar navegação HTML convencional sem descartar o link acessível.
    fallbackTimer.current = window.setTimeout(() => {
      if (window.location.pathname !== href) window.location.assign(href);
    }, 12000);
  }

  function closeAfterNavigation() {
    setBellOpen(false);
    if (mobile) setMenuOpen(false);
  }

  function returnToStart(event: React.MouseEvent<HTMLAnchorElement>) {
    closeAfterNavigation();
    if (pathname === homeHref) {
      // Navegar para a mesma rota não garante que o App Router volte ao topo.
      // Mantém os filtros e valores enquanto retorna ao começo do Início.
      event.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      window.scrollTo({ top: 0, behavior });
      document.getElementById("conteudo-principal")?.scrollTo({ top: 0, behavior });
    }
    // Nas demais rotas, o Link navega ao Início com scroll=true.
  }

  const unread = notices.filter((n) => !seenIds.includes(n.id));
  function readAll() {
    const next = [...new Set([...seenIds, ...notices.map((n) => n.id)])];
    setSeenIds(next);
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(next.slice(-200))); } catch { /* storage opcional */ }
  }
  function readOne(id: string) {
    const next = [...new Set([...seenIds, id])];
    setSeenIds(next);
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(next.slice(-200))); } catch { /* storage opcional */ }
    setBellOpen(false);
  }
  function openNotice(href: string, id?: string) {
    if (id) readOne(id);
    else setBellOpen(false);
    startNoticeTransition(() => router.push(href));
  }
  const navClass = menuOpen ? "" : " management-shell-nav-collapsed";
  return (
    <div className={`management-shell${isAdmin ? " management-shell-admin" : ""}${navClass}${mobile ? " management-shell-mobile" : ""}`}>
      <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>

      <header className="management-topbar">
        <button className="management-menu-toggle" type="button" aria-label={menuOpen ? "Recolher menu lateral" : "Abrir menu lateral"}
          aria-controls="management-side-navigation" aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}><Menu aria-hidden="true" /></button>

        <Link href={homeHref} scroll onClick={returnToStart} className="management-brand"
          aria-label={isDashboardHome ? "MAE APS: voltar ao topo" : "MAE APS: voltar ao início"}>
          <Image className="management-brand-art" src="/brands/mae-aps-logo-horizontal-roxa.svg"
            alt="MAE APS" width={1610} height={635} priority />
        </Link>
        <span className="management-header-module">
          {isAdmin ? "Módulo Administrativo" : role === "leitura" ? "Módulo de Leitura" : "Módulo da Gestão"}
        </span>

        <div className="management-institutions">
          <a href="https://portal.ufcg.edu.br/" target="_blank" rel="noreferrer" title="Portal oficial da UFCG" aria-label="Acessar portal da UFCG">
            <Image className="management-ufcg-logo" src="/brands/ufcg-oficial.png" alt="Universidade Federal de Campina Grande" width={1472} height={462} priority />
          </a>

          <div className="management-notifications">
            <button type="button" className="management-bell" aria-label={`Notificações: ${unread.length} não lidas`}
              aria-expanded={bellOpen} aria-busy={noticePending} aria-controls="management-notification-panel"
              onClick={() => setBellOpen((value) => !value)}>
              {noticePending ? <span className="management-nav-spinner" aria-hidden="true" /> : <Bell aria-hidden="true" />}
              {unread.length > 0 ? <span className="management-bell-badge">{unread.length > 9 ? "9+" : unread.length}</span> : null}
            </button>
            {bellOpen && <section id="management-notification-panel" className="management-notice-popover" aria-label="Notificações">
              <div className="management-popover-heading"><strong>Notificações</strong>
                <button type="button" onClick={readAll} disabled={!unread.length}>Marcar como lidas</button>
              </div>
              {noticesUnavailable ? <p className="management-notice-error" role="status">Alguns alertas não puderam ser consultados. Atualize a página para tentar novamente.</p> : null}
              {notices.length === 0 && !noticesUnavailable ? <p className="management-notice-empty">Nenhuma pendência identificada nos dados disponíveis.</p> : null}
              {notices.map((notice) => (
                <Link href={notice.href} key={notice.id} className={`management-notice-item ${seenIds.includes(notice.id) ? "is-read" : ""}`}
                  onNavigate={(event) => { event.preventDefault(); openNotice(notice.href, notice.id); }}>
                  <span className={`management-notice-dot ${notice.severity}`} aria-hidden="true" />
                  <span><strong>{notice.title}</strong><small>{notice.description}</small></span>
                </Link>
              ))}
              {role === "gestao" ? <Link className="management-notice-footer" href="/sistema/importar" onNavigate={(event) => { event.preventDefault(); openNotice("/sistema/importar"); }}>Ver histórico de importações →</Link> : null}
            </section>}
          </div>

          <details className="management-user">
            <summary aria-label="Abrir menu da conta">
              <span>{initials}</span>
              <span className="management-user-copy">
                <strong>{displayName || roleLabel}</strong>
                <small>{email}</small>
              </span>
              <ChevronDown className="size-4" aria-hidden="true" />
            </summary>
            <div className="management-user-popover">
              <strong>{roleLabel.toUpperCase()}</strong>
              <p>{email}</p>
              <Link href="/sistema/perfil" onClick={closeAfterNavigation} className="management-profile-link"><UserRound className="size-4" /> Editar perfil e configurações</Link>
              <form action={signOutAction}><SignOutButton /></form>
            </div>
          </details>
        </div>
      </header>

      <aside className="management-sidebar" id="management-side-navigation">
        <div className="management-sidebar-content">
          <nav aria-label={isAdmin ? "Navegação da Administração" : "Navegação da Gestão"}>
          {isAdmin ? <>
            <span className="management-nav-label">Administração e segurança</span>
            {adminItems.map(({ href, label, icon: Icon }) => {
              const active = href === "/sistema/administracao" ? pathname === href : pathname.startsWith(href);
              return <Link key={href} href={href} onClick={() => navigateMenu(href, label)} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
                <Icon className="size-5" /><span>{label}</span>
              </Link>;
            })}
          </> : <>
            <Link href="/sistema/gestao" onClick={() => navigateMenu("/sistema/gestao", "Início")} className={isDashboardHome ? "active" : ""}
              aria-current={isDashboardHome ? "page" : undefined}>
              <LayoutDashboard className="size-5" /><span>Início</span>
            </Link>
            {role === "gestao" ? <>
              <span className="management-nav-label">Gestão de dados</span>
              <Link href="/sistema/importar" onClick={() => navigateMenu("/sistema/importar", "Importar SIAPS")} aria-label="Importar SIAPS" className={isImport ? "active" : ""}
                aria-current={isImport ? "page" : undefined}>
                <DatabaseZap className="size-5" /><span>Importar SIAPS</span>
              </Link>
            </> : null}
            <span className="management-nav-label">Análises</span>
            {analysisItems.map(({ href, label, icon: Icon }) => {
              const active = pathname.startsWith(href);
              return <Link key={href} href={href} onClick={() => navigateMenu(href, label)} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
                <Icon className="size-5" /><span>{label}</span>
              </Link>;
            })}
          </>}
          <span className="management-nav-separator" />
          <Link href="/sistema/perfil" onClick={() => navigateMenu("/sistema/perfil", "Configurações")} className={pathname === "/sistema/perfil" ? "active" : ""}
            aria-current={pathname === "/sistema/perfil" ? "page" : undefined}>
            <Settings2 className="size-5" /><span>Configurações</span>
          </Link>
        </nav>
          <div className="management-sidebar-note">
            <span className="management-sidebar-line" aria-hidden="true" />
            <p>Mais saúde para mães e bebês.<br />Fortalecendo a APS.</p>
            <small>MAE APS · PET Saúde UFCG</small>
          </div>
        </div>
      </aside>

      <main className="management-main" id="conteudo-principal" tabIndex={-1}>
        {noticePending ? <div className="management-nav-pending" role="status" aria-live="polite"><span className="management-nav-spinner" aria-hidden="true" /><span>Carregando informações da notificação…</span></div> : null}
        {!noticePending && pendingPage && pathname !== pendingPage.href ? (
          <div className="management-nav-pending" role="status" aria-live="polite">
            <span className="management-nav-spinner" aria-hidden="true" />
            <span>Abrindo {pendingPage.label}…</span>
            <a href={pendingPage.href} aria-label={`Abrir ${pendingPage.label} diretamente`}>Abrir diretamente</a>
          </div>
        ) : null}
        {children}
      </main>
      <footer className="management-footer">
        <strong>MAE APS · PET Saúde UFCG · v{MAE_APS_VERSION}</strong>
        <span>Desenvolvimento: Lucca Araújo</span>
        <span>Design: Kethilly Nayara</span>
      </footer>
    </div>
  );
}

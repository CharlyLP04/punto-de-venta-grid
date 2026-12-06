import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { Package, ArrowUpRight, Coins, ShieldCheck, Lock } from 'lucide-react';
import { invoke, getSessionToken } from './api';
import useSnapshot from './hooks/useSnapshot';
import { useSession } from './security/Session';
import { decimal, money, ticketTotal, type Product, type Line, type Snapshot, type Receipt } from './model';
import { bulkQuantity } from './ui/BulkFields';
import { saveBrandToStorage } from './ui/IconPicker';
import { parseBrandBadge } from './ui/productIcons';
import MasterFilters, { emptyFilters, filterCatalog } from './ui/MasterFilters';
import { WorkspaceSidebar, WorkspaceHeader, firstPage, type Page } from './ui/WorkspaceNavigation';
import PendingCenter from './management/PendingCenter';
import SectionHelp from './ui/SectionHelp';
import ThemeToggle, { useTheme } from './ui/Theme';
import { useInputMode } from './ui/InputMode';
import BrandMark from './ui/BrandMark';
import NumberTicker from './ui/NumberTicker';
import ToastMessages from './ui/ToastMessages';
import useFeedbackSound from './ui/useFeedbackSound';
import NetworkConnection from './ui/NetworkConnection';
import CheckoutScreen from './screens/CheckoutScreen';
import CustomersScreen from './screens/CustomersScreen';
import { CashMovementsScreen, SaleHistoryScreen } from './screens/SalesRecordsScreens';
import DeviceSettingsScreen from './screens/DeviceSettingsScreen';
import AppModal, { type Modal } from './screens/AppModal';

const FiscalPanel = lazy(() => import('./ui/FiscalPanel'));
const UsersPanel = lazy(() => import('./security/UsersPanel'));
const BusinessPanel = lazy(() => import('./management/BusinessPanel'));
const ProcurementPanel = lazy(() => import('./management/ProcurementPanel'));
const StockPrograms = lazy(() => import('./management/StockPrograms'));
const BackupCenter = lazy(() => import('./management/BackupCenter'));
const InventoryWorkspace = lazy(() => import('./management/InventoryWorkspace'));
const InventoryCount = lazy(() => import('./management/InventoryCount'));
const ReportExplorer = lazy(() => import('./management/ReportExplorer'));

export default function App() {
  const { user, can, lock } = useSession();
  const { setAccent } = useTheme();
  const operationId = useRef('');
  const { data, refresh } = useSnapshot();
  const modalReturnFocus = useRef<HTMLElement | null>(null);
  const [connection, setConnection] = useState<{ remote: boolean; name: string; serving: boolean }>();

  useEffect(() => {
    let live = true;
    let loading = false;
    const poll = async () => {
      if (loading || document.visibilityState !== 'visible') return;
      loading = true;
      try {
        const state = await invoke<{ remote: boolean; name: string; serving: boolean }>('connection_status');
        if (live) {
          setConnection((prev) =>
            prev?.remote === state.remote && prev?.name === state.name && prev?.serving === state.serving ? prev : state,
          );
        }
        if (live && (state.remote || state.serving)) await refresh();
      } catch {
        /* Explicit operations report connection errors. */
      } finally {
        loading = false;
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [refresh]);

  const [page, setPage] = useState<Page>(() => firstPage(can));
  const [ticket, setTicket] = useState(1);
  const { mode: inputMode } = useInputMode();
  const [query, setQuery] = useState('');
  const [catalogLimit, setCatalogLimit] = useState(36);
  const [catalogFilters, setCatalogFilters] = useState(emptyFilters);
  useEffect(() => {
    setCatalogLimit(36);
  }, [query, catalogFilters]);

  const [modal, setModal] = useState<Modal | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [lastSale, setLastSale] = useState<Receipt>();
  const [selected, setSelected] = useState<number>();
  const [ports, setPorts] = useState<string[]>([]);
  const [addPulse, setAddPulse] = useState({ id: 0, token: 0 });
  const [chargePulse, setChargePulse] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const chain = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const paymentId = useRef<string | undefined>(undefined);
  const paymentInFlight = useRef(false);
  const mutationId = useRef(crypto.randomUUID());
  useEffect(() => {
    mutationId.current = crypto.randomUUID();
  }, [modal]);

  useEffect(() => {
    if (!isTauri()) {
      setError('Abre Mario POS como aplicación nativa con npm run desktop. La caja no opera en el navegador.');
      return;
    }
    refresh().catch((e) => setError(String(e)));
  }, [refresh]);

  // Serialize writes, including fast scanner bursts. Cart state is durable after every operation.
  function write(action: Record<string, unknown>, message = '', requestId: string = crypto.randomUUID()): Promise<boolean> {
    const ownerToken = getSessionToken();
    pending.current++;
    setBusy(true);
    setError('');
    let success = false;
    const work = chain.current
      .then(async () => {
        if (!ownerToken || ownerToken !== getSessionToken()) throw new Error('La sesión cambió; vuelve a realizar la operación');
        await invoke('mutate', { action, requestId });
        success = true;
        if (message) setNotice(message);
        try {
          await refresh();
        } catch (refreshError) {
          setError('La operación se guardó, pero no se pudo actualizar la pantalla. ' + String(refreshError));
        }
      })
      .catch((e) => setError(String(e)))
      .finally(() => {
        pending.current--;
        setBusy(pending.current > 0);
      });
    chain.current = work;
    return work.then(() => success);
  }

  const products = useMemo(
    () => new Map([...(data?.products ?? []), ...(data?.common_products ?? [])].map((p) => [p.id, p])),
    [data?.products, data?.common_products],
  );
  const codes = useMemo(() => {
    const result = new Map(data?.products.map((p) => [p.code, p]));
    for (const alias of data?.aliases ?? []) {
      const product = products.get(alias.product);
      if (product) result.set(alias.code, product);
    }
    return result;
  }, [data?.products, data?.aliases, products]);

  const ticketSummaries = useMemo(() => {
    const grouped = new Map<number, { lines: Line[]; total: number }>();
    for (const line of data?.lines ?? []) {
      let entry = grouped.get(line.ticket);
      if (!entry) {
        entry = { lines: [], total: 0 };
        grouped.set(line.ticket, entry);
      }
      entry.lines.push(line);
    }
    for (const entry of grouped.values()) entry.total = ticketTotal(products, entry.lines);
    return grouped;
  }, [data?.lines, products]);

  const lines = useMemo(() => ticketSummaries.get(ticket)?.lines ?? [], [ticketSummaries, ticket]);
  const total = ticketSummaries.get(ticket)?.total ?? 0;
  const lowStock = useMemo(() => (data?.products ?? []).reduce((count, p) => count + Number(p.stock <= p.minimum), 0), [data?.products]);
  const settings = useMemo(() => Object.fromEntries((data?.settings ?? []).map((s) => [s.key, s.value])), [data?.settings]);

  useEffect(() => {
    if (data) setAccent(settings.accent ?? 'classic');
  }, [data, settings.accent, setAccent]);

  useEffect(() => {
    if (settings.idle_minutes) {
      window.dispatchEvent(new CustomEvent('grid-idle-policy', { detail: Number(settings.idle_minutes) }));
      window.dispatchEvent(new CustomEvent('mario-idle-policy', { detail: Number(settings.idle_minutes) }));
    }
  }, [settings.idle_minutes]);

  const frequency = useMemo(() => new Map((data?.frequencies ?? []).map((f) => [f.product, f.count])), [data?.frequencies]);
  const filtered = useMemo(
    () => filterCatalog(data?.products ?? [], catalogFilters, query, data?.aliases ?? [], frequency),
    [data?.products, data?.aliases, catalogFilters, query, frequency],
  );
  const filteredIds = useMemo(() => new Set(filtered.map((p) => p.id)), [filtered]);
  const customerIndex = useMemo(() => new Map((data?.customers ?? []).map((c) => [c.id, c])), [data?.customers]);
  const customerBalance = useMemo(() => (data?.customers ?? []).reduce((sum, c) => sum + c.balance, 0), [data?.customers]);
  const customerHistory = useMemo(() => {
    const grouped = new Map<number, Snapshot['ledger']>();
    for (const entry of data?.ledger ?? []) {
      const entries = grouped.get(entry.customer);
      if (entries) entries.push(entry);
      else grouped.set(entry.customer, [entry]);
    }
    return grouped;
  }, [data?.ledger]);

  const sound = useFeedbackSound(settings.sound === '1');
  const openShift = !!data?.shift.length;

  function add(p: Product) {
    if (!can('sales.create')) {
      setError('No tienes permiso para vender');
      return;
    }
    if (!openShift) {
      setModal({ kind: 'open' });
      return;
    }
    sound.prepare();
    setSelected(p.id);
    if (p.unit === 'kg') {
      setModal({ kind: 'bulk', product: p });
      return;
    }
    void write({ type: 'cart', ticket, product: p.id, delta: 1000 }).then((saved) => {
      if (saved) {
        setAddPulse((prev) => ({ id: p.id, token: prev.token + 1 }));
        sound.play('add');
      }
    });
  }

  function scan(code: string) {
    const p = codes.get(code.trim());
    if (p) {
      add(p);
      setQuery('');
    } else {
      if (!(can('inventory.manage') || can('products.edit')) || !can('costs.view')) {
        setError('Código desconocido. Solicita el alta al encargado.');
        return;
      }
      setModal({ kind: 'product', code: code.trim() });
      setNotice('Código no encontrado. Registra el producto y después su entrada de inventario.');
    }
  }

  async function pay(credit = false) {
    modalReturnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!can('sales.create') || (credit && !can('credit.use'))) {
      setError('No tienes permiso para esta venta');
      return;
    }
    sound.prepare();
    if (!credit) setChargePulse((v) => v + 1);
    if (!openShift) {
      setModal({ kind: 'open' });
      return;
    }
    if (!lines.length) {
      setError('Agrega un producto antes de cobrar');
      return;
    }
    if (busy || paymentInFlight.current) return;
    paymentInFlight.current = true;
    setBusy(true);
    try {
      await refresh();
      paymentId.current = crypto.randomUUID();
      setError('');
      setModal({ kind: credit ? 'credit' : 'pay' });
    } catch (e) {
      setError(String(e));
    } finally {
      paymentInFlight.current = false;
      setBusy(false);
    }
  }

  const canAdjust = lines.some((line) => line.product === selected) && products.get(selected ?? 0)?.unit === 'pieza';
  const favorites = useMemo(() => {
    const result: Product[] = [];
    for (const p of data?.products ?? []) {
      if (p.favorite) result.push(p);
      if (result.length === 9) break;
    }
    return result;
  }, [data?.products]);

  const latest = useRef({ modal, busy, add, scan, pay, ticket, selected, canAdjust, write, favorites, products });
  latest.current = { modal, busy, add, scan, pay, ticket, selected, canAdjust, write, favorites, products };

  useEffect(() => {
    let buffer = '';
    let last = 0;
    const keydown = (e: KeyboardEvent) => {
      const s = latest.current;
      if (e.ctrlKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (!s.busy && !s.modal && !document.querySelector('dialog[open]')) {
          if (!can('sales.create') || !can('sales.common')) {
            setError('No tienes permiso para agregar productos comunes');
            return;
          }
          setPage('Caja');
          setModal({ kind: 'common' });
        }
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (!s.busy) lock();
        return;
      }
      if (document.querySelector('dialog[open]') || s.modal) {
        if (/^F(?:[1-9]|1[0-2])$/.test(e.key)) e.preventDefault();
        buffer = '';
        return;
      }
      const editing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
      if (['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10'].includes(e.key)) {
        e.preventDefault();
        if (s.busy || e.repeat) return;
        if (e.key === 'F1') {
          setPage('Caja');
          setTimeout(() => input.current?.focus(), 0);
        }
        if (e.key === 'F2') s.pay();
        if (e.key === 'F10') s.pay(true);
        if (e.key === 'F3') setModal({ kind: 'movement' });
        if (e.key === 'F4' && s.selected && !s.products.get(s.selected)?.common) {
          operationId.current = '';
          setModal({ kind: 'discount', product: s.products.get(s.selected) });
        }
        const index = ['F5', 'F6', 'F7', 'F8', 'F9'].indexOf(e.key);
        if (index >= 0) {
          setTicket(index + 1);
          setPage('Caja');
        }
        return;
      }
      if (e.altKey && /^[1-9]$/.test(e.key) && !s.busy) {
        e.preventDefault();
        const favorite = s.favorites[Number(e.key) - 1];
        if (favorite) s.add(favorite);
        return;
      }
      if (editing) {
        buffer = '';
        return;
      }
      const now = performance.now();
      if (e.key === 'Enter' && buffer.length >= 4 && now - last < 100) {
        e.preventDefault();
        s.scan(buffer);
        buffer = '';
        return;
      }
      if ((e.key === '+' || e.key === '-') && s.selected && s.canAdjust && !s.busy && !(buffer.length > 0 && now - last < 50)) {
        e.preventDefault();
        void s.write({ type: 'cart', ticket: s.ticket, product: s.selected, delta: e.key === '+' ? 1000 : -1000 });
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        buffer = now - last < 50 ? buffer + e.key : e.key;
        last = now;
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  async function print(id: string, reprint = false) {
    try {
      await invoke('print_sale', { id, reprint });
      setNotice('Ticket enviado a la impresora.');
      await refresh();
    } catch (e) {
      setError(`Venta guardada. Impresión pendiente: ${String(e)}. Puedes reintentar desde Historial; revisa si salió papel antes de repetir.`);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modal || busy || paymentInFlight.current) return;
    sound.prepare();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key) ?? '');
    try {
      const kind = modal.kind;
      if (kind === 'pay' || kind === 'credit') {
        paymentInFlight.current = true;
        setBusy(true);
        setError('');
        try {
          const credit = decimal(text('split_credit'));
          const receipt = await invoke<Receipt>('checkout', {
            ticket,
            requestId: paymentId.current,
            received: decimal(text('received')),
            customer: text('customer') ? Number(text('customer')) : null,
            tender: {
              cash: decimal(text('split_cash')),
              card: decimal(text('split_card')),
              credit,
              transfer: decimal(text('split_transfer')),
              voucher: decimal(text('split_voucher')),
              check: decimal(text('split_check')),
              usd: decimal(text('split_usd')),
              usd_units: decimal(text('usd_units')),
              usd_rate: decimal(text('usd_rate')),
              reference: text('reference'),
            },
          });
          setLastSale(receipt);
          setModal(null);
          setNotice(`Venta guardada · Cambio ${money(receipt.change)}`);
          sound.play('sale');
          try {
            await refresh();
          } catch {
            setError('La venta se guardó, pero falta actualizar la pantalla. No vuelvas a cobrar este ticket.');
          }
          if (settings.printer) void print(receipt.id);
        } finally {
          paymentInFlight.current = false;
          setBusy(false);
        }
        return;
      }

      if (kind === 'discount' || kind === 'refund') {
        operationId.current ||= crypto.randomUUID();
        setBusy(true);
        try {
          await invoke('operate', {
            requestId: operationId.current,
            approval: text('supervisor_username')
              ? { username: text('supervisor_username'), password: text('supervisor_password') }
              : null,
            operation:
              kind === 'discount'
                ? { type: 'discount', ticket, product: modal.product?.id, price: decimal(text('amount')), reason: text('reason') }
                : {
                    type: 'refund',
                    sale: modal.sale,
                    reason: text('reason'),
                    card_refunded: form.get('card_refunded') === 'on',
                    restock: text('return_destination') === 'stock',
                  },
          });
          setModal(null);
          operationId.current = '';
          setNotice('Operación guardada con auditoría');
          await refresh();
        } finally {
          setBusy(false);
        }
        return;
      }

      let action: Record<string, unknown>;
      switch (kind) {
        case 'common':
          action = {
            type: 'common',
            ticket,
            name: text('name'),
            quantity: decimal(text('quantity'), 3),
            price: decimal(text('price')),
            cost: text('cost') === '' ? null : decimal(text('cost')),
          };
          break;
        case 'bulk': {
          const product = modal.product!;
          const line = lines.find((l) => l.product === product.id);
          const q = bulkQuantity(product, line?.quantity ?? 0, line?.override_price ?? null, text('mode'), text('amount'));
          if (q <= 0) throw new Error('La cantidad debe ser mayor a cero');
          action = { type: 'cart', ticket, product: product.id, delta: q };
          break;
        }
        case 'open':
          action = { type: 'open', amount: decimal(text('amount')) };
          break;
        case 'close':
          action = { type: 'close', counted: decimal(text('amount')), denominations: JSON.parse(text('denominations')) };
          break;
        case 'movement':
          action = { type: 'movement', amount: decimal(text('amount')) * (text('direction') === 'out' ? -1 : 1), note: text('note') };
          break;
        case 'customer':
          action = {
            type: 'customer',
            id: modal.customer ?? null,
            name: text('name'),
            phone: text('phone'),
            limit: decimal(text('amount')),
            email: text('email'),
            address: text('address'),
            credit_enabled: form.get('credit_enabled') === 'on',
          };
          break;
        case 'repay':
          action = { type: 'repay', customer: modal.customer, amount: decimal(text('amount')) };
          break;
        case 'product': {
          const iconVal = text('icon') || undefined;
          if (iconVal && iconVal.startsWith('brand:')) {
            const parsed = parseBrandBadge(iconVal);
            if (parsed && parsed.label.trim()) saveBrandToStorage(parsed);
          }
          action = {
            type: 'product',
            id: modal.product?.id ?? null,
            code: text('code'),
            name: text('name'),
            category: text('category'),
            unit: text('unit') || modal.product?.unit,
            price: decimal(text('price')),
            cost: text('cost') === '' ? null : decimal(text('cost')),
            icon: iconVal,
          };
          break;
        }
        case 'restock':
          action = { type: 'restock', product: modal.product!.id, quantity: decimal(text('amount'), 3), note: text('note') };
          break;
      }

      if (await write(action, 'Guardado en esta computadora', mutationId.current)) {
        if (kind === 'repay') sound.play('sale');
        if (kind === 'restock') sound.play('powerup');
        if (kind === 'close') sound.play('close');
        if (kind === 'bulk') {
          setAddPulse((prev) => ({ id: modal.product!.id, token: prev.token + 1 }));
          sound.play('add');
        }
        setModal(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const title = modal
    ? {
        common: 'Producto común',
        pay: 'Cobrar ticket',
        credit: 'Anotar en la libreta',
        movement: 'Movimiento de efectivo',
        open: 'Abrir turno',
        close: 'Arqueo y corte Z',
        customer: modal.customer ? 'Editar vecino' : 'Agregar vecino',
        product: modal.product ? 'Editar producto' : 'Nuevo producto',
        restock: 'Entrada de inventario',
        bulk: modal.product?.name ?? 'Venta a granel',
        repay: 'Registrar abono',
        discount: 'Modificar precio · F4',
        refund: 'Devolver venta completa',
      }[modal.kind]
    : '';

  if (!data) {
    return (
      <main className="startup">
        <BrandMark />
        <h1>Super Mario Tienda</h1>
        <p>{error || 'Abriendo tu tienda…'}</p>
        <small>Tu caja, en esta computadora.</small>
      </main>
    );
  }

  return (
    <div
      className={`shell ${page === 'Caja' ? 'checkout-shell' : ''} ${['Inventario', 'Pedidos', 'Surtido', 'Lotes', 'Promociones'].includes(page) ? 'products-workspace' : ''} ${['Historial', 'Reportes', 'Movimientos'].includes(page) ? 'sales-workspace' : ''} ${['Personalizar', 'Usuarios', 'Ajustes', 'Respaldos', 'Bitácora', 'Servicios'].includes(page) ? 'administration-shell' : ''}`}
      data-accent={settings.accent ?? 'classic'}
      data-density={settings.density ?? 'comfortable'}
    >
      <WorkspaceSidebar remote={connection?.remote} page={page} onChange={setPage} can={can} name={user.name} onLock={lock} soundEnabled={settings.sound === '1'} />
      <a className="skip-link" href="#main-workspace">
        Ir al contenido
      </a>
      <main id="main-workspace" tabIndex={-1} className="workspace">
        <header className="topbar">
          <span className="offline-pill">
            <i aria-hidden="true" />
            {connection?.remote ? connection.name : connection?.serving ? 'Caja principal · Red local' : 'Trabajo sin internet'}
          </span>
          <div className="wordmark">
            <span>
              SUPER MARIO <b>TIENDA</b>
            </span>
            <small>{settings.store_name ?? 'Abarrotes Mario'}</small>
          </div>
          <div className="topbar-stats">
            <div className="today-stat">
              <span className="today-coin">
                <Coins size={18} />
                {lastSale && (
                  <span className="coin-reward" key={lastSale.id} aria-hidden="true">
                    <Coins size={18} />
                  </span>
                )}
              </span>
              <span>{can('reports.view') ? 'Hoy' : 'Mis ventas'}</span>
              <NumberTicker cents={data.stats[0]?.today ?? 0} />
            </div>
            <button className="restock-stat" onClick={() => setPage('Inventario')}>
              <Package size={16} />
              <strong>{lowStock}</strong>
              <span>por surtir</span>
            </button>
          </div>
          {can('inventory.view') && (data.expiry_alerts[0]?.count ?? 0) > 0 && (
            <button className="expiry-alert" onClick={() => setPage('Lotes')} title="Revisar lotes vencidos o próximos a vencer">
              {data.expiry_alerts[0].count} lotes por revisar
            </button>
          )}
          <SectionHelp page={page} />
          <ThemeToggle />
          <button className="user-session" onClick={lock} title="Bloquear y cambiar de usuario">
            <ShieldCheck size={15} />
            {user.name}
            <Lock size={12} />
          </button>
          <button className={`shift-button ${openShift ? 'shift-open' : ''}`} disabled={busy || !can(openShift ? 'shifts.close' : 'shifts.open')} onClick={() => setModal({ kind: openShift ? 'close' : 'open' })}>
            <i />
            {openShift ? `Turno #${data.shift[0].id} · ${data.shift[0].cashier}` : 'Abrir turno'}
            <ArrowUpRight size={14} />
          </button>
        </header>

        {page !== 'Caja' && <WorkspaceHeader page={page} onChange={setPage} can={can} counts={{ Surtido: lowStock, Lotes: data.expiry_alerts[0]?.count ?? 0 }} />}
        <PendingCenter data={data} onOpen={setPage} />
        {!modal && <ToastMessages error={error} notice={notice} clearError={() => setError('')} clearNotice={() => setNotice('')} />}

        {page === 'Caja' && (
          <CheckoutScreen
            openShift={openShift}
            busy={busy}
            ticket={ticket}
            onSelectTicket={setTicket}
            ticketSummaries={ticketSummaries}
            lines={lines}
            total={total}
            query={query}
            onQueryChange={setQuery}
            catalogLimit={catalogLimit}
            onCatalogLimitChange={setCatalogLimit}
            catalogFilters={catalogFilters}
            onCatalogFiltersChange={setCatalogFilters}
            allProducts={data.products}
            filtered={filtered}
            productsById={products}
            codes={codes}
            selected={selected}
            onSelectLine={setSelected}
            addPulse={addPulse}
            chargePulse={chargePulse}
            lastSaleChange={lastSale?.change}
            dailyGoal={Number(settings.daily_goal ?? 0)}
            todaySales={data.stats[0]?.today ?? 0}
            searchInputRef={input}
            can={can}
            onScan={scan}
            onAdd={add}
            onPay={pay}
            onOpenModal={(kind) => setModal({ kind })}
            onOpenDiscount={(p) => {
              operationId.current = '';
              setModal({ kind: 'discount', product: p });
            }}
            onNotify={setNotice}
            write={write}
          />
        )}

        <Suspense fallback={<div className="panel-loading" role="status" style={{ padding: '40px', textAlign: 'center' }}>Cargando…</div>}>
          {(page === 'Inventario' || page === 'Surtido' || page === 'Lotes' || page === 'Promociones') && (
            <MasterFilters products={data.products} value={catalogFilters} onChange={setCatalogFilters} search={query} onSearch={setQuery} count={filtered.length} />
          )}
          {page === 'Inventario' && (
            <InventoryWorkspace
              allProducts={data.products}
              aliases={data.aliases}
              onRefresh={refresh}
              products={filtered}
              canCosts={can('costs.view')}
              canEdit={(can('inventory.manage') || can('products.edit')) && can('costs.view')}
              canRestock={can('inventory.manage')}
              expiryCount={data.expiry_alerts[0]?.count ?? 0}
              onNew={() => setModal({ kind: 'product' })}
              onEdit={(product) => setModal({ kind: 'product', product })}
              onRestock={(product) => setModal({ kind: 'restock', product })}
              onLots={(product) => {
                if (product) {
                  setQuery('');
                  setCatalogFilters({ ...emptyFilters(), products: [product.id] });
                }
                setPage('Lotes');
              }}
              onLow={() => setCatalogFilters((current) => ({ ...current, stock: 'low' }))}
            />
          )}
          {page === 'Inventario' && can('inventory.count') && <InventoryCount products={data.products} onRefresh={refresh} />}
          {page === 'Lotes' && can('inventory.view') && <StockPrograms section="lots" data={data} ids={filteredIds} onRefresh={refresh} />}
          {page === 'Promociones' && can('promotions.manage') && <StockPrograms section="promotions" data={data} ids={filteredIds} onRefresh={refresh} />}
          {page === 'Fiado' && (
            <CustomersScreen
              customers={data.customers}
              customerIndex={customerIndex}
              customerBalance={customerBalance}
              customerHistory={customerHistory}
              repayments={data.repayments}
              storeName={settings.store_name ?? 'Mi Tienda'}
              isOwner={user.role === 'owner'}
              busy={busy}
              can={can}
              onAddCustomer={() => setModal({ kind: 'customer' })}
              onEditCustomer={(id) => setModal({ kind: 'customer', customer: id })}
              onRepayCustomer={(id) => setModal({ kind: 'repay', customer: id })}
              onNotice={setNotice}
              onError={setError}
              write={write}
            />
          )}
          {page === 'Movimientos' && <CashMovementsScreen movements={data.movements} onOpenMovement={() => setModal({ kind: 'movement' })} />}
          {page === 'Historial' && (
            <SaleHistoryScreen
              sales={data.sales}
              cuts={data.cuts}
              products={data.products}
              canReports={can('reports.view')}
              onPrint={print}
              onRefund={(id) => {
                operationId.current = '';
                setModal({ kind: 'refund', sale: id });
              }}
            />
          )}
          {page === 'Usuarios' && can('users.manage') && <UsersPanel />}
          {page === 'Pedidos' && (can('purchases.create') || can('inventory.manage')) && <ProcurementPanel data={data} onRefresh={refresh} />}
          {page === 'Surtido' && can('inventory.view') && <BusinessPanel section="inventory" data={data} onRefresh={refresh} filteredProductIds={filteredIds} />}
          {page === 'Reportes' && can('reports.view') && <ReportExplorer data={data} productScope={null} />}
          {page === 'Bitácora' && can('audit.view') && <BusinessPanel section="audit" data={data} onRefresh={refresh} />}
          {page === 'Personalizar' && can('settings.manage') && <BusinessPanel section="customize" data={data} onRefresh={refresh} />}
          {page === 'CFDI' && can('settings.manage') && <FiscalPanel />}
          {page === 'Multicaja' && can('settings.manage') && <NetworkConnection admin />}
          {page === 'Servicios' && can('settings.manage') && <BusinessPanel section="services" data={data} onRefresh={refresh} />}
          {page === 'Respaldos' && can('backup.create') && <BackupCenter />}
          {page === 'Ajustes' && can('settings.manage') && (
            <DeviceSettingsScreen
              settings={settings}
              ports={ports}
              busy={busy}
              userName={user.name}
              onSetPorts={setPorts}
              onError={setError}
              onGoBackups={() => setPage('Respaldos')}
              onLock={lock}
              write={write}
            />
          )}
        </Suspense>

        <footer className="bottom-bar">
          <span>
            <i /> {busy ? 'Guardando…' : 'Listo para el siguiente cliente'}
          </span>
          <span>
            {inputMode === 'touch' ? (
              <>
                Modo táctil activo <b>·</b> Toca un producto para agregar
              </>
            ) : (
              <>
                F1 Buscar <b>·</b> F2 Cobrar <b>·</b> F3 Movimiento <b>·</b> F5–F9 Tickets
              </>
            )}
          </span>
          <strong>
            SUPER MARIO <span>POS</span>
          </strong>
        </footer>
      </main>

      {modal && (
        <AppModal
          modal={modal}
          title={title}
          busy={busy}
          error={error}
          ticket={ticket}
          total={total}
          lines={lines}
          products={data.products}
          customers={data.customers}
          customerIndex={customerIndex}
          settings={settings}
          isOwner={user.role === 'owner'}
          returnFocus={modal.kind === 'pay' || modal.kind === 'credit' ? modalReturnFocus.current : undefined}
          can={can}
          onClose={() => setModal(null)}
          onSubmit={submit}
          write={write}
        />
      )}
    </div>
  );
}

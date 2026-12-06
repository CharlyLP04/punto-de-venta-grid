import type { Dispatch, RefObject, SetStateAction } from 'react';
import {
  Search,
  ShoppingBasket,
  Package,
  Users,
  Plus,
  Minus,
  Trash2,
  X,
  Wallet,
  Coins,
  Star,
  ScanLine,
  ArrowRight,
  Keyboard,
  Check,
  HardDrive,
} from 'lucide-react';
import { money, quantity, linePrice, type Product, type Line } from '../model';
import MasterFilters, { emptyFilters, type CatalogFilters } from '../ui/MasterFilters';
import ArcadeButton, { KbdBadge } from '../ui/ArcadeButton';
import NumberTicker from '../ui/NumberTicker';
import ProductCard, { ProductVisual } from '../ui/ProductCard';

interface CheckoutScreenProps {
  openShift: boolean;
  busy: boolean;
  ticket: number;
  onSelectTicket: (ticket: number) => void;
  ticketSummaries: Map<number, { lines: Line[]; total: number }>;
  lines: Line[];
  total: number;
  query: string;
  onQueryChange: (q: string) => void;
  catalogLimit: number;
  onCatalogLimitChange: Dispatch<SetStateAction<number>>;
  catalogFilters: CatalogFilters;
  onCatalogFiltersChange: Dispatch<SetStateAction<CatalogFilters>>;
  allProducts: Product[];
  filtered: Product[];
  productsById: Map<number, Product>;
  codes: Map<string, Product>;
  selected?: number;
  onSelectLine: (id: number) => void;
  addPulse: { id: number; token: number };
  chargePulse: number;
  lastSaleChange?: number;
  dailyGoal: number;
  todaySales: number;
  searchInputRef: RefObject<HTMLInputElement | null>;
  can: (perm: string) => boolean;
  onScan: (code: string) => void;
  onAdd: (product: Product) => void;
  onPay: (credit?: boolean) => void;
  onOpenModal: (kind: 'common' | 'movement') => void;
  onOpenDiscount: (product: Product) => void;
  onNotify: (msg: string) => void;
  write: (action: Record<string, unknown>, message?: string, requestId?: string) => Promise<boolean>;
}

export default function CheckoutScreen({
  openShift,
  busy,
  ticket,
  onSelectTicket,
  ticketSummaries,
  lines,
  total,
  query,
  onQueryChange,
  catalogLimit,
  onCatalogLimitChange,
  catalogFilters,
  onCatalogFiltersChange,
  allProducts,
  filtered,
  productsById,
  codes,
  selected,
  onSelectLine,
  addPulse,
  chargePulse,
  lastSaleChange,
  dailyGoal,
  todaySales,
  searchInputRef,
  can,
  onScan,
  onAdd,
  onPay,
  onOpenModal,
  onOpenDiscount,
  onNotify,
  write,
}: CheckoutScreenProps) {
  const pageCount = Math.ceil(filtered.length / 36);
  const start = Math.max(0, Math.min(catalogLimit, pageCount * 36) - 36);
  const end = Math.min(catalogLimit, pageCount * 36);

  return (
    <div className="checkout-layout">
      <section className="catalog" aria-label="Productos">
        <div className="counter-heading">
          <div>
            <h1>Nueva venta</h1>
            <p>{openShift ? 'Busca o escanea para agregar a la cuenta.' : 'Abre tu turno para comenzar a vender.'}</p>
          </div>
          <div className="counter-shortcuts" role="group" aria-label="Ver productos">
            <button
              type="button"
              aria-pressed={!catalogFilters.favorites && !catalogFilters.frequent}
              onClick={() => onCatalogFiltersChange((f) => ({ ...f, favorites: false, frequent: false }))}
            >
              Catálogo
            </button>
            <button
              type="button"
              aria-pressed={catalogFilters.frequent}
              onClick={() => onCatalogFiltersChange((f) => ({ ...f, favorites: false, frequent: !f.frequent }))}
            >
              Venta frecuente
            </button>
            <button
              type="button"
              aria-pressed={catalogFilters.favorites}
              onClick={() => onCatalogFiltersChange((f) => ({ ...f, frequent: false, favorites: !f.favorites }))}
            >
              <Star size={15} aria-hidden="true" />
              Favoritos
            </button>
          </div>
        </div>

        <div className="cash-toolbar">
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (codes.has(query.trim())) onScan(query);
              else if (filtered.length === 1) onAdd(filtered[0]);
              else if (query.trim() && filtered.length === 0) {
                onNotify('No hay coincidencias. Revisa los filtros o registra el producto desde Inventario.');
              }
            }}
          >
            <Search size={21} strokeWidth={1.6} />
            <input
              ref={searchInputRef}
              aria-label="Escanear código de barras o buscar producto"
              placeholder="Escanea o busca: leche, huevo, jabón…"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
            />
            {query && (
              <button
                className="search-clear"
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  onQueryChange('');
                  searchInputRef.current?.focus();
                }}
              >
                <X size={16} />
              </button>
            )}
            <KbdBadge>F1</KbdBadge>
            <span className="scanner-ready" title="Lector HID con terminador Enter">
              <ScanLine size={19} />
              <i />
            </span>
          </form>
          {can('sales.create') && can('sales.common') && (
            <button
              className="common-product-trigger"
              type="button"
              disabled={busy || !openShift}
              onClick={() => onOpenModal('common')}
              title="Producto común (Ctrl+P)"
            >
              <Plus size={18} aria-hidden="true" />
              <span>Producto común</span>
            </button>
          )}
          {can('cash.move') && (
            <button
              className="cash-movement-trigger"
              type="button"
              disabled={busy || !openShift}
              onClick={() => onOpenModal('movement')}
              title={openShift ? 'Registrar entrada o salida de efectivo (F3)' : 'Abre un turno para registrar movimientos'}
            >
              <Wallet size={18} aria-hidden="true" />
              <span>Efectivo</span>
              <KbdBadge>F3</KbdBadge>
            </button>
          )}
        </div>

        <MasterFilters
          compact
          products={allProducts}
          value={catalogFilters}
          onChange={onCatalogFiltersChange}
          search={query}
          onSearch={onQueryChange}
          count={filtered.length}
        />

        <div className="catalog-meta">
          <span>
            Productos<b>{filtered.length}</b>
          </span>
          <span>
            <Keyboard size={13} /> Flechas para explorar · Enter para agregar
          </span>
        </div>

        <div className="product-grid" aria-label="Catálogo de productos" aria-busy={busy}>
          {filtered.slice(start, end).map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              disabled={busy}
              pulse={addPulse.id === p.id ? addPulse.token : 0}
              onAdd={onAdd}
            />
          ))}
          {filtered.length > 36 && (
            <nav className="catalog-pagination" aria-label="Páginas del catálogo">
              <button
                type="button"
                disabled={catalogLimit <= 36}
                onClick={() => {
                  onCatalogLimitChange((n) => Math.max(36, n - 36));
                  searchInputRef.current?.closest('.catalog')?.querySelector('.product-grid')?.scrollTo({ top: 0 });
                }}
              >
                Anterior
              </button>
              <span role="status">
                Página {Math.min(catalogLimit / 36, pageCount)} de {pageCount}
              </span>
              <button
                type="button"
                disabled={catalogLimit >= filtered.length}
                onClick={() => {
                  onCatalogLimitChange((n) => n + 36);
                  searchInputRef.current?.closest('.catalog')?.querySelector('.product-grid')?.scrollTo({ top: 0 });
                }}
              >
                Siguiente
              </button>
            </nav>
          )}
          {!filtered.length && (
            <div className="empty">
              <Package size={32} strokeWidth={1.3} />
              <h3>Sin coincidencias con estos filtros</h3>
              <p>Ajusta los criterios o limpia los filtros para ver el catálogo completo.</p>
              <button
                className="light"
                onClick={() => {
                  onCatalogFiltersChange(emptyFilters());
                  onQueryChange('');
                }}
              >
                Ver todos
              </button>
            </div>
          )}
        </div>

        <div className="goal-track">
          <Star size={12} />
          <span>Meta del día {money(dailyGoal)}</span>
          <progress value={todaySales} max={Math.max(1, dailyGoal)} />
        </div>
      </section>

      <aside className="ticket-panel" aria-label={`Ticket ${ticket}`}>
        <div className="ticket-tabs" aria-label="Tickets abiertos">
          <span className="ticket-tab-slider" aria-hidden="true" style={{ transform: `translateX(${(ticket - 1) * 100}%)` }} />
          {[1, 2, 3, 4, 5].map((n) => {
            const summary = ticketSummaries.get(n);
            const entries = summary?.lines ?? [];
            const sum = summary?.total ?? 0;
            return (
              <button
                disabled={busy}
                key={n}
                className={ticket === n ? 'selected' : ''}
                aria-pressed={ticket === n}
                onClick={() => onSelectTicket(n)}
              >
                <span>
                  Ticket {n}
                  {entries.length > 0 && <i />}
                </span>
                <small className="ticket-summary">{entries.length ? `${entries.length} prod. · ${money(sum)}` : 'Vacío'}</small>
                <KbdBadge>{`F${n + 4}`}</KbdBadge>
              </button>
            );
          })}
        </div>

        <div className="ticket-title">
          <div>
            <h2>Venta actual</h2>
            <span>
              {lines.length} {lines.length === 1 ? 'producto' : 'productos'} · Mostrador
            </span>
          </div>
          <span className="ticket-number">Ticket {ticket}</span>
        </div>

        <div className="ticket-lines" tabIndex={0} role="region" aria-label="Productos del ticket">
          {lines.length === 0 ? (
            <div className="empty ticket-empty">
              <span className="basket-relief">
                <ShoppingBasket size={35} strokeWidth={1.3} />
              </span>
              <h3>Agrega el primer producto</h3>
              <p>
                Usa el lector o toca un producto.
                <br />
                Aquí verás lo que lleva tu cliente.
              </p>
              <span className="empty-shortcut">
                <KbdBadge>F1</KbdBadge> Buscar un producto
              </span>
            </div>
          ) : (
            lines.map((l) => {
              const p = productsById.get(l.product)!;
              return (
                <article
                  key={p.id}
                  className={selected === p.id ? 'line picked' : 'line'}
                  tabIndex={0}
                  aria-label={`Seleccionar ${p.name}`}
                  onKeyDown={(e) => {
                    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onSelectLine(p.id);
                    }
                  }}
                  onClick={() => onSelectLine(p.id)}
                >
                  <ProductVisual product={p} compact />
                  <div className="line-detail">
                    <strong>{p.name}</strong>
                    <small>
                      {money(linePrice(p, l))} / {p.unit}
                      {p.common ? ' · Común' : ''}
                    </small>
                    <div className="stepper">
                      <button
                        data-unit={p.unit}
                        disabled={busy || p.unit === 'kg'}
                        aria-label={`Quitar una pieza de ${p.name}`}
                        onClick={() => void write({ type: 'cart', ticket, product: p.id, delta: -1000 })}
                      >
                        <Minus size={12} />
                      </button>
                      <span>
                        {quantity(l.quantity)}
                        {p.unit === 'kg' ? ' kg' : ''}
                      </span>
                      <button
                        data-unit={p.unit}
                        disabled={busy || p.unit === 'kg'}
                        aria-label={`Agregar una pieza de ${p.name}`}
                        onClick={() => void write({ type: 'cart', ticket, product: p.id, delta: 1000 })}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="line-end">
                    {can('sales.create') && !p.common && (
                      <button aria-label={`Cambiar precio de ${p.name}`} onClick={() => onOpenDiscount(p)}>
                        Precio F4
                      </button>
                    )}
                    <b>{money(Math.round((linePrice(p, l) * l.quantity) / 1000))}</b>
                    <button
                      disabled={busy}
                      aria-label={`Eliminar ${p.name}`}
                      onClick={() => void write({ type: 'remove', ticket, product: p.id })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="ticket-bottom" data-empty={!lines.length || undefined}>
          <div className="subtotal">
            <span>Subtotal</span>
            <span>{money(total)}</span>
          </div>
          <small>Precios finales · Comprobante de venta, no CFDI</small>
          <div className="total">
            <span>
              Total <small>MXN</small>
            </span>
            <NumberTicker cents={total} />
          </div>
          <ArcadeButton className="charge" shortcut="F2" pressToken={chargePulse} disabled={busy || !lines.length} onClick={() => onPay()}>
            <Coins size={19} />
            <span>Cobrar ahora</span>
            <ArrowRight size={18} />
          </ArcadeButton>
          <button className="fiar" disabled={busy || !lines.length} onClick={() => onPay(true)}>
            <Users size={16} /> Fiar a un cliente <KbdBadge>F10</KbdBadge>
          </button>
          {lastSaleChange !== undefined ? (
            <p className="last-sale">
              <Check size={14} /> Último cambio <strong>{money(lastSaleChange)}</strong>
            </p>
          ) : (
            <p className="ticket-footnote">
              <HardDrive size={12} /> Tu ticket se guarda automáticamente
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

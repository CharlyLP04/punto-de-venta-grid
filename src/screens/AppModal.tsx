import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { Package, Wallet, ReceiptText, Coins, ShieldCheck, X } from 'lucide-react';
import { linePrice, type Customer, type Line, type Product } from '../model';
import { pcMode } from '../ui/InputMode';
import ArcadeButton from '../ui/ArcadeButton';
import NumberTicker from '../ui/NumberTicker';
import PaymentFields from '../ui/PaymentFields';
import CommonProductFields from '../ui/CommonProductFields';
import BulkFields from '../ui/BulkFields';
import CashCount from '../ui/CashCount';
import IconPicker from '../ui/IconPicker';
import ProductPricing from '../ui/ProductPricing';
import SupervisorApprovalCard from '../ui/SupervisorApprovalCard';

export type Modal = {
  kind: 'common' | 'pay' | 'credit' | 'movement' | 'open' | 'close' | 'customer' | 'product' | 'restock' | 'bulk' | 'repay' | 'discount' | 'refund';
  product?: Product;
  customer?: number;
  code?: string;
  sale?: string;
};

const categories = ['Todo', 'Bebidas', 'Botanas', 'PanaderÃ­a', 'LÃ¡cteos', 'Abarrotes', 'Granel'];

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Amount({ name = 'amount', defaultValue = '', label = 'Importe', step = '0.01' }: { name?: string; defaultValue?: string; label?: string; step?: string }) {
  return (
    <Field label={label}>
      <input name={name} type="number" inputMode="decimal" min="0" max="1000000" step={step} defaultValue={defaultValue} required autoFocus={pcMode()} />
    </Field>
  );
}

function Dialog({
  children,
  onClose,
  title,
  busy,
  error,
  kind,
  returnFocus,
  eyebrow = 'Grid POS',
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
  busy: boolean;
  error: string;
  kind: Modal['kind'];
  returnFocus?: HTMLElement | null;
  eyebrow?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef(returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null));
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      requestAnimationFrame(() => {
        if (document.querySelector('dialog[open]')) return;
        const target = opener.current;
        if (target?.isConnected && !target.matches(':disabled')) target.focus();
        else document.querySelector<HTMLInputElement>('.search input')?.focus();
      });
    };
  }, []);

  useEffect(() => {
    if (!error || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = ref.current?.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
      { duration: 320 },
    );
    return () => animation?.cancel();
  }, [error]);

  const Icon =
    kind === 'pay' || kind === 'credit'
      ? Coins
      : kind === 'movement'
        ? Wallet
        : kind === 'product' || kind === 'restock'
          ? Package
          : kind === 'close'
            ? ReceiptText
            : ShieldCheck;

  return (
    <dialog
      className={`retail-dialog dialog-${kind}`}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      aria-label={title}
    >
      <header>
        <span className="dialog-emblem">
          <Icon size={25} aria-hidden="true" />
        </span>
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        <button type="button" className="icon-button" aria-label="Cerrar" disabled={busy} onClick={onClose}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

interface AppModalProps {
  modal: Modal;
  title: string;
  busy: boolean;
  error: string;
  ticket: number;
  total: number;
  lines: Line[];
  products: Product[];
  customers: Customer[];
  customerIndex: Map<number, Customer>;
  settings: Record<string, string>;
  isOwner: boolean;
  returnFocus?: HTMLElement | null;
  can: (perm: string) => boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  write: (action: Record<string, unknown>, message?: string, requestId?: string) => Promise<boolean>;
}

export default function AppModal({
  modal,
  title,
  busy,
  error,
  ticket,
  total,
  lines,
  products,
  customers,
  customerIndex,
  settings,
  isOwner,
  returnFocus,
  can,
  onClose,
  onSubmit,
  write,
}: AppModalProps) {
  const editingCustomer = modal.customer ? customerIndex.get(modal.customer) : undefined;
  const hasActiveCustomers = customers.some((c) => c.enabled !== 0);

  return (
    <Dialog returnFocus={returnFocus} kind={modal.kind} title={title} busy={busy} error={error} onClose={onClose}>
      <form onSubmit={onSubmit} key={`${modal.kind}-${modal.product?.id ?? ''}-${modal.customer ?? ''}`}>
        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}
        {(modal.kind === 'pay' || modal.kind === 'credit') && (
          <div className="payment-total">
            <small>Total del ticket {ticket}</small>
            <NumberTicker cents={total} />
          </div>
        )}
        {(modal.kind === 'pay' || modal.kind === 'credit') && (
          <PaymentFields total={total} customers={customers} allowCredit={can('credit.use')} creditOnly={modal.kind === 'credit'} />
        )}
        {modal.kind === 'common' && <CommonProductFields canCosts={can('costs.view')} />}
        {modal.kind === 'bulk' && (
          <BulkFields
            product={modal.product!}
            existing={lines.find((l) => l.product === modal.product!.id)?.quantity ?? 0}
            override={lines.find((l) => l.product === modal.product!.id)?.override_price ?? null}
          />
        )}
        {['open', 'repay'].includes(modal.kind) && (
          <Amount label={modal.kind === 'open' ? 'Fondo inicial de caja' : 'Abono recibido en efectivo'} />
        )}
        {modal.kind === 'close' && <CashCount soundEnabled={settings.sound === '1'} />}
        {modal.kind === 'movement' && (
          <>
            <fieldset className="movement-direction">
              <legend>Movimiento del cajÃ³n</legend>
              <label>
                <input type="radio" name="direction" value="out" defaultChecked />
                Salida / pago
              </label>
              <label>
                <input type="radio" name="direction" value="in" />
                Entrada de efectivo
              </label>
            </fieldset>
            <Amount />
            <Field label="Proveedor, motivo y folio">
              <input name="note" maxLength={200} placeholder="Bimbo Â· Nota 1842" required />
            </Field>
          </>
        )}
        {modal.kind === 'customer' && (
          <>
            {editingCustomer && (
              <div className="field">
                <span>Estado</span>
                <small>{editingCustomer.enabled === 0 ? 'Cliente archivado (historial conservado)' : 'Cliente activo'}</small>
              </div>
            )}
            <Field label="Nombre o apodo">
              <input
                name="name"
                maxLength={120}
                required
                autoFocus={pcMode()}
                defaultValue={editingCustomer?.name}
                placeholder="DoÃ±a Mary Â· Casa verde"
              />
            </Field>
            <Field label="TelÃ©fono">
              <input
                name="phone"
                defaultValue={editingCustomer?.phone}
                type="tel"
                maxLength={12}
                inputMode="numeric"
                pattern="([0-9]{10}|52[0-9]{10})?"
                title="10 dÃ­gitos o 52 seguido de 10 dÃ­gitos"
              />
              <small>Opcional: 10 dÃ­gitos de MÃ©xico, con o sin 52.</small>
            </Field>
            <Field label="Correo">
              <input name="email" type="email" maxLength={120} defaultValue={editingCustomer?.email} />
            </Field>
            <Field label="DirecciÃ³n">
              <input name="address" maxLength={300} defaultValue={editingCustomer?.address} />
            </Field>
            <Amount label="LÃ­mite de crÃ©dito" defaultValue={String((editingCustomer?.credit_limit ?? 50000) / 100)} />
            <label className="check-row">
              <input name="credit_enabled" type="checkbox" defaultChecked={editingCustomer ? !!editingCustomer.credit_enabled : true} />
              Permitir compras fiadas
            </label>
          </>
        )}
        {modal.kind === 'product' && (
          <>
            <Field label="CÃ³digo de barras o cÃ³digo interno">
              <input name="code" defaultValue={modal.product?.code ?? modal.code ?? ''} maxLength={64} required autoFocus={pcMode()} />
            </Field>
            <Field label="Nombre del producto">
              <input name="name" maxLength={120} defaultValue={modal.product?.name ?? ''} required />
            </Field>
            <div className="form-pair">
              <Field label="CategorÃ­a">
                <select name="category" defaultValue={modal.product?.category}>
                  {[...new Set([...categories.slice(1), ...products.map((p) => p.category)])].sort().map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Unidad">
                <select name="unit" defaultValue={modal.product?.unit ?? 'pieza'} disabled={!!modal.product && !can('inventory.count')}>
                  <option value="pieza">Pieza</option>
                  <option value="kg">Kilogramo</option>
                </select>
              </Field>
            </div>
            <IconPicker product={modal.product} products={products} />
            <ProductPricing product={modal.product} />
            <p className="muted">
              Los productos nuevos se crean sin existencias. Registra la mercancÃ­a desde Inventario. Solo se puede corregir la unidad antes del primer
              movimiento y con permiso de conteo. La cantidad numÃ©rica se conserva: confirma si representa piezas o kilos; no se convierte
              automÃ¡ticamente.
            </p>
          </>
        )}
        {modal.kind === 'restock' && (
          <>
            <p>{modal.product!.name}</p>
            <Amount label={`Cantidad en ${modal.product!.unit}`} step={modal.product!.unit === 'kg' ? '0.001' : '1'} />
            <Field label="Proveedor o motivo">
              <input name="note" placeholder="Entrada inicial / proveedor y folio" required />
            </Field>
          </>
        )}
        {(modal.kind === 'discount' || modal.kind === 'refund') && (
          <>
            <p>{modal.kind === 'discount' ? modal.product?.name : 'Se devolverÃ¡ la venta completa. Indica si la mercancÃ­a puede volver a venderse.'}</p>
            <SupervisorApprovalCard
              key={`${modal.kind}-${modal.product?.id ?? modal.sale}`}
              discount={modal.kind === 'discount'}
              regular={
                modal.product
                  ? linePrice(modal.product, lines.find((l) => l.product === modal.product?.id) ?? { ticket, product: modal.product.id, quantity: 1000, override_price: null, reason: null })
                  : undefined
              }
              required={!can(modal.kind === 'discount' ? 'sales.discount' : 'sales.refund')}
              error={error}
            />
            {modal.kind === 'refund' && (
              <label className="field">
                <span>Destino de toda la mercancÃ­a</span>
                <select name="return_destination" required defaultValue="">
                  <option value="" disabled>
                    Selecciona despuÃ©s de revisar los productos
                  </option>
                  <option value="stock">Regresar a inventario vendible</option>
                  <option value="loss">Registrar como merma, no volver a vender</option>
                </select>
              </label>
            )}
            {modal.kind === 'refund' && (
              <label className="check-row">
                <input name="card_refunded" type="checkbox" />
                Si hubo tarjeta, transferencia, vale o cheque, ya resolvÃ­ el reembolso externo
              </label>
            )}
          </>
        )}
        <ArcadeButton
          type="submit"
          className="modal-submit"
          variant={modal.kind === 'close' ? 'danger' : modal.kind === 'pay' ? 'success' : 'primary'}
          shortcut="Enter"
          disabled={busy || (modal.kind === 'credit' && !hasActiveCustomers)}
        >
          {busy
            ? 'Guardandoâ€¦'
            : modal.kind === 'pay'
              ? 'Confirmar cobro'
              : modal.kind === 'credit'
                ? 'Confirmar fiado'
                : modal.kind === 'close'
                  ? 'Guardar conteo y cerrar turno'
                  : modal.kind === 'common'
                    ? 'Agregar al ticket'
                    : 'Guardar'}
        </ArcadeButton>
        {modal.kind === 'customer' && editingCustomer && isOwner && (
          <button
            type="button"
            className="light danger-action"
            disabled={busy}
            onClick={() => {
              const reactivate = editingCustomer.enabled === 0;
              if (
                !window.confirm(
                  reactivate
                    ? `Â¿Reactivar al cliente "${editingCustomer.name}"?`
                    : `Â¿Archivar al cliente "${editingCustomer.name}"? Se conservarÃ¡ todo su historial de ventas y abonos.`,
                )
              ) {
                return;
              }
              void write(
                { type: 'archive_customer', id: editingCustomer.id, enabled: reactivate },
                reactivate ? 'Cliente reactivado' : 'Cliente archivado',
              ).then((ok) => {
                if (ok) onClose();
              });
            }}
          >
            {editingCustomer.enabled === 0 ? 'Reactivar cliente' : 'Archivar cliente'}
          </button>
        )}
      </form>
    </Dialog>
  );
}

import { useState } from 'react';
import { invoke } from '../api';
import { money, type Customer, type Snapshot } from '../model';
import CustomerHistory from '../ui/CustomerHistory';
import { copyStatement, statementText } from '../management/statements';
import { openWhatsApp } from '../management/whatsapp';

const emptyCustomerHistory: Snapshot['ledger'] = [];

interface CustomersScreenProps {
  customers: Customer[];
  customerIndex: Map<number, Customer>;
  customerBalance: number;
  customerHistory: Map<number, Snapshot['ledger']>;
  repayments: Snapshot['repayments'];
  storeName: string;
  isOwner: boolean;
  busy: boolean;
  can: (perm: string) => boolean;
  onAddCustomer: () => void;
  onEditCustomer: (id: number) => void;
  onRepayCustomer: (id: number) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  write: (action: Record<string, unknown>, message?: string, requestId?: string) => Promise<boolean>;
}

export default function CustomersScreen({
  customers,
  customerIndex,
  customerBalance,
  customerHistory,
  repayments,
  storeName,
  isOwner,
  busy,
  can,
  onAddCustomer,
  onEditCustomer,
  onRepayCustomer,
  onNotice,
  onError,
  write,
}: CustomersScreenProps) {
  const [showArchived, setShowArchived] = useState(false);
  const active = customers.filter((c) => c.enabled !== 0);
  const archived = customers.filter((c) => c.enabled === 0);
  const effectiveShowArchived = showArchived && archived.length > 0;
  const visible = effectiveShowArchived ? archived : active;

  return (
    <section className="panel customer-workspace">
      <div className="section-head">
        <div>
          <h2>Fiado y abonos</h2>
          <p>Por cobrar: {money(customerBalance)}</p>
        </div>
        <div className="section-head-actions">
          {archived.length > 0 && (
            <button
              type="button"
              className="light"
              aria-pressed={effectiveShowArchived}
              onClick={() => setShowArchived((v) => !v)}
            >
              {effectiveShowArchived ? `Activos (${active.length})` : `Archivados (${archived.length})`}
            </button>
          )}
          {can('customers.manage') && (
            <button className="primary" onClick={onAddCustomer}>
              Agregar cliente
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="calm-empty">
          {showArchived ? 'No hay clientes archivados.' : 'Agrega tu primer cliente para llevar su cuenta de fiado y abonos.'}
        </p>
      ) : (
        <div className="customer-grid">
          {visible.map((c) => {
            const isArchived = c.enabled === 0;
            const ratio = c.credit_limit > 0 ? c.balance / c.credit_limit : 1;
            const meterState = c.credit_limit <= 0 || ratio >= 0.8 ? 'danger' : ratio >= 0.5 ? 'warning' : 'healthy';
            return (
              <article className={`customer ${isArchived ? 'customer-archived' : ''}`} key={c.id}>
                <div className="avatar">{c.name.slice(0, 2).toUpperCase()}</div>
                <h3>{c.name}</h3>
                <small>{c.phone || 'Sin teléfono'}</small>
                <strong>{money(c.balance)}</strong>
                <small>{isArchived ? 'Archivado · historial conservado' : c.credit_enabled ? `Límite: ${money(c.credit_limit)}` : 'Fiado desactivado'}</small>
                {can('customers.manage') && (
                  <button className="light" onClick={() => onEditCustomer(c.id)}>
                    Editar cliente
                  </button>
                )}
                <div className={`credit-meter ${meterState}`}>
                  <progress
                    aria-label={`Crédito utilizado por ${c.name}`}
                    value={Math.min(c.balance, Math.max(1, c.credit_limit))}
                    max={Math.max(1, c.credit_limit)}
                  />
                  <small>
                    {c.credit_limit > 0
                      ? `${Math.round(ratio * 100)}% utilizado · Disponible ${money(Math.max(0, c.credit_limit - c.balance))}`
                      : 'Sin límite de crédito autorizado'}
                  </small>
                </div>
                {!isArchived ? (
                  <>
                    <button
                      className="light"
                      disabled={!c.phone}
                      onClick={() => openWhatsApp(c.phone, statementText(c, storeName)).catch((e) => onError(String(e)))}
                    >
                      Abrir WhatsApp
                    </button>
                    {can('credit.repay') && (
                      <button className="light" disabled={busy || !c.balance} onClick={() => onRepayCustomer(c.id)}>
                        Registrar abono
                      </button>
                    )}
                    <button
                      className="light"
                      onClick={() =>
                        copyStatement(c, storeName)
                          .then(() => onNotice('Mensaje copiado. Pégalo en WhatsApp para revisarlo y enviarlo.'))
                          .catch((e) => onError(String(e)))
                      }
                    >
                      Copiar mensaje para WhatsApp
                    </button>
                  </>
                ) : (
                  isOwner && (
                    <button
                      type="button"
                      className="light"
                      disabled={busy}
                      onClick={() => {
                        if (!window.confirm(`¿Reactivar al cliente "${c.name}"?`)) return;
                        void write({ type: 'archive_customer', id: c.id, enabled: true }, 'Cliente reactivado');
                      }}
                    >
                      Reactivar cliente
                    </button>
                  )
                )}
                <CustomerHistory entries={customerHistory.get(c.id) ?? emptyCustomerHistory} />
              </article>
            );
          })}
        </div>
      )}

      {!!repayments.length && (
        <>
          <h3>Comprobantes de abono</h3>
          {repayments.map((r) => (
            <div className="record" key={r.id}>
              <span>
                {customerIndex.get(r.customer)?.name ?? `Cliente #${r.customer}`}
                <small>
                  Anterior {money(r.previous_balance)} · Abono {money(r.amount)} · Saldo {money(r.balance)}
                </small>
              </span>
              {can('receipt.print') && (
                <button
                  className="light"
                  onClick={() =>
                    invoke('print_repayment', { id: r.id })
                      .then(() => onNotice('Comprobante enviado'))
                      .catch((e) => onError(String(e)))
                  }
                >
                  Imprimir
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}

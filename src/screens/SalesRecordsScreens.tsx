import { CashMovements, CashCuts } from '../ui/CashRecords';
import SaleHistory from '../management/SaleHistory';
import type { Product, Snapshot } from '../model';

export function CashMovementsScreen({
  movements,
  onOpenMovement,
}: {
  movements: Snapshot['movements'];
  onOpenMovement: () => void;
}) {
  return (
    <section className="panel cash-movements-workspace">
      <div className="section-head">
        <h2>Entradas y salidas de efectivo</h2>
        <button className="primary" onClick={onOpenMovement}>
          Registrar movimiento <kbd>F3</kbd>
        </button>
      </div>
      <CashMovements entries={movements} />
    </section>
  );
}

export function SaleHistoryScreen({
  sales,
  cuts,
  products,
  canReports,
  onPrint,
  onRefund,
}: {
  sales: Snapshot['sales'];
  cuts: Snapshot['cuts'];
  products: Product[];
  canReports: boolean;
  onPrint: (id: string, reprint?: boolean) => Promise<void>;
  onRefund: (saleId: string) => void;
}) {
  return (
    <section className="history-workspace">
      <SaleHistory revision={sales} products={products} onPrint={onPrint} onRefund={onRefund} />
      {canReports && (
        <>
          <h2 className="mt">Cortes de caja</h2>
          <CashCuts entries={cuts} />
        </>
      )}
    </section>
  );
}

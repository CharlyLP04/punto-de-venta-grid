import ContinuousRestock from './ContinuousRestock';
import CatalogImport from '../ui/CatalogImport';
import {useMemo,useState} from 'react';
import {Package,Plus,LayoutGrid,List,ArrowDownUp,Pencil,Layers,Wallet,TrendingUp,PackagePlus,CalendarDays,BarChart3} from 'lucide-react';
import {money,quantity,type Product} from '../model';
import {ProductVisual} from '../ui/ProductCard';
import {useInputMode} from '../ui/InputMode';
type Sort='name'|'price'|'cost'|'stock'|'margin';
const collator=new Intl.Collator('es-MX');
const margin=(p:Product)=>p.cost_known!==0&&p.price>0?(p.price-p.cost)/p.price*100:null;
function Margin({p}:{p:Product}){const value=margin(p);return <span className={`margin-badge ${value===null?'':value>30?'good':value>=15?'low':'stock-empty'}`}>{value===null?'Sin costo confirmado':`${value.toFixed(1)}%`}</span>;}
function Stock({p}:{p:Product}){const state=p.stock<=0?'stock-empty':p.stock<=p.minimum?'low':'good';return <div className={`stock-health ${state}`}><span>{quantity(p.stock)} {p.unit} · {state==='stock-empty'?'Agotado':state==='low'?'Por surtir':'Disponible'}</span><progress aria-label={`Existencias de ${p.name} frente al objetivo`} max={Math.max(1,p.target,p.stock)} value={Math.max(0,p.stock)}/><small>Objetivo: {quantity(p.target)} {p.unit}</small></div>;}
export default function InventoryWorkspace({allProducts,aliases,onRefresh,products,canCosts,canEdit,canRestock,expiryCount,onNew,onEdit,onRestock,onLots,onLow}:{allProducts:Product[];aliases:{code:string;product:number}[];onRefresh:()=>Promise<void>;products:Product[];canCosts:boolean;canEdit:boolean;canRestock:boolean;expiryCount:number;onNew:()=>void;onEdit:(p:Product)=>void;onRestock:(p:Product)=>void;onLots:(product?:Product)=>void;onLow:()=>void}){
 const {unknownCosts,invalidUnits}=useMemo(()=>{const unknownCosts:Product[]=[],invalidUnits:Product[]=[];for(const p of products){if(p.cost_known===0)unknownCosts.push(p);if(p.unit==='pieza'&&p.physical_stock%1000!==0)invalidUnits.push(p);}return {unknownCosts,invalidUnits};},[products]);
 const [receiving,setReceiving]=useState(false);const {mode}=useInputMode();const [preferred,setPreferred]=useState<'table'|'grid'|null>(null);const view=preferred??(mode==='touch'?'grid':'table');
 const [sort,setSort]=useState<Sort>('name');const [descending,setDescending]=useState(false);const [limit,setLimit]=useState(80);
 const ordered=useMemo(()=>[...products].sort((a,b)=>{const key=!canCosts&&(sort==='cost'||sort==='margin')?'name':sort;const diff=key==='name'?collator.compare(a.name,b.name):key==='margin'?(margin(a)??-Infinity)-(margin(b)??-Infinity):a[key]-b[key];return (descending?-1:1)*(diff||a.id-b.id);}),[products,sort,descending,canCosts]);
 const metrics=useMemo(()=>{const v={cost:0,retail:0,low:0,healthy:0,warning:0,empty:0};for(const p of products){v.cost+=p.cost_known===0?0:Math.round(p.cost*p.physical_stock/1000);v.retail+=Math.round(p.price*p.stock/1000);v.low+=Number(p.stock<=p.minimum);v.healthy+=Number(p.stock>p.minimum&&p.stock>0);v.warning+=Number(p.stock>0&&p.stock<=p.minimum);v.empty+=Number(p.stock<=0);}return v;},[products]);
 const visibleProducts=useMemo(()=>ordered.slice(0,limit),[ordered,limit]);
 function order(key:Sort){if(sort===key)setDescending(v=>!v);else{setSort(key);setDescending(false);}setLimit(80);}
 const actions=(p:Product)=><div className="inventory-actions">{canEdit&&<button type="button" className="inventory-action action-edit" onClick={()=>onEdit(p)} aria-label={`Editar ${p.name}`}><Pencil size={16} aria-hidden="true"/>Editar</button>}{canRestock&&<button type="button" className="inventory-action action-restock" onClick={()=>onRestock(p)} aria-label={`Registrar entrada de ${p.name}`}><Plus size={16} aria-hidden="true"/>Entrada</button>}<button type="button" className="inventory-action action-lots" onClick={()=>onLots(p)}><Layers size={16} aria-hidden="true"/>Lotes</button></div>;
 const cols:[Sort,string][]=[['name','Producto'],['price','Venta'],...(canCosts?[['cost','Costo'],['margin','Margen %']] as [Sort,string][]:[]),['stock','Existencias']];
  return <section className="inventory-workspace">
    <article className="panel inventory-products-panel">
      <div className="section-head">
        <div>
          <h2>Productos</h2>
          <small className="section-subtitle">
            {products.length} {products.length===1?'producto':'productos'}
            {metrics.low>0 && ` · ${metrics.low} por surtir`}
            {canCosts && metrics.cost>0 && ` · ${money(metrics.cost)} inversión física`}
          </small>
        </div>
        <div className="section-head-actions">
          {canRestock&&<button type="button" className="light" onClick={()=>setReceiving(true)}><Plus size={18}/>Entrada continua</button>}
          {canEdit&&<button type="button" className="primary" onClick={onNew}><Plus size={18} aria-hidden="true"/>Nuevo producto</button>}
        </div>
      </div>
      <div className="inventory-toolbar">
        <div role="group" aria-label="Vista del inventario">
          <button aria-pressed={view==='table'} onClick={()=>setPreferred('table')}><List size={18} aria-hidden="true"/>Tabla</button>
          <button aria-pressed={view==='grid'} onClick={()=>setPreferred('grid')}><LayoutGrid size={18} aria-hidden="true"/>Tarjetas</button>
        </div>
        <label>Ordenar<select value={sort} onChange={e=>{setSort(e.target.value as Sort);setLimit(80);}}>{cols.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>
        <button onClick={()=>setDescending(v=>!v)} aria-label="Invertir orden"><ArrowDownUp size={18} aria-hidden="true"/>{descending?'Descendente':'Ascendente'}</button>
      </div>

      {view==='table'?<div className="inventory-table-scroll" tabIndex={0} role="region" aria-label="Tabla de inventario"><table><thead><tr>{cols.map(([key,label])=><th key={key} scope="col" aria-sort={sort===key?(descending?'descending':'ascending'):'none'}><button onClick={()=>order(key)}>{label}{sort===key?(descending?' ↓':' ↑'):''}</button></th>)}<th scope="col">Acciones</th></tr></thead><tbody>{visibleProducts.map(p=><tr key={p.id}><td><div className="inventory-product"><ProductVisual product={p} compact/><span><strong>{p.name}</strong><small>{p.code} · {p.category}</small></span></div></td><td>{money(p.price)}</td>{canCosts&&<><td>{p.cost_known===0?'Sin confirmar':money(p.cost)}</td><td><Margin p={p}/></td></>}<td><Stock p={p}/></td><td>{actions(p)}</td></tr>)}</tbody></table></div>:<div className="warehouse-grid">{visibleProducts.map(p=><article key={p.id}><div className="inventory-product"><ProductVisual product={p} compact/><span><h3>{p.name}</h3><small>{p.code} · {p.category}</small></span></div><div className="inventory-prices"><strong>{money(p.price)}</strong>{canCosts&&<small>Costo {p.cost_known===0?'Sin confirmar':money(p.cost)} · Margen <Margin p={p}/></small>}</div><Stock p={p}/>{actions(p)}</article>)}</div>}
      {!products.length&&<p className="calm-empty">No hay productos con estos filtros.</p>}
      {ordered.length>limit&&<button className="light catalog-load-more" onClick={()=>setLimit(v=>v+80)}>Mostrar más · {Math.min(limit,ordered.length)} de {ordered.length}</button>}
    </article>

    <details className="panel inventory-summary-drawer">
      <summary className="inventory-summary-toggle">
        <span className="summary-toggle-icon" aria-hidden="true"><BarChart3 size={18}/></span>
        <div className="summary-toggle-copy">
          <strong>Resumen de inventario y valuación financiera</strong>
          <span>{products.length} productos{canCosts ? ` · ${money(metrics.cost)} costo estimado · ${money(metrics.retail)} valor venta` : ''} · {metrics.low} por surtir</span>
        </div>
      </summary>
      <div className="summary-drawer-content">
        {canCosts&&unknownCosts.length>0&&<p className="alert warning" role="status">{unknownCosts.length} productos sin costo confirmado. La inversión mostrada es parcial; usa Editar para registrar el costo real.</p>}
        {invalidUnits.length>0&&<details className="catalog-quality" open><summary>Revisar unidad y existencias · {invalidUnits.length} productos</summary><p>Estos productos figuran por pieza con fracciones. Si se venden por kilo, corrige la unidad antes de su primer movimiento. Si son piezas, cuenta la mercancía y usa el conteo físico de esta página. No se redondean cantidades automáticamente.</p>{invalidUnits.map(p=><div key={p.id} className="record"><span>{p.name} · {quantity(p.physical_stock)} piezas</span>{canEdit&&<button className="light" onClick={()=>onEdit(p)}>Revisar producto</button>}</div>)}</details>}
        <div className="inventory-metrics">
          <article className="metric-card metric-products"><div className="metric-icon-wrap"><Package aria-hidden="true"/></div><small>Productos filtrados</small><strong>{products.length}</strong><span>En catálogo activo</span></article>
          {canCosts&&<article className="metric-card metric-cost"><div className="metric-icon-wrap"><Wallet aria-hidden="true"/></div><small>Inversión física</small><strong>{money(metrics.cost)}</strong><span>{unknownCosts.length?'Parcial: faltan costos':'Incluye mercancía vencida'}</span></article>}
          <article className="metric-card metric-retail"><div className="metric-icon-wrap"><TrendingUp aria-hidden="true"/></div><small>Venta disponible</small><strong>{money(metrics.retail)}</strong><span>A precio de lista, sin descuentos</span></article>
          <button type="button" onClick={onLow} className={`metric-card metric-button metric-low ${metrics.low>0?'has-action':''}`}><div className="metric-icon-wrap"><PackagePlus aria-hidden="true"/></div><small>Por surtir</small><strong>{metrics.low}</strong><span>Filtrar mínimos y agotados</span></button>
          <button type="button" onClick={()=>onLots()} className={`metric-card metric-button metric-lots ${expiryCount>0?'has-alert':''}`}><div className="metric-icon-wrap"><CalendarDays aria-hidden="true"/></div><small>Lotes por revisar</small><strong>{expiryCount}</strong><span>Total de la tienda</span></button>
        </div>
        <div className="inventory-health" aria-label="Salud del inventario filtrado">
          <div className="health-track" aria-hidden="true">{[['good',metrics.healthy],['low',metrics.warning],['stock-empty',metrics.empty]].map(([state,count])=>Number(count)>0&&<i key={state} className={String(state)} style={{width:`${Number(count)/Math.max(1,products.length)*100}%`}}/>)}</div>
          <div className="health-legend">{[['good','Disponibles',metrics.healthy],['low','Por surtir',metrics.warning],['stock-empty','Agotados',metrics.empty]].map(([state,label,count])=><span key={state}><i className={String(state)} aria-hidden="true"/>{label}<b>{count}</b></span>)}</div>
        </div>
        {canCosts&&<details className="inventory-notes"><summary>Cómo leer los valores</summary><p>La inversión incluye mercancía vencida. El valor de venta usa precio de lista y existencias disponibles. El margen es (venta − costo) ÷ venta; no incluye gastos, descuentos ni impuestos. Los filtros maestros se aplican al catálogo y sus valores; la alerta de lotes corresponde a toda la tienda.</p></details>}
      </div>
    </details>

    {canEdit&&<CatalogImport onRefresh={onRefresh}/>}
    {receiving&&<ContinuousRestock products={allProducts} aliases={aliases} onRefresh={onRefresh} onClose={()=>setReceiving(false)}/>}
  </section>;
}

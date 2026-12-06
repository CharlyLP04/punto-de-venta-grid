import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// UI tests use a simulated IPC bridge. Native transaction tests run separately in Rust.
async function login(page:Page,permissions:string[]|null=null,theme='light',mode='pc') {
  await page.addInitScript(({permissions,theme,mode})=>{
    const w=window as any;
    w.isTauri=true;w.auditCalls=[];
    let fiscalReady=false;
    let common:any[]=[];let lines:any[]=[];let next=1;
    let customers=[
      {id:1,name:'Doña Mary',phone:'5512345678',email:'',address:'',credit_limit:50000,balance:0,enabled:1,credit_enabled:1},
      {id:2,name:'Don Pepe',phone:'5587654321',email:'',address:'',credit_limit:50000,balance:1500,enabled:1,credit_enabled:1},
    ];
    const products=Array.from({length:1309},(_,i)=>({id:i+1,name:'Producto '+i,code:'TEST'+i,category:'Abarrotes',icon:'auto',price:2300,cost:1200,cost_known:1,unit:'pieza',stock:16000,physical_stock:16000,expired_stock:0,minimum:3000,target:12000,wholesale_quantity:0,wholesale_price:0,favorite:0,promotion_price:null}));
    const user={id:1,name:'Prueba',role:permissions===null?'owner':'custom',permissions:permissions??[]};
    w.__TAURI_INTERNALS__={invoke:async(command:string,args:any)=>{
      if(command==='connection_call'){command=args.command;args=args.args;}
      if(command==='connection_status')return {remote:false,name:'Caja principal'};
      w.auditCalls.push({command,args});
      if(command==='auth_status')return {setup:false,profiles:[{...user,username:'test'}]};
      if(command==='login')return {token:'test',user,idleMinutes:15};
      if(command==='backup_center')return {error:'',files:[{name:'tienda-manual-20261013.sqlite',modified:1760371200,bytes:245760},{name:'tienda-auto-20261012.sqlite',modified:1760284800,bytes:241664}],directory:'C:\\Respaldos',hours:'24',keep:'0',last:'0'};
      if(command==='sale_history')return {entries:[{id:'18815aec-0000',total:4600,created:'2026-10-13T13:22:20',cashier:'Prueba',customer:'Mostrador',payment:'cash',refunded:false,print_status:'sent',receipt:{change:400,items:[{name:'Producto 0',quantity:2000,unit:'pieza',price:2300,subtotal:4600}]}},{id:'e0a20d55-0000',total:6800,created:'2026-10-10T18:27:34',cashier:'Prueba',customer:'Don Pepe',payment:'credit',refunded:false,print_status:'none',receipt:{items:[{name:'Producto 1',quantity:1000,unit:'pieza',price:2300,subtotal:2300},{name:'Producto 2',quantity:2000,unit:'pieza',price:2250,subtotal:4500}]}}],total:2,page:0,cashiers:[{id:1,name:'Prueba'}]};
      if(command==='procurement_list')return {suppliers:[{id:1,name:'Bimbo',phone:'2381234567',email:'',notes:'Entrega martes y viernes',enabled:1,pending:1},{id:2,name:'Coca-Cola',phone:'2387654321',email:'',notes:'Preventa lunes',enabled:1,pending:0}],orders:[]};
      if(command==='users_list')return {users:[{id:1,username:'charly',name:'Charlydev',role:'owner',permissions:'[]',enabled:1,discount_limit:0}]};
      if(command==='network_registers')return [];
      if(command==='management'&&args.section==='inventory')return {aliases:[],combos:[],orders:[{id:1,name:'ARIZONA MANGO 570ML',stock:1000,suggested:3000},{id:2,name:'AVENA SUELTA',stock:60,suggested:3940},{id:3,name:'Aceite Patrona 1L',stock:4000,suggested:12000}],purchases:[]};
      if(command==='management'&&args.section==='audit')return {events:[{id:1,event:JSON.stringify({type:'customize',operation:{type:'customize'},actor_name:'Charlydev'}),created:new Date().toISOString(),user:'charly'},{id:2,event:JSON.stringify({type:'login.success',actor_name:'Charlydev'}),created:new Date().toISOString(),user:'charly'}]};
      if(command==='advanced_list')return {rows:[{id:1,product:1,name:'Producto 0',code:'LOTE-1',expires:'2026-12-10',quantity:5000,unit:'pieza',days:5}]};
      if(command==='filtered_report')return {top:[{name:'Producto 0',unit:'pieza',quantity:2000,total:4600}],revenue:4600,cost:2400,losses:0,missing:0,sales:1,refunds:0,entries:[],cashiers:[{id:1,name:'Prueba'}],hours:[{hour:'10',tickets:1}],methods:[{name:'Efectivo',tickets:1,received:4600}]};
      if(command==='catalog_preview')return {items:[{code:'IMPORT01',name:'Importado',category:'Abarrotes',unit:'pieza',price:2500,cost:null}],report:{created:1,updated:0,skipped:0,errors:new TextDecoder().decode(new Uint8Array(args.bytes)).includes('BAD')?[{row:2,message:'Código repetido en el archivo'}]:[]}};
      if(command==='catalog_apply')return {created:1,updated:0,skipped:0,errors:[]};
      if(command==='checkout'){
        const picked=lines.filter(l=>l.ticket===args.ticket);
        const total=picked.reduce((s,l)=>{const p=products.find(x=>x.id===l.product)??common.find(x=>x.id===l.product);return s+Math.round((l.override_price??p.price)*l.quantity/1000);},0);
        const cash=args.tender?.cash??total;
        lines=lines.filter(l=>l.ticket!==args.ticket);
        return {id:'sale-checkout',total,change:Math.max(0,(args.received??cash)-cash),payment:'cash',items:[]};
      }
      if(command==='fiscal'){
        if(args.action==='list')return {ready:fiscalReady,sales:[{id:'sale-test',total:11600,created:'2026-10-13'}],documents:[]};
        if(args.action==='credentials'){fiscalReady=true;return {ready:true};}
        if(args.action==='sale')return {payment:'cash',total:11600,items:[{name:'Servicio',unit:'pieza',subtotal:11600}]};
        if(args.action==='draft')return {id:'draft-test',payload:{Receiver:args.input.receiver,Items:args.input.items}};
        if(args.action==='stamp')return {Id:'remote-test'};
      }

      if(command==='mutate'){
        const a=args.action;
        if(a.type==='cart'){
          const cur=lines.find(l=>l.ticket===a.ticket&&l.product===a.product);
          if(cur){cur.quantity+=a.delta;if(cur.quantity<=0)lines=lines.filter(l=>!(l.ticket===a.ticket&&l.product===a.product));}
          else if(a.delta>0){lines=lines.concat({ticket:a.ticket,product:a.product,quantity:a.delta,override_price:null,reason:null});}
        }
        if(a.type==='archive_customer'){
          const target=customers.find(c=>c.id===a.id);
          if(target&&!a.enabled&&target.balance!==0)throw new Error('No se puede archivar un cliente con saldo pendiente');
          customers=customers.map(c=>c.id===a.id?{...c,enabled:a.enabled?1:0}:c);
        }
        if(a.type==='common'){
          const id=-(next++);
          common=common.concat({id,name:a.name,price:a.price,cost:a.cost??0,cost_known:a.cost===null?0:1,unit:'pieza',category:'Productos comunes',icon:'auto',code:'',stock:0,physical_stock:0,minimum:0,target:0,wholesale_quantity:0,wholesale_price:0,promotion_price:null,common:1});
          lines=lines.concat({ticket:a.ticket,product:id,quantity:a.quantity,override_price:null,reason:null});
        }
        return {};
      }
      if(command==='snapshot')return {
        products,
        common_products:common,lines,customers,sales:[],frequencies:[],aliases:[],repayments:[],movements:[],ledger:[{id:1,customer:1,amount:-500,note:'Abono en efectivo',created:'2026-10-13'}],shift:[{id:1,created:new Date().toISOString(),user_id:1,cashier:'Prueba'}],cuts:[],settings:[{key:'store_name',value:'Tienda de prueba'},{key:'sound',value:'0'}],stats:[{today:0,tickets:0}],pending:[{count:0}],expiry_alerts:[{count:0}],
      };
      return [];
    }};
    localStorage.setItem('grid_kiosk_theme',theme);
    localStorage.setItem('grid_input_mode_v1',mode);
  },{permissions,theme,mode});
  await page.goto('/');
  await page.getByRole('button',{name:/Prueba/}).click();
  await page.locator('input[name=password]').fill('test-password');
  await page.getByRole('button',{name:'Entrar',exact:false}).click();
  await expect(page.getByRole('button',{name:/^Filtros/})).toBeVisible();
}

test('producto común: acceso con Ctrl+P, importe, guardado y aislamiento del catálogo',async({page})=>{
  await login(page);
  await page.keyboard.press('Control+p');
  const dialog=page.getByRole('dialog',{name:'Producto común'});
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Descripción').fill('Dulces sueltos');
  await dialog.getByLabel('Cantidad',{exact:true}).fill('2.5');
  await dialog.getByLabel('Precio unitario ($)',{exact:true}).fill('12');
  await expect(dialog.getByRole('status')).toContainText('$30.00');
  await dialog.getByRole('button',{name:/Agregar al ticket/}).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.ticket-lines')).toContainText('Dulces sueltos');
  await expect(page.locator('.total .number-ticker')).toHaveAttribute('aria-label','$30.00');
  expect(await page.evaluate(()=>(window as any).auditCalls.find((c:any)=>c.command==='mutate').args.action)).toEqual({type:'common',ticket:1,name:'Dulces sueltos',quantity:2500,price:1200,cost:null});
  await expect(page.locator('.product-grid')).not.toContainText('Dulces sueltos');
});

test('el permiso restringe botón y atajo de producto común',async({page})=>{
  await login(page,['sales.create','shifts.open','shifts.close']);
  await expect(page.getByRole('button',{name:'Producto común',exact:true})).toHaveCount(0);
  await page.keyboard.press('Control+p');
  await expect(page.getByRole('dialog',{name:'Producto común'})).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText('No tienes permiso');
});

test('filtros paginados y desmontados al cerrar',async({page})=>{
  await login(page);
  await expect(page.locator('.master-options input')).toHaveCount(0);
  await page.getByRole('button',{name:/^Filtros/}).click();
  await expect(page.locator('.master-options input')).toHaveCount(40);
  await page.locator('.master-options input').first().check();
  await page.getByRole('navigation',{name:'Páginas de productos para filtrar'}).getByRole('button',{name:'Siguiente'}).click();
  await expect(page.locator('.master-options input')).toHaveCount(40);
  await page.keyboard.press('Escape');
  await expect(page.locator('.master-options input')).toHaveCount(0);
  await page.getByRole('button',{name:/^Filtros/}).click();
  await page.getByRole('navigation',{name:'Páginas de productos para filtrar'}).getByRole('button',{name:'Anterior'}).click();
  await expect(page.locator('.master-options input').first()).toBeChecked();
});

for(const theme of ['light','dark'])for(const mode of ['pc','touch']) {
  test(`Caja legible a 1050x720: ${theme}, ${mode}`,async({page},testInfo)=>{
    await login(page,null,theme,mode);
    await page.waitForTimeout(600);
    await page.screenshot({path:testInfo.outputPath('caja.png')});
    const bounds=await page.locator('.product-card').first().evaluate(e=>({card:e.getBoundingClientRect().bottom,area:e.parentElement!.getBoundingClientRect().bottom}));
    expect(bounds.card).toBeLessThanOrEqual(bounds.area);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(1050);
    await expect(page.getByText('DEMO',{exact:true})).toHaveCount(0);
    const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))}))).toEqual([]);
  });
}


test('importación: vista previa y confirmación antes de guardar',async({page},testInfo)=>{
 await login(page);
 await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Productos',exact:true}).click();
 await expect(page.locator('.inventory-table-scroll')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('productos.png')});
 await page.getByText('Importar productos desde Excel o CSV',{exact:true}).click();
 await page.locator('input[type=file]').setInputFiles({name:'prueba.csv',mimeType:'text/csv',buffer:Buffer.from('OK')});
 await expect(page.getByText('1 nuevos · 0 actualizados · 0 sin cambios')).toBeVisible();
 expect(await page.evaluate(()=>(window as any).auditCalls.filter((c:any)=>c.command==='catalog_apply').length)).toBe(0);
 await page.getByRole('button',{name:'Confirmar importación de 1 productos'}).click();
 await expect(page.getByRole('status').filter({hasText:'Listo: 1 nuevos'})).toBeVisible();
});
test('importación: errores bloquean la confirmación',async({page})=>{
 await login(page);
 await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Productos',exact:true}).click();
 await page.getByText('Importar productos desde Excel o CSV',{exact:true}).click();
 await page.locator('input[type=file]').setInputFiles({name:'prueba.csv',mimeType:'text/csv',buffer:Buffer.from('BAD')});
 await expect(page.getByText('Fila 2: Código repetido en el archivo')).toBeVisible();
 await expect(page.getByRole('button',{name:/Confirmar importación/})).toHaveCount(0);
});
test('CFDI: revisión y credenciales de prueba antes del envío',async({page})=>{
 await login(page);
 await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Ventas',exact:true}).click();
 await page.locator('button[data-section="CFDI"]').click();
 await page.getByLabel('Venta pagada').selectOption('sale-test');
 await page.getByLabel('RFC del receptor').fill('URE180429TM6');
 await page.getByLabel('Razón social exacta').fill('UNIVERSIDAD ROBOTICA ESPAÑOLA');
 await page.getByLabel('Régimen fiscal (clave)').fill('601');
 await page.getByLabel('Código postal fiscal').fill('86991');
 await page.getByLabel('Uso CFDI (clave)').fill('G03');
 await page.getByLabel('Código postal de expedición').fill('78000');
 await page.getByLabel('Clave SAT de producto (8 dígitos)').fill('01010101');
 await page.getByLabel('Impuesto incluido en precio').selectOption('iva16');
 await page.getByRole('button',{name:'Revisar factura',exact:true}).click();
 const send=page.getByRole('button',{name:'Enviar a Facturama · solo pruebas'});
 await expect(send).toBeDisabled();
 await page.getByLabel('Usuario API de pruebas').fill('test-api');
 await page.getByLabel('Contraseña API de pruebas').fill('test-secret');
 await page.getByRole('button',{name:'Conectar pruebas'}).click();
 await expect(send).toBeEnabled();
 await send.click();
 await expect(page.getByRole('status').filter({hasText:'Facturama confirmó el comprobante de prueba.'})).toBeVisible();
});

test('pantalla de acceso limpia: monograma de iniciales, sin elementos arcade y multicaja no invasiva',async({page},testInfo)=>{
 await page.addInitScript(()=>{
  localStorage.setItem('grid_kiosk_theme','dark');
  const w=window as any;
  w.isTauri=true;
  w.__TAURI_INTERNALS__={invoke:async(command:string,args:any)=>{
   if(command==='connection_call'){command=args.command;args=args.args;}
   if(command==='connection_status')return {remote:false,name:'Caja principal'};
   if(command==='auth_status')return {setup:false,profiles:[{id:1,username:'charly',name:'Charlydev',role:'owner',permissions:[]}]};
   return [];
  }};
 });
 await page.goto('/');
 const choice=page.getByRole('button',{name:/Charlydev/});
 await expect(choice).toBeVisible();
 await expect(choice.locator('.profile-monogram')).toHaveText('CH');
 await expect(page.getByRole('button',{name:'Entrar',exact:false})).toBeVisible();
 const multicaja=page.locator('.kiosk-network-wrapper .network-settings');
 await expect(multicaja).toBeVisible();
 await expect(multicaja).not.toHaveAttribute('open');
 const loginDarkAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(loginDarkAxe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))}))).toEqual([]);
 await page.waitForTimeout(200);
 await page.screenshot({path:testInfo.outputPath('login-dark.png')});
 await page.getByRole('switch',{name:/Modo/}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 const loginLightAxe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
 expect(loginLightAxe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))}))).toEqual([]);
 await page.waitForTimeout(200);
 await page.screenshot({path:testInfo.outputPath('login-light.png')});
});

test('tema y acento de tienda se conservan entre login y sesión',async({page},testInfo)=>{
 await page.addInitScript(()=>{
  localStorage.setItem('grid_kiosk_theme','light');
  localStorage.setItem('grid_theme_user_1','light');
  const w=window as any;
  w.isTauri=true;
  w.__TAURI_INTERNALS__={invoke:async(command:string,args:any)=>{
   if(command==='connection_call'){command=args.command;args=args.args;}
   if(command==='connection_status')return {remote:false,name:'Caja principal'};
   if(command==='auth_status')return {setup:false,profiles:[{id:1,username:'test',name:'Prueba',role:'owner',permissions:[]}]};
   if(command==='login')return {token:'test',user:{id:1,name:'Prueba',role:'owner',permissions:[]},idleMinutes:15};
   if(command==='snapshot')return {products:[],common_products:[],lines:[],customers:[],sales:[],frequencies:[],aliases:[],repayments:[],movements:[],ledger:[],shift:[{id:1,created:new Date().toISOString(),user_id:1,cashier:'Prueba'}],cuts:[],settings:[{key:'store_name',value:'Tienda'},{key:'accent',value:'rose'}],stats:[{today:0,tickets:0}],pending:[{count:0}],expiry_alerts:[{count:0}]};
   return [];
  }};
 });
 await page.goto('/');
 await page.getByRole('switch',{name:'Modo claro activo'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await page.getByRole('button',{name:/Prueba/}).click();
 await page.locator('input[name=password]').fill('test-password');
 await page.getByRole('button',{name:'Entrar',exact:false}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await expect(page.locator('html')).toHaveAttribute('data-accent','rose');
 await page.locator('.sidebar-account').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await expect(page.locator('html')).toHaveAttribute('data-accent','rose');
 await page.waitForTimeout(150);
 await page.screenshot({path:testInfo.outputPath('login-accent-dark.png')});
 await page.getByRole('switch',{name:'Modo oscuro activo'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await page.getByRole('button',{name:/Prueba/}).click();
 await page.locator('input[name=password]').fill('test-password');
 await page.getByRole('button',{name:'Entrar',exact:false}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});

test('clientes: archivar y reactivar solo para administrador sin perder historial',async({page},testInfo)=>{
  await login(page);
  page.on('dialog',d=>d.accept());
  await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Clientes',exact:true}).click();
  await expect(page.getByText('Doña Mary')).toBeVisible();
  await page.waitForTimeout(350);
  await page.screenshot({path:testInfo.outputPath('clientes.png')});
  await page.locator('.customer').filter({hasText:'Doña Mary'}).getByRole('button',{name:'Editar cliente'}).click();
  const dialog=page.getByRole('dialog',{name:'Editar vecino'});
  await dialog.getByRole('button',{name:'Archivar cliente'}).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('.customer')).toHaveCount(1);
  await page.getByRole('button',{name:'Archivados (1)'}).click();
  await expect(page.getByText('Doña Mary')).toBeVisible();
  await page.getByRole('button',{name:'Reactivar cliente'}).click();
  await expect(page.locator('.customer')).toHaveCount(2);

  // Cajero con customers.manage pero sin rol owner no ve Archivar cliente
  const staffPage=await page.context().newPage();
  await login(staffPage,['customers.manage','credit.use','credit.repay','sales.create']);
  await staffPage.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Clientes',exact:true}).click();
  await staffPage.locator('.customer').filter({hasText:'Doña Mary'}).getByRole('button',{name:'Editar cliente'}).click();
  await expect(staffPage.getByRole('dialog',{name:'Editar vecino'}).getByRole('button',{name:'Archivar cliente'})).toHaveCount(0);
  await staffPage.close();
});

test('cobro en efectivo y diálogo de corte Z',async({page},testInfo)=>{
  await login(page);
  await page.locator('.sale-product-card').first().click();
  await page.getByRole('button',{name:/Cobrar ahora/}).click();
  const payDialog=page.getByRole('dialog',{name:'Cobrar ticket'});
  await expect(payDialog).toBeVisible();
  await payDialog.getByLabel('Efectivo recibido (MXN)').fill('50');
  await expect(payDialog.locator('.change')).toContainText('$27.00');
  await payDialog.getByRole('button',{name:/Confirmar cobro/}).click();
  await expect(payDialog).not.toBeVisible();
  await expect(page.getByRole('status').filter({hasText:'Cambio $27.00'})).toBeVisible();

  await page.getByRole('button',{name:/Turno #1/}).click();
  const closeDialog=page.getByRole('dialog',{name:'Arqueo y corte Z'});
  await expect(closeDialog).toBeVisible();
  await expect(closeDialog.getByRole('button',{name:/Guardar conteo y cerrar turno/})).toBeVisible();
  await closeDialog.getByRole('button',{name:'Cerrar',exact:true}).click();

  await page.getByRole('switch',{name:/Modo .* activo/}).click();
  await page.locator('.sale-product-card').first().click();
  const ticketLineEnd=page.locator('.ticket-lines .line .line-end').first();
  await expect(ticketLineEnd).toBeVisible();
  const scrollOverflow=await page.evaluate(()=>document.documentElement.scrollHeight-window.innerHeight);
  expect(scrollOverflow).toBeLessThanOrEqual(2);
  await ticketLineEnd.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('ticket-dark.png')});

  await page.setViewportSize({width:1366,height:820});
  await page.waitForTimeout(200);
  const desktopScrollOverflow=await page.evaluate(()=>document.documentElement.scrollHeight-window.innerHeight);
  expect(desktopScrollOverflow).toBeLessThanOrEqual(2);
  await page.screenshot({path:testInfo.outputPath('caja-desktop-dark.png')});
  await page.setViewportSize({width:1050,height:720});

  await page.getByRole('button',{name:'Producto común'}).click();
  const commonDialog=page.getByRole('dialog',{name:'Producto común'});
  await expect(commonDialog).toBeVisible();
  await page.waitForTimeout(180);
  await page.screenshot({path:testInfo.outputPath('modal-comun-dark.png')});
  await commonDialog.getByRole('button',{name:'Cerrar',exact:true}).click();

  await page.locator('.cash-movement-trigger').click();
  const movementDialog=page.getByRole('dialog',{name:'Movimiento de efectivo'});
  await expect(movementDialog).toBeVisible();
  await page.waitForTimeout(180);
  await page.screenshot({path:testInfo.outputPath('modal-efectivo-dark.png')});
  await movementDialog.getByRole('button',{name:'Cerrar',exact:true}).click();

  await page.getByRole('button',{name:/Turno #1/}).click();
  const darkCloseDialog=page.getByRole('dialog',{name:'Arqueo y corte Z'});
  await expect(darkCloseDialog).toBeVisible();
  await page.waitForTimeout(180);
  await page.screenshot({path:testInfo.outputPath('modal-corte-z-dark.png')});
  await darkCloseDialog.getByRole('button',{name:'Cerrar',exact:true}).click();

  await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Productos',exact:true}).click();
  await expect(page.locator('.inventory-table-scroll')).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('productos-dark.png')});

  await page.locator('.inventory-summary-drawer').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({path:testInfo.outputPath('resumen-inventario-dark.png')});

  await page.getByRole('button',{name:/^Pedidos/}).click();
  await expect(page.getByRole('heading',{name:'Preparar pedido'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('pedidos-dark.png')});
  await page.locator('.supplier-brand-picker').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({path:testInfo.outputPath('pedidos-marcas-dark.png')});

  await page.getByRole('button',{name:/Qué hace falta/}).click();
  await expect(page.getByRole('heading',{name:'Pedido sugerido'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('surtimiento-dark.png')});

  await page.getByRole('button',{name:/Caducidades/}).click();
  await expect(page.locator('.lot-metrics')).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('caducidades-dark.png')});

  await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Clientes',exact:true}).click();
  await expect(page.locator('.customer')).toHaveCount(2);
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('clientes-dark.png')});

  await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Ventas',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Tickets de venta'})).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('historial-dark.png')});
  await page.getByRole('button',{name:'Ver productos'}).first().click();
  await expect(page.locator('.ticket-preview-drawer')).toBeVisible();
  await page.waitForTimeout(180);
  await page.screenshot({path:testInfo.outputPath('historial-expandido-dark.png')});
  await page.getByRole('button',{name:'Resultados'}).click();
  await expect(page.getByRole('heading',{name:'Resumen de ventas'})).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('ventas-dark.png')});

  await page.getByRole('navigation',{name:'Áreas principales'}).getByRole('button',{name:'Administración',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Apariencia de la caja'})).toBeVisible();
  await page.waitForTimeout(250);
  await page.screenshot({path:testInfo.outputPath('personalizar-dark.png')});
  await page.locator('.color-options').scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await page.screenshot({path:testInfo.outputPath('color-options-dark.png')});

  await page.getByRole('button',{name:'Respaldos'}).click();
  await expect(page.getByRole('heading',{name:'Copias de seguridad'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('respaldos-dark.png')});

  await page.getByRole('button',{name:'Equipo y permisos'}).click();
  await expect(page.getByRole('heading',{name:'Equipo de la tienda'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('equipo-dark.png')});

  await page.getByRole('button',{name:'Dispositivos y sonido'}).click();
  await expect(page.getByRole('heading',{name:'Modo de uso'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('dispositivos-dark.png')});

  await page.getByRole('button',{name:'Bitácora'}).click();
  await expect(page.getByRole('heading',{name:'Qué pasó en tu tienda'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('bitacora-dark.png')});

  await page.getByRole('button',{name:'Multicaja'}).click();
  await expect(page.getByRole('heading',{name:'Red local y terminales Multicaja'})).toBeVisible();
  await page.waitForTimeout(200);
  await page.screenshot({path:testInfo.outputPath('multicaja-dark.png')});
});

test('modo táctil: oculta atajos, agranda controles y muestra teclado numérico al cobrar',async({page},testInfo)=>{
  await login(page,null,'dark','touch');
  await page.setViewportSize({width:1440,height:900});
  await expect(page.locator('html')).toHaveAttribute('data-input-mode','touch');
  await expect(page.locator('.kbd-badge').first()).toBeHidden();
  await expect(page.locator('.bottom-bar')).toContainText('Modo táctil activo');
  const firstCard=page.locator('.sale-product-card').first();
  await expect(firstCard.locator('.sale-product-category')).toBeVisible();
  await expect(firstCard.locator('.sale-product-name')).toBeVisible();
  await expect(firstCard.locator('.sale-product-footer')).toBeVisible();
  const cardBox=await firstCard.boundingBox();
  const catBox=await firstCard.locator('.sale-product-category').boundingBox();
  const nameBox=await firstCard.locator('.sale-product-name').boundingBox();
  const footerBox=await firstCard.locator('.sale-product-footer').boundingBox();
  expect(catBox?.height).toBeGreaterThanOrEqual(12);
  expect(nameBox?.height).toBeGreaterThanOrEqual(16);
  expect(footerBox?.height).toBeGreaterThanOrEqual(16);
  expect(catBox!.y+catBox!.height).toBeLessThanOrEqual(nameBox!.y+1);
  expect(nameBox!.y+nameBox!.height).toBeLessThanOrEqual(footerBox!.y+1);
  expect(footerBox!.y+footerBox!.height).toBeLessThanOrEqual(cardBox!.y+cardBox!.height+1);
  await page.waitForTimeout(150);
  await page.screenshot({path:testInfo.outputPath('caja-desktop-touch.png')});
  await firstCard.click();
  const stepperBox=await page.locator('.stepper button').first().boundingBox();
  expect(stepperBox?.height).toBeGreaterThanOrEqual(42);
  await page.getByRole('button',{name:/Cobrar ahora/}).click();
  const payDialog=page.getByRole('dialog',{name:'Cobrar ticket'});
  await expect(payDialog).toBeVisible();
  const keypad=payDialog.getByRole('group',{name:'Teclado numérico táctil'});
  await expect(keypad).toBeVisible();
  await keypad.getByRole('button',{name:'1',exact:true}).click();
  await keypad.getByRole('button',{name:'0',exact:true}).click();
  await keypad.getByRole('button',{name:'0',exact:true}).click();
  await expect(payDialog.getByLabel('Efectivo recibido (MXN)')).toHaveValue('100');
  await page.waitForTimeout(150);
  await page.screenshot({path:testInfo.outputPath('modal-cobro-touch.png')});
});

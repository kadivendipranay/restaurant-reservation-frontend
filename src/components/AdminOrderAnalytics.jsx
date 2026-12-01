import { ShoppingBag, Package, ClipboardCheck, ChefHat, Utensils, Truck, CheckCircle2, XCircle, ArrowDown, Banknote } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import '../styles/AdminOrderAnalytics.css';

const STATUS = [
  ['PLACED', 'New orders', Package, '#a66b17'],
  ['CONFIRMED', 'Confirmed', ClipboardCheck, '#2563eb'],
  ['PREPARING', 'Preparing', ChefHat, '#c2410c'],
  ['READY', 'Ready', Utensils, '#0f766e'],
  ['OUT_FOR_DELIVERY', 'Out for delivery', Truck, '#0369a1'],
  ['COMPLETED', 'Completed', CheckCircle2, '#16803c'],
  ['CANCELLED', 'Cancelled', XCircle, '#be123c'],
];
const money = value => new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'}).format(value);
const number = value => Number.isFinite(value) && value >= 0 ? value : 0;
const percent = (value, total) => total > 0 ? value / total * 100 : 0;

function Panel({title, description, children}) {
  return <article className="aoa-panel"><h3>{title}</h3><p className="aoa-description">{description}</p>{children}</article>;
}
function FlowNode({label, count, color, Icon}) {
  return <div className="aoa-flow-node" style={{'--tone':color}}><Icon size={20} aria-hidden="true"/><span>{label}</span>{count !== undefined && <strong>{count}</strong>}</div>;
}
function Arrow(){return <ArrowDown className="aoa-arrow" size={20} aria-hidden="true"/>;}

export default function AdminOrderAnalytics({stats, loading=false, error=''}) {
  const total = number(stats?.totalOrders);
  const data = STATUS.map(([key,name,Icon,color]) => ({key,name,Icon,color,value:number(stats?.statusCounts?.[key])}));
  const cards = [{key:'ALL',name:'All orders',Icon:ShoppingBag,color:'#103b2d',value:total}, ...data];
  const collected = number(stats?.collectedAmount);
  const pending = number(stats?.pendingAmount);
  const collectedPercent = percent(collected,collected+pending);
  const valid = stats && Number.isFinite(stats.totalOrders) && STATUS.every(([key]) => Number.isFinite(stats.statusCounts?.[key]));
  return <section className="aoa-section" aria-labelledby="aoa-heading" aria-busy={loading}>
    <header className="aoa-header"><span>RESERVEDINE · BUSINESS INTELLIGENCE</span><h2 id="aoa-heading">Order Analytics</h2><p>Restaurant-wide order activity, payment collection and operational workflow.</p></header>
    {error ? <p className="aoa-error" role="alert">{error}</p> : loading && !valid ? <p role="status">Loading order analytics…</p> : !valid ? <p role="status">Order statistics are unavailable.</p> : <>
      <div className="aoa-status-grid">{cards.map(({key,name,Icon,color,value}) => <article key={key} className="aoa-status-card" style={{'--tone':color}}><div className="aoa-card-top"><span className="aoa-icon"><Icon size={24} aria-hidden="true"/></span><span>{percent(value,total).toFixed(1)}%</span></div><p>{name}</p><strong>{value}</strong><div className="aoa-track" aria-hidden="true"><div style={{width:`${Math.min(100,percent(value,total))}%`}}/></div></article>)}</div>
      <div className="aoa-chart-grid">
        <Panel title="Order status distribution" description="Share of orders in each current status.">
          <div className="aoa-donut">{data.some(item=>item.value>0) ? <><ResponsiveContainer width="100%" height={260}><PieChart><Pie data={data.filter(item=>item.value>0)} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="86%" paddingAngle={2} stroke="none" isAnimationActive={false}>{data.filter(item=>item.value>0).map(item=><Cell key={item.key} fill={item.color}/>)}</Pie><Tooltip formatter={(value,name)=>[`${value} orders (${percent(value,total).toFixed(1)}%)`,name]}/></PieChart></ResponsiveContainer><div className="aoa-center"><strong>{total}</strong><span>Total orders</span></div></> : <p className="aoa-empty">No orders yet</p>}</div>
          <div className="aoa-legend">{data.map(item=><div key={item.key}><i style={{background:item.color}}/><span>{item.name}</span><strong>{item.value}</strong><small>{percent(item.value,total).toFixed(1)}%</small></div>)}</div>
        </Panel>
        <Panel title="Orders by status" description="Compare current order volumes across all seven statuses.">
          <ResponsiveContainer width="100%" height={340}><BarChart data={data} layout="vertical" margin={{left:5,right:15,top:10,bottom:10}}><CartesianGrid stroke="#e8decb" strokeDasharray="3 3" horizontal={false}/><XAxis type="number" allowDecimals={false} domain={[0,Math.max(1,...data.map(item=>item.value))]}/><YAxis type="category" dataKey="name" width={105} tick={{fontSize:11}}/><Tooltip cursor={{fill:'#103b2d0a'}} formatter={value=>[`${value} (${percent(value,total).toFixed(1)}%)`,'Orders']}/><Bar dataKey="value" radius={[0,5,5,0]} isAnimationActive={false}>{data.map(item=><Cell key={item.key} fill={item.color}/>)}</Bar></BarChart></ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Order lifecycle" description="Allowed operational workflow. Counts represent current status, not historical transitions.">
        <div className="aoa-flow">
          {data.slice(0,4).map(item=><div className="aoa-flow-stage" key={item.key}><FlowNode label={item.name} count={item.value} color={item.color} Icon={item.Icon}/><Arrow/></div>)}
          <div className="aoa-branches"><div><span>Dine-in / Takeaway</span><FlowNode label="Ready for handover" color="#0f766e" Icon={Utensils}/></div><div><span>Delivery only</span><FlowNode label="Out for delivery" count={data[4].value} color={data[4].color} Icon={Truck}/></div></div>
          <Arrow/><FlowNode label="Record cash payment" color="#a66b17" Icon={Banknote}/><Arrow/><FlowNode label="Completed" count={data[5].value} color={data[5].color} Icon={CheckCircle2}/>
          <aside className="aoa-cancel-branch"><FlowNode label="Cancelled" count={data[6].value} color={data[6].color} Icon={XCircle}/><p>Admin cancellation is allowed from Placed, Confirmed, Preparing or Ready only while payment is pending.</p></aside>
        </div>
      </Panel>
      <Panel title="Payment collection" description="Recorded payments and outstanding amounts for non-cancelled pending orders.">
        <div className="aoa-revenue"><div><span>Collected revenue</span><strong>{money(collected)}</strong></div><div><span>Pending payments</span><strong>{money(pending)}</strong></div></div>
        {collected+pending>0 ? <><div className="aoa-revenue-track" aria-hidden="true"><div style={{width:`${collectedPercent}%`}}/></div><p className="aoa-description">{collectedPercent.toFixed(1)}% collected · {(100-collectedPercent).toFixed(1)}% pending</p></> : <p className="aoa-description">No recorded or pending payments.</p>}
      </Panel>
      {loading && <p role="status" className="aoa-description">Refreshing statistics…</p>}
    </>}
  </section>;
}

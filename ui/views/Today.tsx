"use client";

import { ACTION_RANK, HOUR, alertState, aqiCategory, eventMeta, fmtAlertSpan, fmtHourRange, fmtSpeed, fmtTemp, hoursBetween, maxOf, pollenRows, relativeDay, startOfLocalDay, uvBand } from "../core.ts";
import type { GearItem } from "../core.ts";
import { Ribbon, WeekAhead } from "../charts.tsx";
import { Button, Piece, Scene, SourceNote } from "../kit.tsx";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";
import { PowerPanel } from "../DataPower.tsx";
import { ActivityPanel } from "../Activity.tsx";
import { FindingRows, Outfit, SourceList, Windows } from "./TodayDetails.tsx";
export { FindingRows, SourceList } from "./TodayDetails.tsx";

/** Exact mountain strip from reference board B, with actual data over it. */
export function Hero() {
  const { today, place, saved, worldStatus, world, open } = useStore();
  const h = today.hero, units = saved.prefs.units;
  const unavailable = worldStatus === "loading" ? "Checking weather…" : worldStatus === "unavailable" ? "Weather unavailable" : null;
  return <section className="vr-weather" aria-label="Current weather">
    <Scene name={place.coastal ? "wave-curl" : "sunset-hood"} className="vr-weather-art" alt="" />
    <div className="vr-weather-shade" />
    <div className="vr-weather-content">
      <button type="button" className="vr-place" aria-label={`Place: ${place.name}. Change place`} onClick={() => open({ kind: "place" })}>{place.name}{place.region ? <span>, {place.region === "Oregon" ? "OR" : place.region}</span> : null}<Icon name="pin" size={16} /></button>
      <div className="vr-weather-reading">
        <div><h1 aria-label={`${fmtTemp(h.tempC, units, true)}, ${h.condition.label}`}>{fmtTemp(h.tempC, units)}</h1><span className="vr-condition"><Icon name={h.condition.icon} size={22} />{world.weather ? h.condition.label : "No current forecast"}</span></div>
        <div className="vr-weather-aside"><strong>H {fmtTemp(h.highC, units)} <span>L {fmtTemp(h.lowC, units)}</span></strong><span>{h.feelsC != null ? `Feels like ${fmtTemp(h.feelsC, units)}` : "Feels-like unavailable"}</span><small>{unavailable ?? h.whenLabel}</small></div>
      </div>
    </div>
  </section>;
}

function TodayPlan() {
  const { today, place, world, saved, open, go } = useStore();
  const g=today.clothingGroups, every=g?[...g.wear,...g.carry,...g.optional,...g.skip]:[];
  const umbrella=every.find(i=>i.icon==="umbrella"), shoes=g?.wear.find(i=>i.icon==="shoe"||i.icon==="boot");
  const wear=g?.wear.filter(i=>i!==umbrella&&i!==shoes)??[], carry=g?.carry.filter(i=>i!==umbrella)??[];
  const names=(items:GearItem[])=>items.slice(0,2).map((i,k)=>k?i.label.charAt(0).toLowerCase()+i.label.slice(1):i.label).join(" + ");
  const unknown=world.weather?"Open your packing list":"Waiting for the forecast";
  const rows=[
    {title:"Wear",picture:"item-wear",icon:"coat",text:names(wear)||unknown,item:wear[0]},
    {title:"Umbrella",picture:"item-umbrella",icon:"umbrella",text:umbrella?.reason??unknown,item:umbrella},
    {title:"Shoes",picture:"item-shoes",icon:"shoe",text:shoes?.label??unknown,item:shoes},
    {title:"Carry",picture:"item-carry",icon:"bag",text:names(carry)||unknown,item:carry[0]},
  ];
  const sun=today.sunToday?.windows[0]??today.sunTomorrow?.windows[0]??null;
  const sunLabel=sun?`${relativeDay(sun.start,world.now,place.zone)==="Today"?"":relativeDay(sun.start,world.now,place.zone)+" "}${fmtHourRange(sun.start,sun.end,place.zone)}`:!today.sunToday||today.sunToday.missing?"No data":"None expected";
  const rain=today.ribbon[0]?.precipProb;
  const lead=today.lead&&ACTION_RANK[today.lead.action]>=ACTION_RANK["extra-caution"]?today.lead:null;
  return <section className="vr-plan-card" aria-label="Today's plan">
    <header><Icon name="bag" size={23}/><div><h2>Today&apos;s Plan</h2><p>{lead?`Watch for: ${lead.headline}`:world.weather?"Wear & carry for the hours ahead." : "Your recommendations will appear here."}</p></div></header>
    <div className="vr-gear-rows">{rows.map(r=><button type="button" key={r.title} onClick={()=>r.item?open({kind:"item",item:r.item}):world.weather?go("plan"):go("more")}>
      <Piece name={r.picture} size={44} fallback={<Icon name={r.icon} size={33}/>}/><span><strong>{r.title}</strong><small>{r.text}</small></span><Icon name="chevron-right" size={17}/>
    </button>)}</div>
    <dl className="vr-three-stats"><div><Icon name="sun" size={22}/><dt>Sun window</dt><dd>{sunLabel}</dd></div><div><Icon name="wind" size={22}/><dt>Wind</dt><dd>{today.hero.windKmh!=null?fmtSpeed(today.hero.windKmh,saved.prefs.units):"No data"}</dd></div><div><Icon name="drop" size={22}/><dt>Precip</dt><dd>{rain!=null?`${Math.round(rain)}% this hour`:"No data"}</dd></div></dl>
  </section>;
}

function EnvironmentTiles() {
  const {world,at,place,go}=useStore();
  const aqi=world.air?.current.usAqi??null,cat=aqi==null?null:aqiCategory(aqi);
  const day=startOfLocalDay(at,place.zone), uv=world.weather?maxOf(hoursBetween(world.weather,day,day+24*HOUR),h=>h.uv):null;
  const pollen=pollenRows(world.pollen,at).filter(r=>r.value!=null),pm=world.air?.current.pm25??null;
  const smoke=world.alerts.alerts.some(a=>/smoke|air quality/i.test(a.event)&&alertState(a,world.now)!=="ended");
  const tiles=[
    {icon:"leaf",label:"Air quality",value:aqi==null?"No data":String(Math.round(aqi)),detail:cat?`${cat.label} · AQI`:"Unavailable",hue:"teal"},
    {icon:"sun",label:"UV",value:uv==null?"No data":String(Math.round(uv)),detail:uv==null?"Unavailable":`${uvBand(uv).label} · peak`,hue:"gold"},
    {icon:"pollen",label:"Pollen",value:pollen.length?`${pollen.length} taxa`:"No data",detail:pollen.length?"Model counts":world.pollenCoverage==="out-of-coverage"?"Not covered here":"Currently unavailable",hue:"pink"},
    {icon:"smoke",label:"Smoke",value:smoke?"Advisory":pm==null?"No data":String(Math.round(pm*10)/10),detail:pm==null?"Unavailable":"PM2.5 µg/m³",hue:"teal"},
  ];
  return <div className="vr-environment" role="group" aria-label="At a glance">{tiles.map(t=><button type="button" key={t.label} className={`vr-environment-tile vr-hue-${t.hue}`} onClick={()=>go("guard")}><Icon name={t.icon} size={26}/><strong>{t.label}</strong><b>{t.value}</b><small>{t.detail}</small></button>)}</div>;
}

function Brief() {
  const {today,go,saved}=useStore();
  return <button type="button" className="vr-daily-insight" onClick={()=>go("guide")}><Icon name="guide" size={26}/><span><strong>{saved.name ? `Daily insight for ${saved.name}` : "Today’s Insight"}</strong><b>{today.brief.headline}</b><small>{today.brief.sentences[0]??"Check conditions and prepare for your day."}</small></span><Icon name="chevron-right" size={18}/></button>;
}

function OfficialNotices() {
  const {today,world,open,go}=useStore();
  const notices=[...today.tray.active,...today.tray.upcoming];
  return <section className={`vr-notices${notices.length?" has-notices":""}`} aria-label="Official alerts">
    {notices.length?notices.slice(0,3).map(a=><button type="button" key={a.id} onClick={()=>open({kind:"alert",alert:a})}><Icon name={eventMeta(a.event).icon} size={24}/><span><strong>{a.event}</strong><small>{fmtAlertSpan(a,world)}</small></span><Icon name="chevron-right" size={18}/></button>):<button type="button" onClick={()=>go("guard")}><Icon name="guard" size={24}/><span><strong>{today.tray.headline}</strong><small>{today.tray.detail}</small></span><Icon name="chevron-right" size={18}/></button>}
  </section>;
}

function Shortcuts() {
  const {go,open}=useStore();
  const actions=[{label:"Plan a route",icon:"plan",picture:"badge-plan",action:()=>go("plan")},{label:"Wellness",icon:"heart",picture:"badge-health",action:()=>go("health")},{label:"Navigate",icon:"compass",picture:"badge-navigate",action:()=>go("navigate")},{label:"Emergency",icon:"help",picture:"badge-help",action:()=>open({kind:"help"})}];
  return <div className="vr-shortcuts" role="group" aria-label="Quick actions">{actions.map(a=><button type="button" key={a.label} onClick={a.action}><Piece name={a.picture} size={37} fallback={<Icon name={a.icon} size={26}/>}/><span>{a.label}</span></button>)}</div>;
}

export default function Today() {
  const {today,world,place,at,setAt,saved,refresh}=useStore();
  const urgent=today.tray.active.length>0||today.tray.upcoming.length>0;
  return <div className="vr-today"><Hero/>{urgent?<OfficialNotices/>:null}
    <div className="vr-dashboard">
      <div className="vr-dashboard-primary"><TodayPlan/>
        <details className="vr-disclosure"><summary><Icon name="coat" size={23}/><span>Clothing &amp; activity details</span><Icon name="chevron-down" size={18}/></summary><div className="vr-detail-body"><Outfit/></div></details>
        <details className="vr-disclosure"><summary><Icon name="clock" size={23}/><span>Hourly forecast &amp; best times</span><Icon name="chevron-down" size={18}/></summary><div className="vr-detail-body"><Ribbon hours={today.ribbon} place={place} now={world.now} at={at} onPick={setAt} units={saved.prefs.units}/><Windows/></div></details>
        {world.weather?<details className="vr-disclosure"><summary><Icon name="today" size={23}/><span>The week ahead</span><Icon name="chevron-down" size={18}/></summary><div className="vr-detail-body"><WeekAhead days={world.weather.daily} zone={place.zone} now={world.now} units={saved.prefs.units}/></div></details>:null}
      </div>
      <div className="vr-dashboard-secondary"><Brief/><EnvironmentTiles/>{!urgent?<OfficialNotices/>:null}<Shortcuts/><div className="vr-device-shortcuts"><ActivityPanel compact/><PowerPanel compact/></div>
        <details className="vr-disclosure"><summary><Icon name="guard" size={23}/><span>Conditions &amp; preparation</span><Icon name="chevron-down" size={18}/></summary><div className="vr-detail-body"><FindingRows findings={today.findings}/></div></details>
      </div>
    </div>
    <details className="vr-disclosure vr-sources-disclosure"><summary><Icon name="info" size={22}/><span>Sources &amp; freshness</span><Icon name="chevron-down" size={18}/></summary><div className="vr-detail-body">{today.source?<SourceNote text={today.source.text} state={today.source.state}/>:<p className="vy-note">No forecast has been received.</p>}<SourceList/><Button icon="refresh" onClick={refresh}>Refresh</Button></div></details>
    <p className="vr-dashboard-caption">{today.source?today.source.text:"Live readings appear when their source answers."}</p>
  </div>;
}

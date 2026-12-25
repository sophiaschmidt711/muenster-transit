import { useMemo, useRef, useState } from "react";
import { ArrowLeftRight, BusFront, CalendarDays, ChevronDown, Clock3, LocateFixed, Search, Footprints } from "lucide-react";

const ROUTING = "https://api.transitous.org/api/v6";
const TZ = "Europe/Berlin";
const SOURCE = "https://transitous.org/sources/";
const REPO = "https://github.com/sophiaschmidt711/muenster-transit";

type Stop = { name: string; coordinates: [number, number][] };
type Place = { name?: string; stopId?: string; departure?: string; arrival?: string; scheduledDeparture?: string; scheduledArrival?: string; track?: string; scheduledTrack?: string };
type Leg = { from?: Place; to?: Place; startTime?: string; endTime?: string; scheduledStartTime?: string; scheduledEndTime?: string; duration?: number; mode?: string; realTime?: boolean; routeShortName?: string; displayName?: string; headsign?: string; intermediateStops?: Place[] };
type Journey = { id?: string; startTime?: string; endTime?: string; duration?: number; transfers?: number; legs?: Leg[] };
type Event = { tripId?: string; place: Place; routeShortName?: string; displayName?: string; headsign?: string; realTime?: boolean; cancelled?: boolean; tripCancelled?: boolean; tripTo?: Place; agencyName?: string };
type Mode = "route" | "board";
type When = "now" | "depart" | "arrive";
type Props = { initialFrom?: string; initialMode?: Mode; stops: Stop[] };
type Query = { mode: Mode; params: URLSearchParams; title: string; when: When };
const fmt = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: TZ });
const time = (iso?: string) => iso && Number.isFinite(Date.parse(iso)) ? fmt.format(new Date(iso)) : "–";
const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/ß/g,"ss").replace(/str\./g,"strasse").trim();
const minutes = (a?: string, b?: string) => a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 60000) : 0;
const transit = (l: Leg) => l.mode !== "WALK" && !!(l.routeShortName || l.displayName || l.mode === "BUS" || l.mode?.includes("RAIL"));
const dep = (l: Leg) => l.startTime || l.from?.departure || l.scheduledStartTime || l.from?.scheduledDeparture;
const arr = (l: Leg) => l.endTime || l.to?.arrival || l.scheduledEndTime || l.to?.scheduledArrival;
const line = (l: Leg) => l.routeShortName || l.displayName || "ÖPNV";
const eventTime = (e: Event) => e.place.departure || e.place.scheduledDeparture;
const dateLabel = (iso: string) => new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: TZ }).format(new Date(iso));

function berlinParts(date: Date) {
  const values = Object.fromEntries(parts.formatToParts(date).map(p => [p.type, p.value]));
  return { date: values.year + "-" + values.month + "-" + values.day, time: values.hour + ":" + values.minute };
}
function berlinIso(date: string, clock: string) {
  if (!date || !clock) throw new Error("Bitte Datum und Uhrzeit wählen.");
  const target = Date.parse(date + "T" + clock + ":00Z");
  if (!Number.isFinite(target)) throw new Error("Ungültige Uhrzeit.");
  let guess = target;
  for (let i=0; i<3; i++) {
    const p = berlinParts(new Date(guess));
    guess += target - Date.parse(p.date + "T" + p.time + ":00Z");
  }
  const p = berlinParts(new Date(guess));
  if (p.date !== date || p.time !== clock) throw new Error("Diese Uhrzeit gibt es wegen der Zeitumstellung nicht.");
  return new Date(guess).toISOString();
}
function center(stop: Stop): string {
  if (!stop.coordinates.length) throw new Error("Für diese Haltestelle fehlen Koordinaten.");
  const lat = stop.coordinates.reduce((sum,c) => sum+c[1],0) / stop.coordinates.length;
  const lon = stop.coordinates.reduce((sum,c) => sum+c[0],0) / stop.coordinates.length;
  return lat + "," + lon;
}
function findStop(stops: Stop[], value: string) {
  const query = normal(value);
  const exact = stops.find(s => normal(s.name) === query);
  if (exact) return exact;
  const matches = stops.filter(s => normal(s.name).includes(query));
  if (query && matches.length === 1) return matches[0];
  throw new Error("Wähle bitte eine Münsteraner Haltestelle aus der Liste.");
}
async function coordinates() {
  if (!navigator.geolocation) throw new Error("Dein Gerät unterstützt keine Standortabfrage.");
  return new Promise<string>((resolve,reject) => navigator.geolocation.getCurrentPosition(
    p => resolve(p.coords.latitude + "," + p.coords.longitude),
    () => reject(new Error("Standort nicht verfügbar. Bitte eine Haltestelle auswählen.")),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  ));
}
function StopField({label,value,setValue,stops,location=false}: {label:string;value:string;setValue:(v:string)=>void;stops:Stop[];location?:boolean}) {
  const [focused,setFocused]=useState(false);
  const options=useMemo(() => {
    const q=normal(value === "Mein Standort" ? "" : value);
    return stops.filter(s => !q || normal(s.name).includes(q)).sort((a,b) => Number(!normal(a.name).startsWith(q))-Number(!normal(b.name).startsWith(q))).slice(0,7);
  },[stops,value]);
  return <div className="stopFieldWrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false);}}>
    <label className="planField newField"><span>{label}</span><input value={value} onFocus={()=>setFocused(true)} onChange={e=>{setValue(e.target.value);setFocused(true);}} onKeyDown={e=>{if(e.key==="Escape")setFocused(false);}} placeholder="Haltestelle suchen" autoComplete="off" /></label>
    {focused && <div className="planSuggestions">
      {location && <button type="button" onClick={()=>{setValue("Mein Standort");setFocused(false);}}><LocateFixed size={16}/> Mein Standort</button>}
      {options.map(s=><button type="button" key={s.name} onClick={()=>{setValue(s.name);setFocused(false);}}>{s.name}</button>)}
      {!options.length && <span>{stops.length ? "Keine passende Haltestelle" : "Haltestellen werden noch geladen"}</span>}
    </div>}
  </div>;
}
function summary(j: Journey) {
  const legs=j.legs || [], buses=legs.filter(transit);
  const start=j.startTime || dep(legs[0] || {}), end=j.endTime || arr(legs[legs.length-1] || {});
  const gaps=buses.slice(0,-1).map((l,i)=>minutes(arr(l),dep(buses[i+1])));
  return {start,end,buses,duration:Math.round((j.duration ?? minutes(start,end)*60)/60),transfers:j.transfers ?? Math.max(0,buses.length-1),gap:gaps.length?Math.min(...gaps):null};
}
function LegView({leg}: {leg:Leg}) {
  const vehicle=transit(leg), name=vehicle?line(leg):"Zu Fuß";
  const delta=leg.realTime ? minutes(leg.scheduledStartTime || leg.from?.scheduledDeparture,dep(leg)):null;
  return <div className="routeLeg">
    <div className="routeLegIcon">{vehicle?<BusFront size={17}/>:<Footprints size={17}/>}</div>
    <div className="routeLegBody">
      <strong>{name}{leg.headsign && vehicle ? " · "+leg.headsign:""}</strong>
      <div className="routeLegStop"><span>{time(dep(leg))}</span><span>{leg.from?.name === "START" ? "Start" : leg.from?.name || "Start"}{leg.from?.track ? " · Steig "+leg.from.track : ""}</span></div>
      {(leg.intermediateStops?.length ?? 0)>0 && <details className="intermediate"><summary>{leg.intermediateStops!.length} Zwischenhalte</summary>{leg.intermediateStops!.map((s,i)=><div className="routeLegStop" key={i}><span>{time(s.departure || s.arrival || s.scheduledDeparture)}</span><span>{s.name}</span></div>)}</details>}
      <div className="routeLegStop"><span>{time(arr(leg))}</span><span>{leg.to?.name === "END" ? "Ziel" : leg.to?.name || "Ziel"}{leg.to?.track ? " · Steig "+leg.to.track : ""}</span></div>
      {vehicle && <small>{leg.realTime ? (delta === null ? "Echtzeit" : delta > 0 ? "+"+delta+" Min. · Echtzeit" : delta < 0 ? delta+" Min. · Echtzeit" : "Echtzeit") : "Fahrplan"}</small>}
    </div>
  </div>;
}
function JourneyCard({journey,searchDate}: {journey:Journey;searchDate:string}) {
  const s=summary(journey);
  return <details className="card journeyCard routeResult">
    <summary className="resultSummary">
      <div className="resultTop"><strong>{time(s.start)} <span className="timeDash">›</span> {time(s.end)}</strong><span>{s.duration} Min. <ChevronDown size={17}/></span></div>
      {s.start && s.end && (berlinParts(new Date(s.start)).date!==searchDate || berlinParts(new Date(s.start)).date!==berlinParts(new Date(s.end)).date) && <small className="resultDay">{dateLabel(s.start)}{berlinParts(new Date(s.start)).date!==berlinParts(new Date(s.end)).date ? " bis "+dateLabel(s.end):""}</small>}
      <div className="resultBottom"><div className="journeyLines">{s.buses.length ? s.buses.map((l,i)=><span key={i}>{line(l)}</span>):<span>Zu Fuß</span>}</div><span>{s.transfers ? s.transfers+"× Umstieg":"Direkt"}</span></div>
    </summary>
    <div className="resultDetails">
      {s.gap!==null && <p className="connectionHint">{s.gap} Min. zwischen den Fahrzeugen · Fußweg beachten</p>}
      {(journey.legs || []).map((l,i)=><LegView key={i} leg={l}/>)}
    </div>
  </details>;
}
function DepartureCard({event,searchDate,stopName}: {event:Event;searchDate:string;stopName:string}) {
  const [legs,setLegs]=useState<Leg[]>([]), [status,setStatus]=useState("");
  const loadingRef=useRef(false);
  const scheduled=event.place.scheduledDeparture;
  const actual=eventTime(event);
  const otherStop=event.place.name && !normal(event.place.name).includes(normal(stopName));
  const delta=event.realTime && scheduled ? minutes(scheduled,eventTime(event)):null;
  const [expanded,setExpanded]=useState(false);
  async function toggle(open:boolean) {
    setExpanded(open);
    if(!open || legs.length || loadingRef.current || !event.tripId)return;
    loadingRef.current=true;setStatus("Fahrtverlauf wird geladen …");
    try {
      const p=new URLSearchParams({tripId:event.tripId,language:"de",detailedLegs:"false"});
      const r=await fetch(ROUTING+"/trip?"+p);
      if(!r.ok)throw new Error();
      const data=await r.json() as Journey;
      const result=data.legs || [];
      if(!result.length)throw new Error();
      setLegs(result);setStatus("");
    } catch {setStatus("Fahrtverlauf gerade nicht verfügbar.");} finally {loadingRef.current=false;}
  }
  return <details className="card departureResult" onToggle={e=>{if(e.currentTarget.open!==expanded)void toggle(e.currentTarget.open);}}>
    <summary className="boardSummary">
      <span className="line boardLine">{event.routeShortName || event.displayName || "Bus"}</span>
      <div className="boardCopy"><strong>{event.headsign || event.tripTo?.name || "Richtung unbekannt"}</strong><small>{event.cancelled || event.tripCancelled?"Fällt aus":event.realTime ? (delta!==null && delta!==0 ? (delta>0?"+":"")+delta+" Min. · Echtzeit" : "Echtzeit"):"Fahrplan"}{event.place.track?" · Steig "+event.place.track:""}{otherStop?" · "+event.place.name:""}</small></div>
      <div className="boardTime"><strong>{time(eventTime(event))}</strong><small>{actual && berlinParts(new Date(actual)).date!==searchDate ? dateLabel(actual):scheduled && time(scheduled)!==time(actual) ? "Plan "+time(scheduled):""}</small></div><ChevronDown size={17}/>
    </summary>
    <div className="resultDetails">
      <p className="connectionHint">{event.place.name || "Haltestelle"}{event.agencyName?" · "+event.agencyName:""}</p>
      {status && <p className="connectionHint" role="status">{status}</p>}
      {legs.map((l,i)=><LegView key={i} leg={l}/>)}
      {!event.tripId && <p className="connectionHint">Kein weiterer Fahrtverlauf verfügbar.</p>}
    </div>
  </details>;
}
export default function PlannerView({initialFrom="Mein Standort",initialMode="route",stops}:Props) {
  const [mode,setMode]=useState<Mode>(initialMode), [from,setFrom]=useState(initialFrom), [to,setTo]=useState("");
  const [when,setWhen]=useState<When>(initialMode==="board"?"depart":"now");
  const [date,setDate]=useState(()=>berlinParts(new Date(Date.now()+15*60000)).date);
  const [clock,setClock]=useState(()=>berlinParts(new Date(Date.now()+15*60000)).time);
  const [journeys,setJourneys]=useState<Journey[]>([]), [events,setEvents]=useState<Event[]>([]);
  const [query,setQuery]=useState<Query|null>(null), [next,setNext]=useState("");
  const [loading,setLoading]=useState(false), [error,setError]=useState(""), [sort,setSort]=useState<"time"|"fast"|"few">("time");
  const inFlight=useRef(false);
  function resetResults() {setQuery(null);setJourneys([]);setEvents([]);setNext("");setError("");}
  function changeMode(value:Mode) {setMode(value);if(value==="board"&&when==="arrive")setWhen("depart");resetResults();}
  const ordered=useMemo(()=>[...journeys].sort((a,b)=>{
    const x=summary(a),y=summary(b);
    const timeOrder=query?.when==="arrive"?Date.parse(y.end||"")-Date.parse(x.end||""):Date.parse(x.start||"")-Date.parse(y.start||"");
    return sort==="fast"?x.duration-y.duration||timeOrder:sort==="few"?x.transfers-y.transfers||timeOrder:timeOrder;
  }),[journeys,sort,query]);
  async function request(q:Query, cursor?:string) {
    const p=new URLSearchParams(q.params);
    if(cursor)p.set("pageCursor",cursor);
    const response=await fetch(ROUTING+(q.mode==="route"?"/plan?":"/stoptimes?")+p,{cache:"no-store"});
    if(!response.ok)throw new Error("Die Fahrplanauskunft ist gerade nicht erreichbar. Bitte später erneut versuchen.");
    const data=await response.json() as {itineraries?:Journey[];stopTimes?:Event[];nextPageCursor?:string;previousPageCursor?:string};
    if(q.mode==="route")setJourneys(prev=>[...(cursor?prev:[]),...(data.itineraries||[])].filter((j,i,a)=>a.findIndex(k=>(k.id||JSON.stringify(k.legs))===(j.id||JSON.stringify(j.legs)))===i));
    else setEvents(prev=>[...(cursor?prev:[]),...(data.stopTimes||[])].filter((e,i,a)=>a.findIndex(k=>k.tripId===e.tripId && eventTime(k)===eventTime(e) && k.place.stopId===e.place.stopId)===i));
    setNext((q.when==="arrive"?data.previousPageCursor:data.nextPageCursor)||"");
  }
  async function search() {
    if(inFlight.current)return;
    inFlight.current=true;setLoading(true);resetResults();
    try {
      const fixed=when==="now"?new Date().toISOString():berlinIso(date,clock);
      if(when!=="now" && Date.parse(fixed)<Date.now()-60000)throw new Error("Bitte eine aktuelle oder zukünftige Uhrzeit auswählen.");
      const start=from.trim()==="Mein Standort"?await coordinates():center(findStop(stops,from));
      if(mode==="route"&&!to.trim())throw new Error("Bitte ein Ziel eingeben.");
      const p=new URLSearchParams({time:fixed,language:"de"});
      if(mode==="route") {
        p.set("fromPlace",start);p.set("toPlace",center(findStop(stops,to)));
        p.set("arriveBy",String(when==="arrive"));p.set("transitModes","BUS");p.set("numItineraries","5");p.set("searchWindow","3600");
        if(p.get("fromPlace")===p.get("toPlace"))throw new Error("Start und Ziel sind gleich.");
      } else {
        p.set("center",start);p.set("radius",from==="Mein Standort"?"300":"125");p.set("n","12");p.set("mode","BUS");
      }
      const title=mode==="route"?from+" · "+to:from;
      const q:Query={mode,params:p,title,when};
      await request(q);setQuery(q);
    } catch(e){setError(e instanceof Error?e.message:"Suche fehlgeschlagen.");}
    finally {setLoading(false);inFlight.current=false;}
  }
  async function more(){if(!query||!next||inFlight.current)return;inFlight.current=true;setLoading(true);setError("");try{await request(query,next);}catch(e){setError(e instanceof Error?e.message:"Weitere Ergebnisse nicht verfügbar.");}finally{setLoading(false);inFlight.current=false;}}
  return <main className="app planPage">
    <header className="topbar planTop"><div><p className="eyebrow">Münster · planen</p><h1>Deine Fahrt</h1></div></header>
    <div className="plannerMode" aria-label="Art der Suche"><button type="button" disabled={loading} className={mode==="route"?"active":""} onClick={()=>changeMode("route")}><ArrowLeftRight size={17}/> Verbindung</button><button type="button" disabled={loading} className={mode==="board"?"active":""} onClick={()=>changeMode("board")}><BusFront size={17}/> Abfahrten</button></div>
    <form className="card planner newPlanner" onSubmit={e=>{e.preventDefault();void search();}}>
      <fieldset disabled={loading}>
        <StopField label={mode==="route"?"Von":"Halt"} value={from} setValue={setFrom} stops={stops} location/>
        {mode==="route"&&<><button type="button" className="swap" onClick={()=>{setFrom(to||"Mein Standort");setTo(from==="Mein Standort"?"":from);}} aria-label="Start und Ziel tauschen"><ArrowLeftRight size={18}/></button><StopField label="Nach" value={to} setValue={setTo} stops={stops}/></>}
        <div className="whenBlock"><div className="whenOptions" aria-label="Zeitpunkt">
          {[["now","Jetzt"],["depart","Abfahrt ab"],...(mode==="route"?[["arrive","Ankunft bis"]]:[])].map(([value,label])=><button type="button" key={value} className={when===value?"active":""} aria-pressed={when===value} onClick={()=>setWhen(value as When)}>{value==="now"?<Clock3 size={15}/>:value==="depart"?<CalendarDays size={15}/>:null}{label}</button>)}
        </div>
        {when!=="now"&&<div className="dateTimeFields"><label>Datum<input type="date" value={date} min={berlinParts(new Date()).date} onChange={e=>setDate(e.target.value)} required /></label><label>Uhrzeit<input type="time" value={clock} onChange={e=>setClock(e.target.value)} required /></label></div>}
        </div>
        <button className="primary" type="submit" disabled={loading}><Search size={17}/>{loading?"Suche läuft …":mode==="route"?"Verbindungen suchen":"Abfahrten anzeigen"}</button>
      </fieldset>
    </form>
    {error&&<div className="planMessage error" role="alert">{error}</div>}
    {query && <section className="planResults" aria-live="polite">
      <div className="resultHeading"><div><h2>{query.mode==="route"?"Verbindungen":"Nächste Abfahrten"}</h2><p>{query.title} · {dateLabel(query.params.get("time")!)} · {query.when==="arrive"?"bis":"ab"} {time(query.params.get("time")!)}</p></div></div>
      {query.mode==="route"&&ordered.length>0&&<div className="routeSort compactSort"><button className={sort==="time"?"active":""} onClick={()=>setSort("time")}>Nach Uhrzeit</button><button className={sort==="fast"?"active":""} onClick={()=>setSort("fast")}>Schnellste</button><button className={sort==="few"?"active":""} onClick={()=>setSort("few")}>Wenig Umstiege</button></div>}
      {query.mode==="route"?(ordered.length?ordered.map((j,i)=><JourneyCard key={j.id||i} journey={j} searchDate={berlinParts(new Date(query.params.get("time")!)).date}/>):<p className="message">Keine Busverbindung gefunden. Wähle eine andere Uhrzeit oder Haltestelle.</p>):(events.length?events.map((event,i)=><DepartureCard key={(event.tripId||"")+eventTime(event)+i} event={event} searchDate={berlinParts(new Date(query.params.get("time")!)).date} stopName={query.title}/>):<p className="message">Für diesen Zeitpunkt sind keine Abfahrten verfügbar.</p>)}
      {next&&<button type="button" className="moreResults" onClick={()=>void more()} disabled={loading}>{loading?"Lade …":query.when==="arrive"?"Frühere Verbindungen":"Spätere Abfahrten"}</button>}
      <p className="planSource">Fahrpläne & Echtzeit, soweit verfügbar: <a href={SOURCE} target="_blank" rel="noreferrer">Transitous</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · <a href={REPO+"/issues"} target="_blank" rel="noreferrer">Kontakt</a></p>
    </section>}
    {!query&&<p className="planSource">Fahrplanauskunft: <a href={SOURCE} target="_blank" rel="noreferrer">Transitous</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · <a href={REPO+"/issues"} target="_blank" rel="noreferrer">Kontakt</a></p>}
  </main>;
}

import { DiaryEntry } from "../types"

interface Props {
  entries: DiaryEntry[]
}

const Stats = ({ entries }: Props) => {
  if (entries.length === 0) return null;

  const now = new Date();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);

  // 1. Lasketaan kakka-kerrat viimeiseltä 7 päivältä
  const poopsLastWeek = entries.filter(entry => {
    const entryDate = new Date(entry.date);
    return entry.hasPooped && entryDate >= sevenDaysAgo && entryDate <= now;
  }).length;

  // 2. Etsitään viimeisin kakka TAI viimeisin talvilepo
  const lastPoopEntry = [...entries]
    .filter(e => e.hasPooped)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

  const lastBrumationEntry = [...entries]
    .filter(e => e.is_brumating)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

  // Lasketaan kumpi on tapahtunut viimeisimpänä
  const lastPoopDate = lastPoopEntry ? new Date(lastPoopEntry.date).getTime() : 0;
  const lastBrumationDate = lastBrumationEntry ? new Date(lastBrumationEntry.date).getTime() : 0;
  
  const isBrumationMoreRecent = lastBrumationDate > lastPoopDate;

  // Lasketaan päivät kakan jälkeen (jos kakka on viimeisin)
  const daysSinceLastPoop = lastPoopEntry 
    ? Math.floor((now.getTime() - new Date(lastPoopEntry.date).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // 3. Määritetään tila ja väri (huomioiden talvilepo)
  const getStatus = (days: number | null, isBrumating: boolean) => {
    if (isBrumating) {
      return { 
        text: "Talvilevossa (Ei kakkatarvetta)", 
        label: "Lepo",
        color: "text-indigo-600", 
        bg: "bg-indigo-50", 
        border: "border-indigo-200" 
      };
    }
    
    if (days === null) return { text: "Ei merkintöjä", label: "—", color: "text-gray-400", bg: "bg-gray-50", border: "border-gray-100" };
    if (days === 0) return { text: "Kaikki kunnossa", label: "Tänään", color: "text-green-600", bg: "bg-green-50", border: "border-green-200" };
    if (days < 5) return { text: "Normaali rytmi", label: `${days} pv`, color: "text-green-600", bg: "bg-green-50", border: "border-green-200" };
    if (days < 7) return { text: "Harkitse kylpyä", label: `${days} pv`, color: "text-orange-500", bg: "bg-orange-50", border: "border-orange-200" };
    return { text: "⚠️ Mahdollinen ummetus", label: `${days} pv`, color: "text-red-600", bg: "bg-red-50", border: "border-red-200" };
  };

  const status = getStatus(daysSinceLastPoop, isBrumationMoreRecent);

  return (
    <div className="grid grid-cols-2 gap-3 mb-8 px-2">
      {/* KORTTI 1: Määrä viikossa */}
      <div className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm">
        <span className="block text-[10px] font-black text-gray-400 uppercase mb-1 tracking-wider">Viimeiset 7 pv</span>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-black text-gray-800">{poopsLastWeek}</span>
          <span className="text-sm font-bold text-gray-500">kpl</span>
        </div>
        <div className="mt-2 flex gap-1">
          {[...Array(7)].map((_, i) => (
            <div 
              key={i} 
              className={`h-1.5 flex-1 rounded-full ${i < poopsLastWeek ? 'bg-orange-400' : 'bg-gray-100'}`}
            />
          ))}
        </div>
      </div>

      {/* KORTTI 2: Milloin viimeksi / Lepo-tila */}
      <div className={`p-4 rounded-3xl border shadow-sm transition-all duration-500 ${status.bg} ${status.border}`}>
        <span className="block text-[10px] font-black text-gray-400 uppercase mb-1 tracking-wider">Tila / Viim. kakka</span>
        <div className="flex items-baseline gap-1">
          <span className={`text-3xl font-black ${status.color}`}>
            {status.label}
          </span>
        </div>
        <p className={`text-[10px] mt-1 font-bold uppercase tracking-tight ${status.color}`}>
          {status.text}
        </p>
      </div>
    </div>
  );
};

export default Stats;
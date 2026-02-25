import { DiaryEntry } from "../types"

interface Props {
  entries: DiaryEntry[]
}

const Stats = ({ entries }: Props) => {
  if (entries.length === 0) return null;

  // Haetaan nykyhetki ja 7 päivää sitten oleva hetki
  const now = new Date();
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);

  // Lasketaan kakka-kerrat viimeiseltä 7 päivältä
  const poopsLastWeek = entries.filter(entry => {
    const entryDate = new Date(entry.date);
    return entry.hasPooped && entryDate >= sevenDaysAgo && entryDate <= now;
  }).length;

  // Etsitään viimeisin kakka-päivä
  const lastPoopEntry = [...entries]
    .filter(e => e.hasPooped)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];

  const daysSinceLastPoop = lastPoopEntry 
    ? Math.floor((now.getTime() - new Date(lastPoopEntry.date).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return (
    <div className="grid grid-cols-2 gap-3 mb-8 px-2">
      <div className="bg-orange-50 p-4 rounded-3xl border border-orange-100 shadow-sm">
        <span className="block text-[10px] font-black text-orange-400 uppercase mb-1">Viimeiset 7 pv</span>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-black text-orange-800">{poopsLastWeek}</span>
          <span className="text-sm font-bold text-orange-800">kertaa</span>
        </div>
        <p className="text-[10px] text-orange-600 mt-1 font-medium">Suoliston toiminta</p>
      </div>

      <div className={`p-4 rounded-3xl border shadow-sm transition-colors ${
        daysSinceLastPoop !== null && daysSinceLastPoop > 5 
          ? 'bg-red-50 border-red-100' 
          : 'bg-green-50 border-green-100'
      }`}>
        <span className="block text-[10px] font-black text-gray-400 uppercase mb-1">Viimeisin kakka</span>
        <div className="flex items-baseline gap-1">
          <span className={`text-3xl font-black ${
            daysSinceLastPoop !== null && daysSinceLastPoop > 5 ? 'text-red-600' : 'text-green-800'
          }`}>
            {daysSinceLastPoop === 0 ? "Tänään" : daysSinceLastPoop === null ? "—" : `${daysSinceLastPoop} pv`}
          </span>
        </div>
        <p className="text-[10px] text-gray-500 mt-1 font-medium">
          {daysSinceLastPoop !== null && daysSinceLastPoop > 5 ? "⚠️ Alkaa kestää pitkään" : "Normaali rytmi"}
        </p>
      </div>
    </div>
  );
};

export default Stats;
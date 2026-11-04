import { DiaryEntry } from '../types';

interface Props {
  entries: DiaryEntry[];
}

export const BrumationStats = ({ entries }: Props) => {
  // Keep only the entries where brumation was active.
  // Make sure types.ts contains: is_brumating: boolean
  const brumationEntries = entries
    .filter(e => e.is_brumating)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // With fewer than 2 brumation measurements there is no change to compute
  if (brumationEntries.length < 2) {
    return null;
  }

  const firstEntry = brumationEntries[0];
  const lastEntry = brumationEntries[brumationEntries.length - 1];

  // Compute the weight difference (making sure the weight is a number)
  const startWeight = Number(firstEntry.weight) || 0;
  const currentWeight = Number(lastEntry.weight) || 0;

  if (startWeight === 0) return null;

  const weightDiff = startWeight - currentWeight;
  const weightLossPercent = ((weightDiff / startWeight) * 100).toFixed(1);
  const isWarning = Number(weightLossPercent) >= 10;

  return (
    <div className="bg-surface rounded-2xl p-6 shadow-md mb-6 border-2 border-indigo-100">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-2xl">❄️</span>
        <h3 className="text-lg font-semibold text-indigo-900">Talvilevon seuranta</h3>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-indigo-50 p-3 rounded-xl text-center">
          <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">Alkupaino</p>
          <p className="text-xl font-extrabold text-indigo-900">{startWeight}g</p>
        </div>
        <div className={`p-3 rounded-xl text-center ${isWarning ? 'bg-red-50' : 'bg-green-50'}`}>
          <p className={`text-[10px] font-bold uppercase tracking-wider ${isWarning ? 'text-red-400' : 'text-green-400'}`}>
            Muutos
          </p>
          <p className={`text-xl font-extrabold ${isWarning ? 'text-red-600' : 'text-green-600'}`}>
            -{weightLossPercent}%
          </p>
        </div>
      </div>

      {isWarning && (
        <div className="mt-4 p-3 bg-red-600 text-white text-xs font-bold rounded-lg text-center animate-pulse">
          ⚠️ VAROITUS: PAINO PUDONNUT YLI 10%!
        </div>
      )}
      
      <p className="text-[10px] text-gray-400 mt-4 text-center italic">
        Seuranta aloitettu: {new Date(firstEntry.date).toLocaleDateString('fi-FI')}
      </p>
    </div>
  );
};
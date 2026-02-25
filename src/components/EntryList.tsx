const EntryList = ({ entries, onEdit, onDelete }: Props) => {
  // ... (järjestäminen kuten aiemmin) ...

  return (
    <div className="space-y-4 px-2">
      {sortedEntries.map((entry) => (
        <div key={entry.id} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-xl font-black text-gray-800">{new Date(entry.date).toLocaleDateString('fi-FI')}</h3>
              {/* STATUS-IKONIT RIVISSÄ */}
              <div className="flex gap-2 mt-2">
                {entry.hasPooped && <span className="bg-orange-100 p-2 rounded-xl text-lg" title="Kakka">💩</span>}
                {entry.isShedding && <span className="bg-blue-100 p-2 rounded-xl text-lg" title="Nahanluonti">🦎</span>}
                {entry.calciumGiven && <span className="bg-yellow-100 p-2 rounded-xl text-lg" title="Kalsium">🦴</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => onEdit(entry.id)} className="text-xs font-bold bg-gray-100 text-gray-500 px-3 py-2 rounded-lg">Muokkaa</button>
              <button onClick={() => onDelete(entry.id)} className="text-xs font-bold bg-red-50 text-red-400 px-3 py-2 rounded-lg">Poista</button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-6">
             <div className="col-span-2 bg-gray-50 p-4 rounded-2xl">
                <span className="block text-[10px] font-black text-gray-400 uppercase mb-1">Ruoka</span>
                <p className="text-gray-700 leading-relaxed">{entry.food || "—"}</p>
             </div>
             <div>
                <span className="block text-[10px] font-black text-gray-400 uppercase mb-1">Paino</span>
                <p className="text-lg font-bold text-orange-800">{entry.weight ? `${entry.weight} g` : "—"}</p>
             </div>
             <div>
                <span className="block text-[10px] font-black text-gray-400 uppercase mb-1">Pituus</span>
                <p className="text-lg font-bold text-orange-800">{entry.length ? `${entry.length} cm` : "—"}</p>
             </div>
          </div>
        </div>
      ))}
    </div>
  );
};
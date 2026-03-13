const calculateWeightLoss = (entries: DiaryEntry[]) => {
  const brumationEntries = entries.filter(e => e.is_brumating);
  if (brumationEntries.length < 2) return 0;
  
  const startWeight = brumationEntries[0].weight;
  const currentWeight = brumationEntries[brumationEntries.length - 1].weight;
  
  return ((startWeight - currentWeight) / startWeight) * 100;
};
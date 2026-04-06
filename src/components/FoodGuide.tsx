const FOOD_DATA = {
  safe: [
    { name: "Rucola & Vuonankaali", info: "Hyvä perusruoka" },
    { name: "Voikukanlehdet", info: "Erinomaista (pese hyvin)" },
    { name: "Kesäkurpitsa", info: "Hyvää vaihtelua" },
    { name: "Porkkana", info: "Vain silloin tällöin (A-vitamiini)" },
    { name: "Paprika", info: "Hyvä vitamiinien lähde" }
  ],
  treats: [
    { name: "Mansikka & Mustikka", info: "Sokeria, vain herkkuna" },
    { name: "Banaani", info: "Hyvin harvoin" },
    { name: "Omena", info: "Kuorittuna ja siemenettömänä" }
  ],
  danger: [
    { name: "Sipulikasvit", info: "MYRKYLLISTÄ" },
    { name: "Sitrushedelmät", info: "Liian hapanta mahalle" },
    { name: "Avokado", info: "ERITTÄIN MYRKYLLISTÄ" },
    { name: "Jäävuorisalaatti", info: "Vain vettä, ei ravintoa" },
    { name: "Raparperi", info: "MYRKYLLISTÄ" }
  ]
}

type FoodCategory = keyof typeof FOOD_DATA

const CATEGORY_META: Record<
  FoodCategory,
  { title: string; emoji: string; cardClass: string; badgeClass: string }
> = {
  safe: {
    title: "Turvalliset",
    emoji: "✅",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    badgeClass: "bg-emerald-100 text-emerald-800"
  },
  treats: {
    title: "Herkut",
    emoji: "🍓",
    cardClass: "border-amber-200 bg-amber-50/60",
    badgeClass: "bg-amber-100 text-amber-800"
  },
  danger: {
    title: "Vältä",
    emoji: "⛔",
    cardClass: "border-rose-200 bg-rose-50/60",
    badgeClass: "bg-rose-100 text-rose-800"
  }
}

const categoryOrder: FoodCategory[] = ["safe", "treats", "danger"]

export default function FoodGuide() {
  return (
    <section className="no-print rounded-[2rem] border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4">
        <h3 className="text-sm font-black uppercase tracking-[0.15em] text-stone-600">
          Ruokaopas
        </h3>
        <p className="mt-1 text-xs text-stone-500">
          Nopea muistilista Aamoksen turvallisista ruoista, herkuista ja
          vältettävistä ruoka-aineista.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {categoryOrder.map((category) => {
          const meta = CATEGORY_META[category]
          const foods = FOOD_DATA[category]

          return (
            <article key={category} className={`rounded-2xl border p-4 ${meta.cardClass}`}>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${meta.badgeClass}`}
              >
                <span className="mr-1">{meta.emoji}</span>
                {meta.title}
              </span>

              <ul className="mt-3 space-y-2">
                {foods.map((item) => (
                  <li key={item.name}>
                    <p className="text-sm font-semibold text-stone-800">{item.name}</p>
                    <p className="text-xs text-stone-600">{item.info}</p>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
      </div>
    </section>
  )
}

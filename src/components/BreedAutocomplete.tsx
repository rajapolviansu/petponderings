import { useEffect, useRef, useState } from "react"

interface BreedAutocompleteProps {
  value: string
  onChange: (value: string) => void
  suggestions: string[]
  placeholder: string
  label: string
  inputClassName: string
}

const BreedAutocomplete = ({ value, onChange, suggestions, placeholder, label, inputClassName }: BreedAutocompleteProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLLabelElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [isOpen])

  const filtered = suggestions.filter((suggestion) =>
    value.trim() === "" || suggestion.toLowerCase().includes(value.trim().toLowerCase())
  )

  return (
    <label ref={containerRef} className="relative flex flex-col text-xs font-semibold text-stone-500 dark:text-stone-300">
      <span className="flex min-h-[2rem] items-end">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setIsOpen(true)
        }}
        onFocus={() => setIsOpen(true)}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={isOpen}
        aria-autocomplete="list"
        className={inputClassName}
      />
      {isOpen && filtered.length > 0 && (
        <ul
          role="listbox"
          className="absolute top-full left-0 z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-stone-200 bg-surface py-1 shadow-lg dark:border-stone-700 dark:bg-stone-900"
        >
          {filtered.map((suggestion) => (
            <li key={suggestion} role="option" aria-selected={suggestion === value}>
              <button
                type="button"
                onClick={() => {
                  onChange(suggestion)
                  setIsOpen(false)
                }}
                className="block w-full px-3 py-2 text-left text-sm font-normal text-stone-700 hover:bg-orange-50 dark:text-stone-100 dark:hover:bg-stone-800"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      )}
    </label>
  )
}

export default BreedAutocomplete

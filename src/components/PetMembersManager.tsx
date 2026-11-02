import { FormEvent, useEffect, useState } from "react"
import { PetMember } from "../types"
import { useTranslation } from "../i18n/useTranslation"
import { ApiError, describeApiError, petMembersApi } from "../apiClient"
import { useRealtimeChange } from "../hooks/useRealtimeChange"

interface PetMembersManagerProps {
  petId: string
  petName: string
  currentUserId: string
}

const PetMembersManager = ({ petId, petName, currentUserId }: PetMembersManagerProps) => {
  const { t } = useTranslation()
  const [members, setMembers] = useState<PetMember[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isInviting, setIsInviting] = useState(false)
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadMembers = async (id: string) => {
    setIsLoading(true)
    try {
      const nextMembers = await petMembersApi.list(id)
      setMembers(nextMembers)
    } catch (err: any) {
      console.warn("Lemmikin jäsenten haku epäonnistui:", err.message)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    setMembers([])
    setError(null)
    setNotice(null)
    setEmail("")
    void loadMembers(petId)
  }, [petId])

  useRealtimeChange(petId, ["pet_members"], () => void loadMembers(petId))

  const myRole = members.find((member) => member.user_id === currentUserId)?.role
  const canInvite = myRole === "owner"

  const roleLabel = (role: PetMember["role"]) =>
    role === "owner" ? t("petMembers.roleOwner") : role === "editor" ? t("petMembers.roleEditor") : t("petMembers.roleViewer")

  const handleInvite = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) return

    setIsInviting(true)
    setError(null)
    setNotice(null)

    try {
      await petMembersApi.invite(petId, trimmedEmail, "owner")
      setNotice(t("petMembers.inviteSuccess", { email: trimmedEmail }))
      setEmail("")
      await loadMembers(petId)
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        setError(t("petMembers.duplicateMember"))
      } else {
        setError(describeApiError(err, t("petMembers.inviteFailed")))
      }
    } finally {
      setIsInviting(false)
    }
  }

  return (
    <section className="mt-5 rounded-[1.5rem] border border-stone-200 bg-surface p-4 dark:border-stone-700 dark:bg-stone-900/60">
      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-stone-400 dark:text-stone-400">
        {t("petMembers.heading", { name: petName })}
      </p>
      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{t("petMembers.description")}</p>

      {members.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-xs dark:bg-stone-800/80"
            >
              <span className="truncate font-semibold text-stone-700 dark:text-stone-200">
                {member.email}
                {member.user_id === currentUserId && ` (${t("petMembers.you")})`}
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
                {roleLabel(member.role)}
                {!member.accepted_at && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    {t("petMembers.statusPending")}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {canInvite ? (
        <form onSubmit={handleInvite} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("petMembers.emailPlaceholder")}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none ring-orange-500 transition focus:ring-2 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100"
          />
          <button
            type="submit"
            disabled={isInviting || !email.trim()}
            className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-orange-300"
          >
            {isInviting ? t("petMembers.inviting") : t("petMembers.inviteButton")}
          </button>
        </form>
      ) : (
        !isLoading && (
          <p className="mt-3 text-[11px] font-medium text-stone-400 dark:text-stone-500">
            {t("petMembers.onlyOwnersNotice")}
          </p>
        )
      )}

      {error && <p className="mt-3 text-xs font-semibold text-red-500">{error}</p>}
      {notice && <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">{notice}</p>}
    </section>
  )
}

export default PetMembersManager

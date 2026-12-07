import { isDeveloper } from '@/shared/lib/developer'
import { useAuth } from '@/shared/providers/AuthContext'

/** Whether what is for the developer alone is shown here (shared/lib/developer.ts). */
export function useIsDeveloper() {
  const { user } = useAuth()
  return isDeveloper(user?.email)
}

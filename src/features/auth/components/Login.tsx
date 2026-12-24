import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useBack } from '@/shared/hooks/useBack'
import { useAuth } from '@/shared/providers/AuthContext'
import Button from '@/shared/ui/Button'
import LoadingScreen from '@/shared/ui/LoadingScreen'

export function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  )
}

/**
 * Signing in with Google, and leaving for Home once there is a session - the
 * sign-in screen's logic without its looks, so the desktop's own screen
 * (features/auth/components/desktop/WebLogin) signs in the same way.
 */
export function useGoogleLogin() {
  const navigate = useNavigate()
  const { session, loading, signInWithGoogle } = useAuth()
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Redirect to dashboard if already authenticated
  useEffect(() => {
    if (!loading && session) {
      navigate('/', { replace: true })
    }
  }, [session, loading, navigate])

  async function handleGoogleSignIn() {
    setError(null)
    setSigningIn(true)
    try {
      const { error } = await signInWithGoogle()
      if (error) throw error
      // Supabase redirects to Google; onAuthStateChange handles the rest
    } catch (e) {
      console.error('[Login]', e)
      setError('Could not sign in. Check your connection and try again.')
      setSigningIn(false)
    }
  }

  return { loading, signingIn, error, handleGoogleSignIn }
}

export default function Login() {
  const back = useBack()
  const { loading, signingIn, error, handleGoogleSignIn } = useGoogleLogin()

  if (loading) {
    return <LoadingScreen />
  }

  return (
    <div
      className="min-h-dvh flex flex-col items-center justify-center px-6
      bg-page"
    >
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          {/* The mark, not a letter in a tile.
              The tile was a stand-in from before there was a logo, and it was
              the last place in the app still introducing Spendr as an "S" -
              the sign-in screen being, of all of them, the one where a first
              impression is the entire job. Sized for 80px at 2x and 3x
              (scripts/make-icons.mjs), not the 192px manifest icon. */}
          <img
            src="/icons/icon-160.png"
            srcSet="/icons/icon-160.png 2x, /icons/icon-240.png 3x"
            alt="Spendr"
            width={80}
            height={80}
            className="w-20 h-20 mb-5"
          />
          <h1 className="text-28 font-semibold tracking-tight text-slate-900 dark:text-white">Spendr</h1>
          <p className="mt-2 text-center text-15 leading-snug text-balance text-slate-500 dark:text-slate-400">
            Sign in to keep your money backed up and the same on every device.
          </p>
        </div>

        <Button size="lg" block onClick={handleGoogleSignIn} loading={signingIn}>
          <GoogleIcon />
          Sign in with Google
        </Button>
        <Button size="lg" variant="quiet" block className="mt-2" onClick={back}>
          Continue without signing in
        </Button>
        {/* Hung under the buttons rather than between them, so neither moves. */}
        <div className="relative">
          {error && (
            <p role="alert" className="absolute inset-x-0 top-3 text-13 text-center text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { AlertCircle, Eye, EyeOff, LoaderCircle, Lock, User } from 'lucide-react'
import { signIn } from './actions'
import { LOGIN_IDLE, type LoginState } from '@/lib/action-state'
import styles from './login.module.css'

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={pending}>
      {pending ? (
        <>
          <LoaderCircle size={18} className="spin" />
          Memeriksa…
        </>
      ) : (
        'Masuk'
      )}
    </button>
  )
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState<LoginState, FormData>(signIn, LOGIN_IDLE)
  const [visible, setVisible] = useState(false)

  return (
    <form className={styles.form} action={formAction}>
      <input type="hidden" name="next" value={next ?? ''} />

      {state.error ? (
        <p className={styles.error} role="alert">
          <AlertCircle size={16} />
          {state.error}
        </p>
      ) : null}

      <div className="field">
        <label className="field-label" htmlFor="identifier">
          Username
        </label>
        <div className="input-group">
          <User className="input-icon" size={16} />
          <input
            id="identifier"
            name="identifier"
            className="input"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="username"
            required
            autoFocus
          />
        </div>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="password">
          Password
        </label>
        <div className="input-group">
          <Lock className="input-icon" size={16} />
          <input
            id="password"
            name="password"
            className={`input ${styles.hasToggle}`}
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            required
          />
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>

      <SubmitButton />
    </form>
  )
}

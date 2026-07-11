import type { FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Role } from '../types'
import { BrandMark } from '../components/ui'

type LoginPageProps = {
  selectedRole: Role
  email: string
  password: string
  demoEmail: string
  rememberMe: boolean
  loginError: string
  onRoleChange: (role: Role) => void
  setEmail: (value: string) => void
  setPassword: (value: string) => void
  setRememberMe: (value: boolean) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export function LoginPage({
  selectedRole,
  email,
  password,
  demoEmail,
  rememberMe,
  loginError,
  onRoleChange,
  setEmail,
  setPassword,
  setRememberMe,
  onSubmit,
}: LoginPageProps) {
  const roleLabel = selectedRole === 'administrateur' ? 'administrateur' : 'utilisateur'

  return (
    <main className="login-shell">
      <div className="login-grid" aria-hidden="true" />
      <section className="login-card">
        <div className="brand-mark brand-mark--large">
          <BrandMark />
        </div>

        <div className="login-copy">
          <h1>Portail de Monitoring</h1>
          <p>
            Veuillez vous identifier pour acceder au tableau de bord des capteurs
            solaires ENSPD.
          </p>
        </div>

        <div className="demo-role-switch">
          <button
            type="button"
            className={selectedRole === 'utilisateur' ? 'is-active' : ''}
            onClick={() => onRoleChange('utilisateur')}
          >
            Exploitant
          </button>
          <button
            type="button"
            className={selectedRole === 'administrateur' ? 'is-active' : ''}
            onClick={() => onRoleChange('administrateur')}
          >
            Administrateur
          </button>
        </div>

        <form className="login-form" onSubmit={onSubmit}>
          <label>
            <span>Email</span>
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Ex: admin@enspd.cm"
            />
          </label>

          <label>
            <span>Mot de passe</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="********"
            />
          </label>

          <div className="form-row">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={() => setRememberMe(!rememberMe)}
              />
              <span>Se souvenir de moi sur ce poste</span>
            </label>
            <button type="button" className="link-button">
              Oublie ?
            </button>
          </div>

          {loginError ? <p className="error-text">{loginError}</p> : null}

          <button className="primary-button" type="submit">
            <span>Se connecter</span>
            <ArrowRight size={18} />
          </button>
        </form>

        <div className="support-copy">
          <p>
            Compte de demo {roleLabel}: {demoEmail}
          </p>
          <p>Contact: Division Technique ENSPD</p>
        </div>
      </section>
    </main>
  )
}

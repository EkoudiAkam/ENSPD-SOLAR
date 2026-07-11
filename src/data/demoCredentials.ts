import type { Role } from '../types'

export const demoCredentials: Record<Role, { email: string; password: string }> = {
  administrateur: { email: 'admin@enspd.cm', password: 'admin123' },
  utilisateur: { email: 'exploitant@enspd.cm', password: 'admin123' },
}


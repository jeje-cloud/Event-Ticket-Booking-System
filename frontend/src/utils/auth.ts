const TOKEN_KEY = 'drop_access_token'
const USER_NAME_KEY = 'drop_user_name'
const ROLE_KEY = 'drop_user_role'

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? ''
}

export function getStoredUserName(): string {
  return localStorage.getItem(USER_NAME_KEY) ?? ''
}

export function getStoredRole(): 'user' | 'admin' | null {
  const role = localStorage.getItem(ROLE_KEY)
  return role === 'admin' || role === 'user' ? role : null
}

export function storeSession(token: string, email: string, role: 'user' | 'admin' = 'user'): string {
  const userName = email.split('@')[0]
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_NAME_KEY, userName)
  localStorage.setItem(ROLE_KEY, role)
  return userName
}

export function storeCurrentUser(token: string, name: string, role: 'user' | 'admin'): string {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_NAME_KEY, name)
  localStorage.setItem(ROLE_KEY, role)
  return name
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_NAME_KEY)
  localStorage.removeItem(ROLE_KEY)
}

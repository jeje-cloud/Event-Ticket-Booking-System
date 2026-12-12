const TOKEN_KEY = 'drop_access_token'
const USER_NAME_KEY = 'drop_user_name'

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) ?? ''
}

export function getStoredUserName(): string {
  return localStorage.getItem(USER_NAME_KEY) ?? ''
}

export function storeSession(token: string, email: string): string {
  const userName = email.split('@')[0]
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_NAME_KEY, userName)
  return userName
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_NAME_KEY)
}

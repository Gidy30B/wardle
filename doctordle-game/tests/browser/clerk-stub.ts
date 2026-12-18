export function useAuth() {
  return {
    isLoaded: true,
    isSignedIn: true,
    userId: 'browser-test-user',
    getToken: async () => 'browser-test-token',
  }
}
export function useUser() {
  return {
    user: { id: 'browser-test-user', firstName: 'Browser', lastName: 'Test' },
    isLoaded: true,
    isSignedIn: true,
  }
}

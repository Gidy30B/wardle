export function useAuth() { return { isLoaded: true, isSignedIn: false, getToken: async () => undefined } }
export function useUser() { return { user: null, isLoaded: true, isSignedIn: false } }

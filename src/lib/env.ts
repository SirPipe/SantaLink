const placeholder = (value: string | undefined) => !value || value.includes('tu-') || value.includes('example')

export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabasePublishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined,
  appUrl: (import.meta.env.VITE_APP_URL as string | undefined) ?? window.location.origin,
}

export const hasSupabaseConfiguration = !placeholder(env.supabaseUrl) && !placeholder(env.supabasePublishableKey)

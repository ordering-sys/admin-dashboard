// Shared form descriptions contain no database credentials or server dependencies.
export type FormField = { name: string; label: string; type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'select' | 'password'; options?: string[]; required?: boolean; min?: number; max?: number }
export type FormState = { error?: string; success?: string }

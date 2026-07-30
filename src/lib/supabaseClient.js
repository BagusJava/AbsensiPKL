import { createClient } from '@supabase/supabase-js'

// Ganti URL dan KEY ini nanti dengan milik Bapak di dashboard Supabase
const SUPABASE_URL = 'https://ifwzmpinwemiotkjmcwp.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_me5-Fx2J-A_5MRH5SJv1gQ_VUiTOpeD'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
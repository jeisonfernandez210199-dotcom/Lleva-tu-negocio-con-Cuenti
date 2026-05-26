import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://qfavdhdzhdvktzlavmlj.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFmYXZkaGR6aGR2a3R6bGF2bWxqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxOTUwOTUsImV4cCI6MjA5NDc3MTA5NX0.KVjbKKJLlBlS_-7kLLi_ozDqh9elWXCYok8K7-uWKNM'

export const supabase = createClient(supabaseUrl, supabaseKey)

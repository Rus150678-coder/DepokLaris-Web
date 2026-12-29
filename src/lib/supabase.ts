import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://qztkjgnrmouyamelowss.supabase.co';

export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF6dGtqZ25ybW91eWFtZWxvd3NzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg0NzEzMjEsImV4cCI6MjExNDA0NzMyMX0.C5M6HKaNWukJiDrx6CXI12v0s2wAHxeTyFmhWO9uHAo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const PRODUCT_IMAGES_BUCKET = 'product-images';

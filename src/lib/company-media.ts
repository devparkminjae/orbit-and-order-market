import { supabase } from '@/integrations/supabase/client';

export async function companyLogoUrl(value: string | null) {
  if (!value) return null;
  if (!value.startsWith('company-logo:')) return value;
  const { data, error } = await supabase.storage.from('company-logos').createSignedUrl(value.slice('company-logo:'.length), 3600);
  if (error) return null;
  return data.signedUrl;
}
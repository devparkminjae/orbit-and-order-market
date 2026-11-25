import { getCompanyLogoUrl } from './company-media.functions';

export async function companyLogoUrl(value: string | null) {
  if (!value) return null;
  if (!value.startsWith('company-logo:')) return value;
  try {
    return await getCompanyLogoUrl({ data: { path: value.slice('company-logo:'.length) } });
  } catch {
    return null;
  }
}
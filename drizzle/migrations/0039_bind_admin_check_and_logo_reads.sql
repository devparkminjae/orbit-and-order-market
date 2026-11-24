CREATE OR REPLACE FUNCTION public.is_admin(_uid uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (auth.uid() IS NULL OR _uid = auth.uid()) AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_uid AND role='admin') $$;
REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;
DROP POLICY IF EXISTS "trader logo read" ON storage.objects;
CREATE POLICY "owner logo read" ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id = 'company-logos' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "listed logo read" ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id = 'company-logos' AND (SELECT auth.uid()) IS NOT NULL AND EXISTS (SELECT 1 FROM public.stocks s WHERE s.logo_url = 'company-logo:' || storage.objects.name));
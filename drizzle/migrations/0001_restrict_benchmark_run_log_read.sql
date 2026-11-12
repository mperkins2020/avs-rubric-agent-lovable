DROP POLICY IF EXISTS benchmark_run_log_read ON public.benchmark_run_log;
CREATE POLICY "Admins can read benchmark run log" ON public.benchmark_run_log
FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
REVOKE SELECT ON public.benchmark_run_log FROM anon;
ALTER POLICY "Authenticated users can view purchases" ON public.purchases USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Authenticated users can view company accounts" ON public.company_accounts USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Authenticated users can view bank transactions" ON public.bank_transactions USING ((SELECT auth.uid()) IS NOT NULL);

REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_receipt_number() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_invoice_number() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_customer_stats() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.revert_customer_stats() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.generate_receipt_number(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.generate_invoice_number(uuid) FROM public, anon;

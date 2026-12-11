alter table public.student_charges
  alter column status set default 'unpaid';

update public.student_charges
set status = case
  when amount_paid >= amount_due then 'paid'
  when amount_paid > 0 then 'partial'
  else 'unpaid'
end
where status is distinct from case
  when amount_paid >= amount_due then 'paid'
  when amount_paid > 0 then 'partial'
  else 'unpaid'
end;

create or replace function private.open_monthly_billing_period(p_period_month date)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  m date := date_trunc('month', p_period_month)::date;
  o date;
  cl date;
  pid uuid;
  price numeric(14,2);
begin
  if not private.is_schoolpay_admin() then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  o := m + 4;
  cl := (m + interval '1 month')::date + 3;
  select amount into price
  from public.meal_prices
  where effective_from <= o
  order by effective_from desc
  limit 1;
  if price is null then
    raise exception 'No meal price is configured for this billing period';
  end if;
  insert into public.billing_periods(period_month, opens_on, closes_on, created_by)
  values (m, o, cl, auth.uid())
  on conflict (period_month) do update set period_month = excluded.period_month
  returning id into pid;

  insert into public.student_charges(student_id, billing_period_id, amount_due, amount_paid, status)
  select id, pid, price, 0, 'unpaid'
  from public.students
  where is_active = true
  on conflict (student_id, billing_period_id) do nothing;

  insert into public.audit_log(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'billing.period_opened', 'billing_period', pid::text,
    jsonb_build_object('period_month', m, 'opens_on', o, 'closes_on', cl, 'monthly_price', price));
  return pid;
end
$function$;

create or replace function private.record_payment(
  p_student_id uuid,
  p_billing_period_id uuid,
  p_amount numeric,
  p_method text,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  c public.student_charges%rowtype;
  pid uuid;
  new_paid numeric(14,2);
begin
  if not private.is_schoolpay_admin() then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Payment amount must be greater than zero';
  end if;
  if p_method not in ('cash', 'click', 'payme', 'bank', 'other') then
    raise exception 'Unsupported payment method';
  end if;
  select * into c
  from public.student_charges
  where student_id = p_student_id and billing_period_id = p_billing_period_id
  for update;
  if not found then
    raise exception 'No charge exists for this student and billing period';
  end if;
  if c.amount_paid + p_amount > c.amount_due then
    raise exception 'Payment exceeds remaining balance';
  end if;

  insert into public.payments(student_id, billing_period_id, amount, method, note, created_by)
  values (p_student_id, p_billing_period_id, p_amount, p_method, p_note, auth.uid())
  returning id into pid;

  new_paid := c.amount_paid + p_amount;
  update public.student_charges
  set amount_paid = new_paid,
      status = case when new_paid >= amount_due then 'paid'
                    when new_paid > 0 then 'partial'
                    else 'unpaid' end,
      updated_at = now()
  where id = c.id;

  insert into public.audit_log(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'payment.recorded', 'payment', pid::text,
    jsonb_build_object('student_id', p_student_id, 'period_id', p_billing_period_id,
      'amount', p_amount, 'method', p_method));
  return pid;
end
$function$;

create or replace function private.reverse_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  p public.payments%rowtype;
  new_paid numeric(14,2);
begin
  if not private.is_schoolpay_admin() then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A clear reversal reason is required';
  end if;
  select * into p from public.payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if p.status <> 'posted' then raise exception 'Payment is already reversed'; end if;

  select amount_paid - p.amount into new_paid
  from public.student_charges
  where student_id = p.student_id and billing_period_id = p.billing_period_id
  for update;
  if not found or new_paid < 0 then
    raise exception 'Charge balance could not be reconciled';
  end if;

  update public.student_charges
  set amount_paid = new_paid,
      status = case when new_paid >= amount_due then 'paid'
                    when new_paid > 0 then 'partial'
                    else 'unpaid' end,
      updated_at = now()
  where student_id = p.student_id and billing_period_id = p.billing_period_id;

  update public.payments
  set status = 'reversed', reversed_at = now(), reversed_by = auth.uid(),
      reversal_reason = trim(p_reason)
  where id = p_payment_id;

  insert into public.audit_log(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'payment.reversed', 'payment', p_payment_id::text,
    jsonb_build_object('amount', p.amount, 'reason', trim(p_reason)));
end
$function$;

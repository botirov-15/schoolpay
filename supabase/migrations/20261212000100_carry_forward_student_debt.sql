-- Carry unpaid balances forward without deleting or rewriting payment history.
-- The old charge records retain their original amount_due and amount_paid;
-- carried_forward_out marks the portion transferred to the next period.
alter table public.student_charges
  add column if not exists carry_forward_in numeric(14,2) not null default 0,
  add column if not exists carried_forward_out numeric(14,2) not null default 0;

alter table public.student_charges
  drop column status;

alter table public.student_charges
  add column status text generated always as (
    case
      when amount_due - amount_paid - carried_forward_out <= 0
           and carried_forward_out > 0 then 'carried'
      when amount_paid = 0 then 'unpaid'
      when amount_paid < amount_due - carried_forward_out then 'partial'
      else 'paid'
    end
  ) stored;

alter table public.student_charges
  add constraint student_charges_carry_forward_in_nonnegative
    check (carry_forward_in >= 0),
  add constraint student_charges_carried_forward_out_nonnegative
    check (carried_forward_out >= 0 and carried_forward_out <= greatest(amount_due - amount_paid, 0));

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
  values(m, o, cl, auth.uid())
  on conflict(period_month) do update set period_month = excluded.period_month
  returning id into pid;

  -- Only students without a charge in this period are rolled forward.
  -- Older charges are preserved; their outstanding balances are marked as transferred.
  with eligible as (
    select s.id as student_id
    from public.students s
    where s.is_active = true
      and not exists (
        select 1 from public.student_charges current_charge
        where current_charge.student_id = s.id
          and current_charge.billing_period_id = pid
      )
  ),
  source_balances as (
    select old_charge.id,
           old_charge.student_id,
           greatest(old_charge.amount_due - old_charge.amount_paid - old_charge.carried_forward_out, 0)::numeric(14,2) as balance
    from public.student_charges old_charge
    join public.billing_periods old_period
      on old_period.id = old_charge.billing_period_id
    join eligible e on e.student_id = old_charge.student_id
    where old_period.period_month < m
      and old_charge.amount_due - old_charge.amount_paid - old_charge.carried_forward_out > 0
  ),
  marked as (
    update public.student_charges old_charge
    set carried_forward_out = old_charge.carried_forward_out + source.balance,
        updated_at = now()
    from source_balances source
    where old_charge.id = source.id
    returning old_charge.id
  ),
  totals as (
    select e.student_id,
      coalesce(sum(case when marked.id is not null then source.balance else 0 end), 0)::numeric(14,2) as carry_amount
    from eligible e
    left join source_balances source on source.student_id = e.student_id
    left join marked on marked.id = source.id
    group by e.student_id
  )
  insert into public.student_charges(student_id, billing_period_id, amount_due, amount_paid, carry_forward_in)
  select totals.student_id, pid, price + totals.carry_amount, 0, totals.carry_amount
  from totals
  on conflict(student_id, billing_period_id) do nothing;

  insert into public.audit_log(actor_id, action, entity_type, entity_id, details)
  values(auth.uid(), 'billing.period_opened', 'billing_period', pid::text,
    jsonb_build_object('period_month', m, 'opens_on', o, 'closes_on', cl,
      'monthly_price', price, 'carry_forward_enabled', true));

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
begin
  if not private.is_schoolpay_admin() then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Payment amount must be greater than zero';
  end if;
  if p_method not in ('cash','click','payme','bank','other') then
    raise exception 'Unsupported payment method';
  end if;

  select * into c
  from public.student_charges
  where student_id = p_student_id and billing_period_id = p_billing_period_id
  for update;

  if not found then
    raise exception 'No charge exists for this student and billing period';
  end if;
  if c.amount_paid + p_amount > c.amount_due - c.carried_forward_out then
    raise exception 'Payment exceeds remaining balance';
  end if;

  insert into public.payments(student_id, billing_period_id, amount, method, note, created_by)
  values(p_student_id, p_billing_period_id, p_amount, p_method, p_note, auth.uid())
  returning id into pid;

  update public.student_charges
  set amount_paid = amount_paid + p_amount, updated_at = now()
  where id = c.id;

  insert into public.audit_log(actor_id, action, entity_type, entity_id, details)
  values(auth.uid(), 'payment.recorded', 'payment', pid::text,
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
  c public.student_charges%rowtype;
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

  select * into c from public.student_charges
  where student_id = p.student_id and billing_period_id = p.billing_period_id
  for update;
  if not found then raise exception 'Charge balance could not be reconciled'; end if;
  if c.carried_forward_out > 0 then
    raise exception 'This period balance has already been carried forward; reverse the payment only after reconciling the later period';
  end if;
  if c.amount_paid < p.amount then raise exception 'Charge balance could not be reconciled'; end if;

  update public.student_charges
  set amount_paid = amount_paid - p.amount, updated_at = now()
  where id = c.id;

  update public.payments
  set status = 'reversed', reversed_at = now(), reversed_by = auth.uid(),
      reversal_reason = trim(p_reason)
  where id = p_payment_id;

  insert into public.audit_log(actor_id, action, entity_type, entity_id, details)
  values(auth.uid(), 'payment.reversed', 'payment', p_payment_id::text,
    jsonb_build_object('amount', p.amount, 'reason', trim(p_reason)));
end
$function$;

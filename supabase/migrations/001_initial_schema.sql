create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_schoolpay_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.admin_users a
    where a.user_id = auth.uid() and a.is_active = true);
$$;
revoke all on function public.is_schoolpay_admin() from public;
grant execute on function public.is_schoolpay_admin() to authenticated;

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(), full_name text not null,
  phone text, subject text, telegram text, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(), name text not null unique, grade smallint,
  homeroom_teacher_id uuid references public.teachers(id) on delete set null,
  is_active boolean not null default true, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(), student_number text unique,
  full_name text not null, class_id uuid not null references public.classes(id) on delete restrict,
  guardian_name text not null, guardian_phone text not null, guardian_telegram text,
  notes text, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.meal_prices (
  id uuid primary key default gen_random_uuid(), amount numeric(14,2) not null check(amount > 0),
  currency text not null default 'UZS' check(currency = 'UZS'), effective_from date not null,
  created_by uuid not null references auth.users(id), created_at timestamptz not null default now(),
  unique(effective_from)
);
create table if not exists public.billing_periods (
  id uuid primary key default gen_random_uuid(), period_month date not null unique,
  opens_on date not null, closes_on date not null, created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check(period_month = date_trunc('month',period_month)::date), check(closes_on >= opens_on)
);
create table if not exists public.student_charges (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  billing_period_id uuid not null references public.billing_periods(id) on delete restrict,
  amount_due numeric(14,2) not null check(amount_due >= 0),
  amount_paid numeric(14,2) not null default 0 check(amount_paid >= 0),
  status text generated always as (
    case when amount_paid = 0 then 'unpaid'
         when amount_paid < amount_due then 'partial' else 'paid' end
  ) stored,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(student_id,billing_period_id), check(amount_paid <= amount_due)
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  billing_period_id uuid not null references public.billing_periods(id) on delete restrict,
  amount numeric(14,2) not null check(amount > 0),
  method text not null check(method in ('cash','click','payme','bank','other')),
  status text not null default 'posted' check(status in ('posted','reversed')),
  note text, received_at timestamptz not null default now(),
  created_by uuid not null references auth.users(id),
  reversed_at timestamptz, reversed_by uuid references auth.users(id), reversal_reason text,
  check((status='posted' and reversed_at is null and reversed_by is null) or
        (status='reversed' and reversed_at is not null and reversed_by is not null
         and length(trim(coalesce(reversal_reason,''))) > 0))
);
create table if not exists public.audit_log (
  id bigint generated always as identity primary key, actor_id uuid references auth.users(id),
  action text not null, entity_type text not null, entity_id text,
  details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

create index if not exists students_class_idx on public.students(class_id);
create index if not exists charges_student_idx on public.student_charges(student_id);
create index if not exists charges_period_idx on public.student_charges(billing_period_id);
create index if not exists payments_student_date_idx on public.payments(student_id,received_at desc);
create index if not exists audit_created_idx on public.audit_log(created_at desc);

alter table public.admin_users enable row level security;
alter table public.teachers enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.meal_prices enable row level security;
alter table public.billing_periods enable row level security;
alter table public.student_charges enable row level security;
alter table public.payments enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists "admin read own admin record" on public.admin_users;
create policy "admin read own admin record" on public.admin_users
for select to authenticated using(user_id=auth.uid());

do $$
declare t text;
begin
 foreach t in array array['teachers','classes','students','meal_prices','billing_periods','student_charges'] loop
   execute format('drop policy if exists %I on public.%I','active admin all',t);
   execute format('create policy %I on public.%I for all to authenticated using(public.is_schoolpay_admin()) with check(public.is_schoolpay_admin())','active admin all',t);
 end loop;
 foreach t in array array['payments','audit_log'] loop
   execute format('drop policy if exists %I on public.%I','active admin read',t);
   execute format('create policy %I on public.%I for select to authenticated using(public.is_schoolpay_admin())','active admin read',t);
 end loop;
end $$;

revoke insert,update,delete on public.payments from anon,authenticated;
grant select on public.payments to authenticated;
revoke update,delete on public.audit_log from anon,authenticated;
revoke insert,update,delete on public.admin_users from anon,authenticated;
grant select on public.audit_log to authenticated;

create or replace function public.record_payment(
 p_student_id uuid,p_billing_period_id uuid,p_amount numeric,p_method text,p_note text default null
) returns uuid language plpgsql security definer set search_path=public as $$
declare c public.student_charges%rowtype; pid uuid;
begin
 if not public.is_schoolpay_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'Payment amount must be greater than zero'; end if;
 if p_method not in ('cash','click','payme','bank','other') then raise exception 'Unsupported payment method'; end if;
 select * into c from public.student_charges
 where student_id=p_student_id and billing_period_id=p_billing_period_id for update;
 if not found then raise exception 'No charge exists for this student and billing period'; end if;
 if c.amount_paid+p_amount>c.amount_due then raise exception 'Payment exceeds remaining balance'; end if;
 insert into public.payments(student_id,billing_period_id,amount,method,note,created_by)
 values(p_student_id,p_billing_period_id,p_amount,p_method,p_note,auth.uid()) returning id into pid;
 update public.student_charges set amount_paid=amount_paid+p_amount,updated_at=now() where id=c.id;
 insert into public.audit_log(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),'payment.recorded','payment',pid::text,
 jsonb_build_object('student_id',p_student_id,'period_id',p_billing_period_id,'amount',p_amount,'method',p_method));
 return pid;
end $$;

create or replace function public.reverse_payment(p_payment_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare p public.payments%rowtype;
begin
 if not public.is_schoolpay_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if length(trim(coalesce(p_reason,'')))<5 then raise exception 'A clear reversal reason is required'; end if;
 select * into p from public.payments where id=p_payment_id for update;
 if not found then raise exception 'Payment not found'; end if;
 if p.status<>'posted' then raise exception 'Payment is already reversed'; end if;
 update public.student_charges set amount_paid=amount_paid-p.amount,updated_at=now()
 where student_id=p.student_id and billing_period_id=p.billing_period_id and amount_paid>=p.amount;
 if not found then raise exception 'Charge balance could not be reconciled'; end if;
 update public.payments set status='reversed',reversed_at=now(),reversed_by=auth.uid(),
 reversal_reason=trim(p_reason) where id=p_payment_id;
 insert into public.audit_log(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),'payment.reversed','payment',p_payment_id::text,
 jsonb_build_object('amount',p.amount,'reason',trim(p_reason)));
end $$;

create or replace function public.open_monthly_billing_period(p_period_month date)
returns uuid language plpgsql security definer set search_path=public as $$
declare m date:=date_trunc('month',p_period_month)::date;
 o date; cl date; pid uuid; price numeric(14,2);
begin
 if not public.is_schoolpay_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 o:=m+4; cl:=(m+interval '1 month')::date+3;
 select amount into price from public.meal_prices where effective_from<=o order by effective_from desc limit 1;
 if price is null then raise exception 'No meal price is configured for this billing period'; end if;
 insert into public.billing_periods(period_month,opens_on,closes_on,created_by)
 values(m,o,cl,auth.uid()) on conflict(period_month) do update set period_month=excluded.period_month
 returning id into pid;
 insert into public.student_charges(student_id,billing_period_id,amount_due)
 select id,pid,price from public.students where is_active=true
 on conflict(student_id,billing_period_id) do nothing;
 insert into public.audit_log(actor_id,action,entity_type,entity_id,details)
 values(auth.uid(),'billing.period_opened','billing_period',pid::text,
 jsonb_build_object('period_month',m,'opens_on',o,'closes_on',cl,'monthly_price',price));
 return pid;
end $$;

revoke all on function public.record_payment(uuid,uuid,numeric,text,text) from public;
revoke all on function public.reverse_payment(uuid,text) from public;
revoke all on function public.open_monthly_billing_period(date) from public;
grant execute on function public.record_payment(uuid,uuid,numeric,text,text) to authenticated;
grant execute on function public.reverse_payment(uuid,text) to authenticated;
grant execute on function public.open_monthly_billing_period(date) to authenticated;

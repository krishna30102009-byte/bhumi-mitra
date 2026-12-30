-- Bhumi Mitra PostgreSQL / Supabase Reference Schema
-- Use this when deploying Phase 2+ to Supabase or PostgreSQL.

create table if not exists farmers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text unique not null,
  phone text,
  password_hash text not null,
  district text default 'Nashik',
  state text default 'Maharashtra',
  farm_size text default '4.5',
  primary_crops text default 'Onion, Grapes',
  notifications_on boolean default true,
  preferred_language text default 'en',
  email_verified boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists email_verifications (
  email text primary key,
  code_hash text not null,
  attempts integer default 0,
  expires_at bigint not null,
  created_at timestamptz default now()
);

create table if not exists farm_plots (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references farmers(id) on delete cascade,
  plot_name text not null,
  area_acres numeric(6,2),
  soil_type text,
  primary_crop text,
  created_at timestamptz default now()
);

create table if not exists soil_reports (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid references farmers(id) on delete set null,
  soil_type text not null,
  ph numeric(4,2),
  nitrogen numeric(7,2),
  phosphorus numeric(7,2),
  potassium numeric(7,2),
  photo_url text,
  recommendations jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists crop_scans (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid references farmers(id) on delete set null,
  crop_type text not null,
  image_url text,
  diagnosis text,
  confidence numeric(4,3),
  care_notes jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists market_prices (
  id bigserial primary key,
  crop_key text not null,
  market_name text not null,
  min_price integer not null,
  max_price integer not null,
  modal_price integer not null,
  trend text default 'up',
  recorded_date date default current_date
);

create table if not exists buyers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null,
  crops jsonb default '[]'::jsonb,
  detail text,
  verified boolean default false,
  created_at timestamptz default now()
);

create table if not exists enquiries (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid references farmers(id) on delete set null,
  buyer_name text not null,
  contact_name text not null,
  contact_phone text not null,
  message text not null,
  status text default 'submitted',
  created_at timestamptz default now()
);

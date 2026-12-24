create table members(owner text primary key references users(id), admin boolean default false, blocked boolean default false);
--> statement-breakpoint
create unique index first_admin on members(admin) where admin;
--> statement-breakpoint
create table invitations(hash text primary key,email text unique not null, expires timestamptz not null);
--> statement-breakpoint
create table states(hash text primary key,owner text references members,expires timestamptz not null);
--> statement-breakpoint
create table oauth_clients(id text primary key,name text not null, redirects text[] not null);
--> statement-breakpoint
create table grants(hash text primary key,owner text references members,client text references oauth_clients,redirect text,challenge text,scopes text[] not null,expires timestamptz not null);
--> statement-breakpoint
create table instagram_accounts(id uuid primary key default gen_random_uuid(),owner text not null references members,ig text not null,username text not null,alias text,type text,permissions text[],status text default 'CONNECTED',expires timestamptz,unique(owner,ig),unique(owner,id));
--> statement-breakpoint
create table instagram_credentials(account uuid primary key references instagram_accounts,secret text not null);
--> statement-breakpoint
create table actions(id uuid primary key default gen_random_uuid(),owner text not null,account uuid not null,operation text not null,payload jsonb not null,status text default 'PENDING_APPROVAL' check(status in ('PENDING_APPROVAL','APPROVED','QUEUED','PROCESSING','SUCCEEDED','FAILED','UNKNOWN','REJECTED','CANCELLED','EXPIRED')),created timestamptz default now(),updated timestamptz default now(),expires timestamptz not null,error text,result jsonb,foreign key(owner,account) references instagram_accounts(owner,id));
--> statement-breakpoint
create index history on actions(owner,created desc);
--> statement-breakpoint
create unique index active_account on actions(account) where status='PROCESSING';
--> statement-breakpoint
create table action_events(action uuid references actions,status text,at timestamptz default clock_timestamp());
--> statement-breakpoint
create function record_change() returns trigger language plpgsql as $$
begin
insert into action_events values(new.id,new.status,clock_timestamp());
new.updated=clock_timestamp();
return new;
end $$;
--> statement-breakpoint
create trigger changed before update of status on actions for each row execute function record_change();
--> statement-breakpoint
create trigger created after insert on actions for each row execute function record_change();
--> statement-breakpoint
create table publications(action uuid primary key references actions,media text,permalink text);
--> statement-breakpoint
create table audit_logs(owner text references members,account uuid,tool text,at timestamptz default now());
--> statement-breakpoint
create table webhook_events(hash text primary key,received timestamptz default now(),processed timestamptz,accounts text[]);
--> statement-breakpoint
create table heartbeat(id int primary key,at timestamptz);
--> statement-breakpoint
create table api_windows(account uuid primary key references instagram_accounts,minute timestamptz not null,calls int not null);

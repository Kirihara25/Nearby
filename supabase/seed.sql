-- Deterministic local-only fixtures. Password for all seeded users:
-- NearbyTest123! (never use these users or credentials in production).

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change,
  email_change_token_current,
  email_change_confirm_status,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'alice@nearby.test',
    extensions.crypt('NearbyTest123!', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    0,
    '{"provider":"email","providers":["email"]}',
    '{"username":"alice","display_name":"Alice"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'bob@nearby.test',
    extensions.crypt('NearbyTest123!', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    0,
    '{"provider":"email","providers":["email"]}',
    '{"username":"bob_user","display_name":"Bob"}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '33333333-3333-4333-8333-333333333333',
    'authenticated',
    'authenticated',
    'carol@nearby.test',
    extensions.crypt('NearbyTest123!', extensions.gen_salt('bf')),
    now(),
    '',
    '',
    '',
    '',
    '',
    0,
    '{"provider":"email","providers":["email"]}',
    '{"username":"carol","display_name":"Carol"}',
    now(),
    now()
  );

insert into auth.identities (
  id,
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  u.id,
  u.id::text,
  u.id,
  jsonb_build_object(
    'sub', u.id::text,
    'email', u.email,
    'email_verified', true,
    'phone_verified', false
  ),
  'email',
  now(),
  now(),
  now()
from auth.users u
where u.id in (
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333'
);

insert into public.events (
  id, creator_id, title, description, category, location, address_label,
  start_at, end_at, deleted_at
)
values
  (
    'a1111111-1111-4111-8111-111111111111',
    '11111111-1111-4111-8111-111111111111',
    'Active riverside market',
    'Visible active event used by local development and database tests.',
    'food',
    ST_SetSRID(ST_MakePoint(121.4737, 31.2304), 4326)::extensions.geography,
    'Riverside Plaza',
    now() - interval '1 hour',
    now() + interval '1 day',
    null
  ),
  (
    'a2222222-2222-4222-8222-222222222222',
    '11111111-1111-4111-8111-111111111111',
    'Deleted private event',
    'Soft-deleted fixture whose comments must not be publicly visible.',
    'event',
    ST_SetSRID(ST_MakePoint(121.4740, 31.2306), 4326)::extensions.geography,
    'Hidden Plaza',
    now() - interval '2 hours',
    now() + interval '1 day',
    now()
  ),
  (
    'a3333333-3333-4333-8333-333333333333',
    '22222222-2222-4222-8222-222222222222',
    'Expired music event',
    'Expired fixture excluded by active map and interaction queries.',
    'music',
    ST_SetSRID(ST_MakePoint(121.4800, 31.2350), 4326)::extensions.geography,
    'Old Stage',
    now() - interval '2 days',
    now() - interval '1 day',
    null
  );

insert into public.event_images (
  id, event_id, storage_path, sort_order, alt_text, width, height
)
values (
  'b1111111-1111-4111-8111-111111111111',
  'a1111111-1111-4111-8111-111111111111',
  'events/11111111-1111-4111-8111-111111111111/market.webp',
  0,
  'Riverside market stalls',
  1200,
  800
);

insert into public.comments (
  id, event_id, user_id, content, deleted_at
)
values
  (
    'c1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    'Visible comment on the active event.',
    null
  ),
  (
    'c2222222-2222-4222-8222-222222222222',
    'a2222222-2222-4222-8222-222222222222',
    '22222222-2222-4222-8222-222222222222',
    'Comment on a deleted event; no client role may read it.',
    null
  ),
  (
    'c3333333-3333-4333-8333-333333333333',
    'a1111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333333',
    'Soft-deleted comment fixture.',
    now()
  );

insert into public.event_likes (event_id, user_id)
values (
  'a1111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222'
);

insert into public.event_bookmarks (event_id, user_id)
values (
  'a1111111-1111-4111-8111-111111111111',
  '33333333-3333-4333-8333-333333333333'
);

insert into public.follows (follower_id, following_id)
values (
  '22222222-2222-4222-8222-222222222222',
  '11111111-1111-4111-8111-111111111111'
);

insert into public.notifications (
  id, recipient_id, actor_id, type, event_id, comment_id
)
values (
  'd1111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  'event_commented',
  'a1111111-1111-4111-8111-111111111111',
  'c1111111-1111-4111-8111-111111111111'
);

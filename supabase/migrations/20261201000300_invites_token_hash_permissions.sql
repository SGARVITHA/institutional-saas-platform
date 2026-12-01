-- Remove table-level SELECT access from authenticated users.
REVOKE SELECT ON TABLE public.invites
FROM authenticated;

-- Allow reading invite details, but never expose token_hash.
GRANT SELECT (
    id,
    tenant_id,
    email,
    role,
    status,
    payload,
    expires_at,
    claimed_by,
    claimed_at,
    created_at,
    updated_at,
    created_by,
    deleted_at
)
ON TABLE public.invites
TO authenticated;
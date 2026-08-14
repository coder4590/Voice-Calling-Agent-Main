CREATE TABLE organization_members (
    organization_id UUID NOT NULL
        REFERENCES organizations(id)
        ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES users(id)
        ON DELETE CASCADE,

    role TEXT NOT NULL DEFAULT 'viewer'
        CHECK (
            role IN (
                'owner',
                'admin',
                'manager',
                'agent_manager',
                'viewer'
            )
        ),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (organization_id, user_id)
);

CREATE INDEX idx_organization_members_user_id
    ON organization_members(user_id);
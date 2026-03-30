-- Easy-Ph Database Schema
-- Multi-tenant assembly management platform

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tenants (residential units / condominiums)
CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) UNIQUE NOT NULL,
  total_units INT NOT NULL DEFAULT 10,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Admin users (one or more per tenant)
CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(tenant_id, email)
);

CREATE INDEX IF NOT EXISTS idx_admin_users_tenant ON admin_users(tenant_id);

-- Assemblies
CREATE TABLE IF NOT EXISTS assemblies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  scheduled_at TIMESTAMP NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'waiting', 'active', 'finished')),
  access_token VARCHAR(20) UNIQUE NOT NULL,
  total_units INT NOT NULL,
  quorum_percentage INT NOT NULL DEFAULT 80,
  started_at TIMESTAMP,
  finished_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assemblies_tenant ON assemblies(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assemblies_token ON assemblies(access_token);

-- Proposals (agenda items to vote on)
CREATE TABLE IF NOT EXISTS proposals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assembly_id UUID NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  order_index INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'voting', 'closed')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_proposals_assembly ON proposals(assembly_id);
CREATE INDEX IF NOT EXISTS idx_proposals_tenant ON proposals(tenant_id);

-- Attendees (voters registered via shareable link)
CREATE TABLE IF NOT EXISTS attendees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assembly_id UUID NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  unit_identifier VARCHAR(100) NOT NULL,
  is_locked BOOLEAN NOT NULL DEFAULT true,
  registered_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(assembly_id, unit_identifier)
);

CREATE INDEX IF NOT EXISTS idx_attendees_assembly ON attendees(assembly_id);
CREATE INDEX IF NOT EXISTS idx_attendees_tenant ON attendees(tenant_id);

-- Votes
CREATE TABLE IF NOT EXISTS votes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  proposal_id UUID NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
  attendee_id UUID NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  vote_value VARCHAR(10) NOT NULL CHECK (vote_value IN ('yes', 'no')),
  voted_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(proposal_id, attendee_id)
);

CREATE INDEX IF NOT EXISTS idx_votes_proposal ON votes(proposal_id);
CREATE INDEX IF NOT EXISTS idx_votes_attendee ON votes(attendee_id);
CREATE INDEX IF NOT EXISTS idx_votes_tenant ON votes(tenant_id);

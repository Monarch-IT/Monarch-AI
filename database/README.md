# Database Setup Guide

## Supabase Database Configuration

### 1. Create Tables

Run the SQL schema in your Supabase SQL Editor:

```bash
# Navigate to Supabase Dashboard
https://app.supabase.com/project/dqkhxyogytoqbewjhsqh/editor

# Copy and run the schema.sql file
```

### 2. Tables Created

- **profiles** - User profiles with username, full_name, avatar
- **chat_sessions** - Chat conversation sessions
- **chat_messages** - Individual messages in chats
- **voice_commands** - History of voice commands
- **user_settings** - User preferences and settings
- **app_launches** - History of launched applications

### 3. Security

All tables have Row Level Security (RLS) enabled:
- Users can only access their own data
- Automatic profile creation on signup
- Secure policies for all CRUD operations

### 4. Triggers

- **on_auth_user_created** - Automatically creates profile and settings on signup
- **handle_updated_at** - Updates timestamps automatically

### 5. Testing

```sql
-- Check if tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public';

-- Verify RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
```

## Local Development

For local development with Supabase:

```bash
# Install Supabase CLI
npm install -g supabase

# Login to Supabase
supabase login

# Link to your project
supabase link --project-ref dqkhxyogytoqbewjhsqh

# Pull remote schema
supabase db pull

# Push local changes
supabase db push
```

## Environment Variables

Make sure these are set in `frontend/.env`:

```env
VITE_SUPABASE_URL=https://dqkhxyogytoqbewjhsqh.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```

## Next Steps

1. Run schema.sql in Supabase SQL Editor
2. Test authentication flow
3. Verify RLS policies work
4. Create sample data for testing

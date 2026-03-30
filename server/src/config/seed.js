const { pool } = require('./database');
const bcrypt = require('bcryptjs');

async function seed() {
  const client = await pool.connect();
  try {
    // Create default tenant
    const tenantResult = await client.query(`
      INSERT INTO tenants (name, slug, total_units)
      VALUES ('Conjunto Residencial Demo', 'demo', 20)
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);
    const tenantId = tenantResult.rows[0].id;

    // Create admin user
    const passwordHash = await bcrypt.hash('admin123', 10);
    await client.query(`
      INSERT INTO admin_users (tenant_id, email, password_hash, name)
      VALUES ($1, 'admin@easyph.com', $2, 'Administrador Demo')
      ON CONFLICT (tenant_id, email) DO UPDATE SET password_hash = EXCLUDED.password_hash
    `, [tenantId, passwordHash]);

    console.log('✅ Seed completed successfully');
    console.log('   Tenant ID:', tenantId);
    console.log('   Admin login: admin@easyph.com / admin123');
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();

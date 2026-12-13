import { connectDB, disconnectDB } from '../config/db.js';
import { Ticket } from '../models/Ticket.js';
import { User } from '../models/User.js';
import { ensureDefaultOrganization } from '../services/platform.service.js';

const migrate = async () => {
  await connectDB();
  const defaultOrg = await ensureDefaultOrganization();

  const userResult = await User.updateMany(
    { role: { $ne: 'super_admin' }, organization: null },
    { $set: { organization: defaultOrg._id } }
  );

  const ticketResult = await Ticket.updateMany(
    { organization: null },
    { $set: { organization: defaultOrg._id } }
  );

  console.log(
    `Migration complete. Default org: ${defaultOrg.name} (${defaultOrg._id}). Updated ${userResult.modifiedCount} users and ${ticketResult.modifiedCount} tickets.`
  );
};

migrate()
  .catch((error) => {
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });

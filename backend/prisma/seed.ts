import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DAY_MS = 24 * 60 * 60 * 1000;

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_MS);
}

/**
 * Idempotent database seed populating demo Admin & User accounts, 8 sample
 * events (upcoming, sold-out, and past), and initial sample bookings.
 */
async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const userPasswordHash = await bcrypt.hash('User@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@eventbook.com' },
    update: {},
    create: {
      name: 'EventBook Admin',
      email: 'admin@eventbook.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: 'user@eventbook.com' },
    update: {},
    create: {
      name: 'Demo User',
      email: 'user@eventbook.com',
      passwordHash: userPasswordHash,
      role: 'USER',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'EVT-CON-101',
      name: 'Midnight Symphony Live',
      venue: 'Grand Symphony Hall',
      category: 'Concert',
      dateTime: daysFromNow(5),
      ticketPrice: 75.0,
      seatsAvailable: 120,
    },
    {
      eventCode: 'EVT-CNF-102',
      name: 'Full-Stack TypeScript Summit 2027',
      venue: 'Metro Convention Center',
      category: 'Conference',
      dateTime: daysFromNow(10),
      ticketPrice: 149.0,
      seatsAvailable: 250,
    },
    {
      eventCode: 'EVT-SPT-103',
      name: 'City Championship Finals',
      venue: 'National Sports Arena',
      category: 'Sports',
      dateTime: daysFromNow(14),
      ticketPrice: 95.5,
      seatsAvailable: 80,
    },
    {
      eventCode: 'EVT-THT-104',
      name: 'The Phantom Stage Revival',
      venue: 'Royal Playhouse Theatre',
      category: 'Theatre',
      dateTime: daysFromNow(18),
      ticketPrice: 65.0,
      seatsAvailable: 45,
    },
    {
      eventCode: 'EVT-CON-105',
      name: 'Acoustic Indie Nights',
      venue: 'Harbor Amphitheatre',
      category: 'Concert',
      dateTime: daysFromNow(22),
      ticketPrice: 40.0,
      seatsAvailable: 150,
    },
    {
      eventCode: 'EVT-CNF-106',
      name: 'AI & Cloud Architecture Forum',
      venue: 'Innovation Hub Auditorium',
      category: 'Conference',
      dateTime: daysFromNow(28),
      ticketPrice: 199.0,
      seatsAvailable: 8,
    },
    {
      eventCode: 'EVT-CON-107',
      name: 'Neon Horizon World Tour (Sold Out)',
      venue: 'Starlight Arena',
      category: 'Concert',
      dateTime: daysFromNow(12),
      ticketPrice: 120.0,
      seatsAvailable: 0,
    },
    {
      eventCode: 'EVT-THT-100',
      name: 'Winter Classics Gala (Past Event)',
      venue: 'Civic Opera House',
      category: 'Theatre',
      dateTime: daysFromNow(-7),
      ticketPrice: 55.0,
      seatsAvailable: 30,
    },
  ];

  const persistedEvents = [];
  for (const evt of sampleEvents) {
    const upserted = await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {},
      create: evt,
    });
    persistedEvents.push(upserted);
  }

  const existingUserBookings = await prisma.booking.count({
    where: { userId: demoUser.id },
  });

  if (existingUserBookings === 0) {
    const concertEvent = persistedEvents.find(
      (e) => e.eventCode === 'EVT-CON-101'
    );
    const theatreEvent = persistedEvents.find(
      (e) => e.eventCode === 'EVT-THT-104'
    );

    if (concertEvent) {
      await prisma.booking.create({
        data: {
          userId: demoUser.id,
          eventId: concertEvent.id,
          tickets: 2,
          totalPrice: 150.0,
          status: 'CONFIRMED',
        },
      });
    }

    if (theatreEvent) {
      await prisma.booking.create({
        data: {
          userId: demoUser.id,
          eventId: theatreEvent.id,
          tickets: 1,
          totalPrice: 65.0,
          status: 'CANCELLED',
          cancelledAt: new Date(),
        },
      });
    }
  }

  console.log(
    `Seeded demo users, ${persistedEvents.length} events, and sample bookings.`
  );
}

main()
  .catch((error) => {
    console.error('Database seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
